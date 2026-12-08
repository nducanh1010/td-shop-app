"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  DownloadIcon,
  ExternalLinkIcon,
  FolderTreeIcon,
  Link2Icon,
  RefreshCwIcon,
  UnplugIcon,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard-shell";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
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
  const { accessToken } = useAuth();
  const [accounts, setAccounts] = useState<ChannelAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogChannel, setDialogChannel] = useState<ChannelType | null>(null);
  const [externalId, setExternalId] = useState("");
  const [accountName, setAccountName] = useState("");
  const [manualToken, setManualToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [taxonomyAccount, setTaxonomyAccount] = useState<ChannelAccount | null>(
    null,
  );
  const [taxonomyItems, setTaxonomyItems] = useState<ChannelTaxonomyItem[]>([]);

  const loadAccounts = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const data = await fetchChannelAccounts(accessToken);
      setAccounts(data);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Không thể tải danh sách kênh kết nối";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  async function handleStartOAuth(channelType: ChannelType) {
    if (!accessToken) return;
    try {
      const redirectUri = `${window.location.origin}/channels/callback?channel=${channelType}`;
      const { authUrl } = await createChannelOAuthUrl(
        accessToken,
        channelType,
        redirectUri,
      );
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
    if (!accessToken || !dialogChannel) return;
    setSubmitting(true);
    try {
      await submitChannelCallback(accessToken, dialogChannel, {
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
      await loadAccounts();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Kết nối thất bại";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRefresh(id: number) {
    if (!accessToken) return;
    try {
      await refreshChannelAccount(accessToken, id);
      toast.success("Đã làm mới token");
      await loadAccounts();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Làm mới token thất bại";
      toast.error(msg);
    }
  }

  async function handleDisconnect(id: number) {
    if (!accessToken) return;
    try {
      await disconnectChannelAccount(accessToken, id);
      toast.success("Đã ngắt kết nối tài khoản");
      await loadAccounts();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Ngắt kết nối thất bại";
      toast.error(msg);
    }
  }

  async function handleSyncTaxonomy(account: ChannelAccount) {
    if (!accessToken) return;
    try {
      const res = await syncChannelTaxonomy(accessToken, account.id);
      toast.success(`Đã đồng bộ ${res.synced} mục danh mục/thuộc tính`);
      const items = await fetchChannelTaxonomy(accessToken, account.id);
      setTaxonomyItems(items);
      setTaxonomyAccount(account);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Đồng bộ danh mục thất bại";
      toast.error(msg);
    }
  }

  async function handleImportListings(account: ChannelAccount) {
    if (!accessToken) return;
    try {
      const res = await importChannelListings(accessToken, account.id);
      toast.success(
        `Import xong: ${res.imported} mới, ${res.updated} cập nhật`,
      );
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Import sản phẩm thất bại";
      toast.error(msg);
    }
  }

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
          {loading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : accounts.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Chưa có shop/kênh nào được kết nối.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nền tảng</TableHead>
                  <TableHead>Tên shop / kênh</TableHead>
                  <TableHead>External ID</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Hết hạn token</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((acc) => (
                  <TableRow key={acc.id}>
                    <TableCell className="font-medium uppercase">
                      {acc.channelType}
                    </TableCell>
                    <TableCell>{acc.accountName}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {acc.externalAccountId}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          acc.status === "connected"
                            ? "default"
                            : acc.status === "expired"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {acc.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {acc.accessTokenExpiresAt
                        ? new Date(acc.accessTokenExpiresAt).toLocaleString(
                            "vi-VN",
                          )
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          title="Đồng bộ danh mục & thuộc tính"
                          onClick={() => handleSyncTaxonomy(acc)}
                        >
                          <FolderTreeIcon />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          title="Import sản phẩm cũ từ sàn"
                          onClick={() => handleImportListings(acc)}
                        >
                          <DownloadIcon />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRefresh(acc.id)}
                        >
                          <RefreshCwIcon />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDisconnect(acc.id)}
                        >
                          <UnplugIcon />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Loại</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Tên</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {taxonomyItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Badge variant="secondary">{item.itemType}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.externalId}
                  </TableCell>
                  <TableCell>{item.name}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
