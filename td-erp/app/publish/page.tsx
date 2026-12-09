"use client";

import React, { useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  FileSpreadsheetIcon,
  RotateCcwIcon,
  SendIcon,
  Wand2Icon,
} from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
import writeXlsxFile from "write-excel-file/browser";
import { DashboardShell } from "@/components/dashboard-shell";
import { DataTable } from "@/components/data-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api";
import { fetchChannelAccounts } from "@/lib/channels-api";
import { fetchProducts } from "@/lib/products-api";
import {
  ChannelListing,
  fetchPublishJobs,
  prepareChannelDraft,
  PublishJob,
  retryPublishJob,
  submitListingPublish,
  updateDraftPayload,
} from "@/lib/publish-api";

export default function PublishPage() {
  const { data: products = [] } = useSWR("products-all", () => fetchProducts());
  const { data: accounts = [] } = useSWR("channels", fetchChannelAccounts);
  const { data: jobs = [], mutate: mutateJobs } = useSWR(
    "publish-jobs",
    fetchPublishJobs,
  );

  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [activeListing, setActiveListing] = useState<ChannelListing | null>(
    null,
  );
  const [payloadJson, setPayloadJson] = useState<string>("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const ecommerceAccounts = accounts.filter(
    (a) => a.channelType === "shopee" || a.channelType === "tiktok",
  );

  async function handlePrepare() {
    if (!selectedProductId || !selectedAccountId) {
      toast.error("Vui lòng chọn Sản phẩm và Shop đích");
      return;
    }
    setBusy(true);
    try {
      const res = await prepareChannelDraft(
        Number(selectedProductId),
        Number(selectedAccountId),
      );
      setActiveListing(res.listing);
      setPayloadJson(JSON.stringify(res.listing.draftPayload ?? {}, null, 2));
      setValidationErrors(res.validation.errors);
      await mutateJobs();
      if (res.validation.valid) {
        toast.success("Đã auto-fill payload chuẩn SDK — sẵn sàng duyệt");
      } else {
        toast.warning("Payload còn thiếu thông số, hãy chỉnh trước khi đăng");
      }
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Auto-fill thất bại",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveAndValidate() {
    if (!activeListing) return;
    setBusy(true);
    try {
      const parsed = JSON.parse(payloadJson) as Record<string, unknown>;
      const res = await updateDraftPayload(activeListing.id, parsed);
      setActiveListing(res.listing);
      setValidationErrors(res.validation.errors);
      await mutateJobs();
      if (res.validation.valid) {
        toast.success("Payload hợp lệ — đã chuyển trạng thái chờ duyệt");
      } else {
        toast.warning("Payload vẫn còn lỗi validation");
      }
    } catch (err) {
      toast.error(
        err instanceof SyntaxError
          ? "JSON không hợp lệ"
          : err instanceof ApiClientError
            ? err.message
            : "Lưu payload thất bại",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish() {
    if (!activeListing) return;
    setBusy(true);
    try {
      const res = await submitListingPublish(activeListing.id);
      await mutateJobs();
      toast.success(
        res.queued
          ? "Đã đưa job Publish vào hàng đợi BullMQ"
          : `Publish hoàn tất (${res.job.status})`,
      );
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Publish thất bại",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleExportShopeeExcel() {
    const product = products.find((p) => p.id === Number(selectedProductId));
    if (!product) {
      toast.error("Vui lòng chọn sản phẩm để xuất Excel");
      return;
    }

    const parsed = payloadJson
      ? (JSON.parse(payloadJson) as Record<string, unknown>)
      : {};
    const rows = [
      [
        { value: "Ngành hàng (Category ID)", fontWeight: "bold" as const },
        { value: "Tên sản phẩm", fontWeight: "bold" as const },
        { value: "Mô tả sản phẩm", fontWeight: "bold" as const },
        { value: "SKU phân loại", fontWeight: "bold" as const },
        { value: "Giá (VND)", fontWeight: "bold" as const },
        { value: "Kho hàng", fontWeight: "bold" as const },
        { value: "Cân nặng (kg)", fontWeight: "bold" as const },
      ],
      ...(product.variants ?? []).map((v) => [
        { value: String(parsed.category_id ?? "") },
        { value: String(parsed.item_name ?? product.name) },
        { value: String(parsed.description ?? product.description ?? "") },
        { value: v.sku },
        { value: Number(v.price) },
        { value: Number(v.stock) },
        { value: Number(product.weightKg) },
      ]),
    ];

    await writeXlsxFile(rows).toFile(
      `shopee-bulk-${product.slug || product.id}.xlsx`,
    );
    toast.success("Đã xuất file Excel chuẩn đăng hàng loạt Shopee");
  }

  async function handleRetry(jobId: number) {
    try {
      await retryPublishJob(jobId);
      await mutateJobs();
      toast.success("Đã chạy lại PublishJob");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Retry thất bại",
      );
    }
  }

  const jobColumns = useMemo<ColumnDef<PublishJob, unknown>[]>(
    () => [
      { accessorKey: "id", header: "Job #" },
      {
        accessorKey: "channelType",
        header: "Kênh",
        cell: ({ row }) => (
          <span className="font-medium uppercase">
            {row.original.channelType}
          </span>
        ),
      },
      { accessorKey: "productId", header: "Product ID" },
      {
        accessorKey: "status",
        header: "Trạng thái",
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "published"
                ? "default"
                : row.original.status === "failed"
                  ? "destructive"
                  : "secondary"
            }
          >
            {row.original.status}
          </Badge>
        ),
      },
      { accessorKey: "attempts", header: "Lần thử" },
      {
        accessorKey: "errorMessage",
        header: "Ghi chú / Lỗi",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.errorMessage || "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Thao tác</div>,
        cell: ({ row }) =>
          row.original.status === "failed" ? (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleRetry(row.original.id)}
              >
                <RotateCcwIcon data-icon="inline-start" />
                Retry
              </Button>
            </div>
          ) : null,
      },
    ],
    [],
  );

  return (
    <DashboardShell title="Preview & Publish Đa Kênh (Shopee / TikTok)">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>1. Chọn Sản phẩm &amp; Shop đích</CardTitle>
            <CardDescription>
              Tự động fill SDK payload từ ProductContext và Taxonomy Cache.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="pub-prod">Sản phẩm gốc</FieldLabel>
                <select
                  id="pub-prod"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                >
                  <option value="">-- Chọn sản phẩm --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.id} — {p.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field>
                <FieldLabel htmlFor="pub-acc">Shop đích (Shopee / TikTok)</FieldLabel>
                <select
                  id="pub-acc"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                >
                  <option value="">-- Chọn shop đã kết nối --</option>
                  {ecommerceAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      [{a.channelType.toUpperCase()}] {a.accountName}
                    </option>
                  ))}
                </select>
              </Field>
            </FieldGroup>

            <div className="flex flex-wrap gap-2">
              <Button onClick={handlePrepare} disabled={busy}>
                <Wand2Icon data-icon="inline-start" />
                Auto-fill Payload
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleExportShopeeExcel}
              >
                <FileSpreadsheetIcon data-icon="inline-start" />
                Xuất Excel Shopee
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Preview &amp; Xác nhận SDK Payload</CardTitle>
            <CardDescription>
              Kiểm tra và chỉnh sửa payload trước khi gửi qua API hoặc xuất
              Excel.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {validationErrors.length > 0 ? (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Cần bổ sung trường bắt buộc</AlertTitle>
                <AlertDescription>
                  {validationErrors.join(" | ")}
                </AlertDescription>
              </Alert>
            ) : activeListing ? (
              <Alert>
                <CheckCircle2Icon />
                <AlertTitle>Payload hợp lệ</AlertTitle>
                <AlertDescription>
                  Listing #{activeListing.id} ({activeListing.channelType}) sẵn
                  sàng publish.
                </AlertDescription>
              </Alert>
            ) : null}

            <Textarea
              rows={12}
              className="font-mono text-xs"
              placeholder="Nhấn Auto-fill Payload để sinh JSON..."
              value={payloadJson}
              onChange={(e) => setPayloadJson(e.target.value)}
            />

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!activeListing || busy}
                onClick={handleSaveAndValidate}
              >
                Lưu &amp; Validate lại
              </Button>
              <Button
                type="button"
                disabled={!activeListing || busy}
                onClick={handlePublish}
              >
                <SendIcon data-icon="inline-start" />
                Xác nhận &amp; Publish
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lịch sử Publish Jobs</CardTitle>
          <CardDescription>
            Theo dõi trạng thái xử lý và thử lại khi gặp lỗi tạm thời.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={jobColumns}
            data={jobs}
            emptyText="Chưa có PublishJob nào."
          />
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
