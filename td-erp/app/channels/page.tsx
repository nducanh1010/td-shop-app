"use client";

import React, { useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  DownloadIcon,
  ExternalLinkIcon,
  FolderTreeIcon,
  Link2Icon,
  RefreshCwIcon,
  UnplugIcon,
} from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
import { DashboardShell } from "@/components/dashboard-shell";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiClientError } from "@/lib/api";
import {
  ChannelAccount,
  ChannelTaxonomyItem,
  ChannelType,
  createChannelOAuthUrl,
  disconnectChannelAccount,
  fetchChannelAccounts,
  fetchChannelTaxonomy,
  importChannelListings,
  refreshChannelAccount,
  submitChannelCallback,
  syncChannelTaxonomy,
} from "@/lib/channels-api";

const SUPPORTED_CHANNELS: Array<{
  type: ChannelType;
  label: string;
  description: string;
}> = [
  {
    type: "shopee",
    label: "Shopee",
    description: "Đồng bộ danh mục, thuộc tính, sản phẩm và đơn hàng Shopee",
  },
  {
    type: "tiktok",
    label: "TikTok Shop",
    description: "Quản lý sản phẩm, kho hàng và đơn hàng TikTok Shop",
  },
  {
    type: "youtube",
    label: "YouTube",
    description: "Đăng tải Shorts & Video giới thiệu sản phẩm từ AI Studio",
  },
];

export default function ChannelsPage() {
  const { data: accounts = [], isLoading, mutate } = useSWR(
    "channels",
    fetchChannelAccounts,
  );
  const [dialogChannel, setDialogChannel] = useState<ChannelType | null>(null);
  const [externalId, setExternalId] = useState("");
  const [accountName, setAccountName] = useState("");
  const [manualToken, setManualToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [taxonomyAccount, setTaxonomyAccount] = useState<ChannelAccount | null>(
    null,
  );
  const [taxonomyItems, setTaxonomyItems] = useState<ChannelTaxonomyItem[]>([]);

  async function handleStartOAuth(channelType: ChannelType) {
    try {
      const redirectUri = `${window.location.origin}/channels/callback?channel=${channelType}`;
      const { authUrl } = await createChannelOAuthUrl(channelType, redirectUri);
      window.open(authUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Không thể khởi tạo link OAuth";
      toast.error(msg);
    }
  }

  async function handleSandboxConnect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialogChannel) return;
    setSubmitting(true);
    try {
      await submitChannelCallback(dialogChannel, {
        externalAccountId: externalId.trim(),
        accountName: accountName.trim(),
        accessToken: manualToken.trim(),
        expiresInSeconds: 14400,
      });
      toast.success(`Đã kết nối ${dialogChannel.toUpperCase()}`);
      setDialogChannel(null);
      setExternalId("");
      setAccountName("");
      setManualToken("");
      await mutate();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Kết nối thất bại";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRefresh(id: number) {
    try {
      await refreshChannelAccount(id);
      toast.success("Đã làm mới token");
      await mutate();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Làm mới token thất bại";
      toast.error(msg);
    }
  }

  async function handleDisconnect(id: number) {
    try {
      await disconnectChannelAccount(id);
      toast.success("Đã ngắt kết nối tài khoản");
      await mutate();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Ngắt kết nối thất bại";
      toast.error(msg);
    }
  }

  async function handleSyncTaxonomy(account: ChannelAccount) {
    try {
      const res = await syncChannelTaxonomy(account.id);
      toast.success(`Đã đồng bộ ${res.synced} mục danh mục/thuộc tính`);
      const items = await fetchChannelTaxonomy(account.id);
      setTaxonomyItems(items);
      setTaxonomyAccount(account);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Đồng bộ danh mục thất bại";
      toast.error(msg);
    }
  }

  async function handleImportListings(account: ChannelAccount) {
    try {
      const res = await importChannelListings(account.id);
      toast.success(
        `Import xong: ${res.imported} mới, ${res.updated} cập nhật`,
      );
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Import sản phẩm thất bại";
      toast.error(msg);
    }
  }

  const accountColumns = useMemo<ColumnDef<ChannelAccount, unknown>[]>(
    () => [
      {
        accessorKey: "channelType",
        header: "Nền tảng",
        cell: ({ row }) => (
          <span className="font-medium uppercase">
            {row.original.channelType}
          </span>
        ),
      },
      { accessorKey: "accountName", header: "Tên shop / kênh" },
      {
        accessorKey: "externalAccountId",
        header: "External ID",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.externalAccountId}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Trạng thái",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "connected"
                ? "default"
                : row.original.status === "expired"
                  ? "destructive"
                  : "secondary"
            }
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        accessorKey: "accessTokenExpiresAt",
        header: "Hết hạn token",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.accessTokenExpiresAt
              ? new Date(row.original.accessTokenExpiresAt).toLocaleString(
                  "vi-VN",
                )
              : "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Thao tác</div>,
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              title="Đồng bộ danh mục & thuộc tính"
              onClick={() => handleSyncTaxonomy(row.original)}
            >
              <FolderTreeIcon />
            </Button>
            <Button
              size="sm"
              variant="outline"
              title="Import sản phẩm cũ từ sàn"
              onClick={() => handleImportListings(row.original)}
            >
              <DownloadIcon />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleRefresh(row.original.id)}
            >
              <RefreshCwIcon />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleDisconnect(row.original.id)}
            >
              <UnplugIcon />
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const taxonomyColumns = useMemo<ColumnDef<ChannelTaxonomyItem, unknown>[]>(
    () => [
      {
        accessorKey: "itemType",
        header: "Loại",
        cell: ({ row }) => (
          <Badge variant="secondary">{row.original.itemType}</Badge>
        ),
      },
      {
        accessorKey: "externalId",
        header: "ID",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.externalId}</span>
        ),
      },
      { accessorKey: "name", header: "Tên" },
    ],
    [],
  );

  return (
    <DashboardShell title="Kết nối kênh bán hàng (Multi-Account OAuth)">
      <div className="grid gap-4 md:grid-cols-3">
        {SUPPORTED_CHANNELS.map((ch) => (
          <Card key={ch.type}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span>{ch.label}</span>
                <Link2Icon className="text-primary" />
              </CardTitle>
              <CardDescription>{ch.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => handleStartOAuth(ch.type)}>
                <ExternalLinkIcon data-icon="inline-start" />
                OAuth2
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDialogChannel(ch.type)}
              >
                Gắn Token Sandbox
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Danh sách Shop / Kênh đã kết nối</CardTitle>
          <CardDescription>
            Hỗ trợ nhiều tài khoản trên mỗi nền tảng và tự động làm mới token
            trước khi hết hạn.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <DataTable
              columns={accountColumns}
              data={accounts}
              emptyText="Chưa có shop/kênh nào được kết nối."
            />
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogChannel !== null}
        onOpenChange={(open) => {
          if (!open) setDialogChannel(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Kết nối {dialogChannel?.toUpperCase()} (Sandbox / Dev Token)
            </DialogTitle>
            <DialogDescription>
              Dùng để test nhanh trên local hoặc nhập token sandbox được cấp từ
              partner portal.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSandboxConnect} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ch-ext-id">Shop / Channel ID</FieldLabel>
                <Input
                  id="ch-ext-id"
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  placeholder="shop_123456"
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ch-name">Tên hiển thị</FieldLabel>
                <Input
                  id="ch-name"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="TD Gia Dụng HCM"
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ch-token">Access Token</FieldLabel>
                <Input
                  id="ch-token"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="sandbox-access-token"
                  required
                />
              </Field>
            </FieldGroup>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogChannel(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Đang lưu..." : "Lưu kết nối"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={taxonomyAccount !== null}
        onOpenChange={(open) => {
          if (!open) setTaxonomyAccount(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Taxonomy Cache — {taxonomyAccount?.accountName}
            </DialogTitle>
            <DialogDescription>
              Danh mục cấp cuối, thuộc tính bắt buộc và vận chuyển/kho đã lưu
              trong DB.
            </DialogDescription>
          </DialogHeader>
          <DataTable columns={taxonomyColumns} data={taxonomyItems} />
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
