"use client";

import React, { useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  CheckCircle2Icon,
  CloudUploadIcon,
  ExternalLinkIcon,
  FilmIcon,
  Loader2Icon,
  SparklesIcon,
  VideoIcon,
} from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api";
import { fetchChannelAccounts } from "@/lib/channels-api";
import {
  approveMediaDraft,
  listMediaAssets,
  MediaAsset,
  publishMediaToInstagram,
  publishMediaToYoutube,
  RenderProgressEvent,
  startHyperframesRender,
  subscribeRenderStream,
  updateYoutubeMetadata,
} from "@/lib/media-api";
import { fetchProducts } from "@/lib/products-api";

export default function VideosPage() {
  const { data: products = [] } = useSWR("products-all", () => fetchProducts());
  const { data: accounts = [] } = useSWR("channels", fetchChannelAccounts);
  const { data: assets = [], mutate: mutateAssets } = useSWR(
    "media-assets",
    () => listMediaAssets(),
  );

  const youtubeAccounts = useMemo(
    () => accounts.filter((a) => a.channelType === "youtube"),
    [accounts],
  );
  const instagramAccounts = useMemo(
    () => accounts.filter((a) => a.channelType === "instagram"),
    [accounts],
  );

  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [aspectRatio, setAspectRatio] = useState<string>("9:16");
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] =
    useState<RenderProgressEvent | null>(null);

  const [activeAsset, setActiveAsset] = useState<MediaAsset | null>(null);
  const [selectedYoutubeAccountId, setSelectedYoutubeAccountId] =
    useState<string>("");
  const [ytTitle, setYtTitle] = useState<string>("");
  const [ytDescription, setYtDescription] = useState<string>("");
  const [ytTags, setYtTags] = useState<string>("");
  const [ytPrivacy, setYtPrivacy] = useState<"private" | "unlisted" | "public">(
    "private",
  );
  const [approving, setApproving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [selectedInstagramAccountId, setSelectedInstagramAccountId] =
    useState<string>("");
  const [igCaption, setIgCaption] = useState<string>("");
  const [publishingIg, setPublishingIg] = useState(false);

  function selectAsset(asset: MediaAsset) {
    setActiveAsset(asset);
    setYtTitle(asset.youtubeMetadata?.title ?? `${asset.title} #Shorts`);
    setYtDescription(asset.youtubeMetadata?.description ?? "");
    setIgCaption(
      asset.youtubeMetadata?.description || `${asset.title} #Reels #GiaDung`,
    );
    setYtTags((asset.youtubeMetadata?.tags ?? []).join(", "));
    setYtPrivacy(asset.youtubeMetadata?.privacyStatus ?? "private");
  }

  async function handleStartRender() {
    if (!selectedProductId) {
      toast.error("Vui lòng chọn sản phẩm để tạo video");
      return;
    }

    setRendering(true);
    setRenderProgress(null);
    try {
      const { jobId } = await startHyperframesRender({
        productId: Number(selectedProductId),
        customPrompt: customPrompt.trim() || undefined,
        aspectRatio,
      });

      await subscribeRenderStream(jobId, (evt) => {
        setRenderProgress(evt);
      });

      const refreshed = await mutateAssets();
      if (refreshed && refreshed.length > 0) {
        selectAsset(refreshed[0]);
      }
      toast.success("Hyperframes render hoàn tất — đã lưu bản nháp MediaAsset");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Render thất bại",
      );
    } finally {
      setRendering(false);
    }
  }

  async function handleApproveDraft() {
    if (!activeAsset) return;
    setApproving(true);
    try {
      const updated = await approveMediaDraft(activeAsset.id);
      selectAsset(updated);
      await mutateAssets();
      toast.success("Đã duyệt video và lưu MP4 lên Cloudflare R2 (Ready)");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Duyệt video thất bại",
      );
    } finally {
      setApproving(false);
    }
  }

  async function handleSaveMetadata() {
    if (!activeAsset) return;
    try {
      const updated = await updateYoutubeMetadata(activeAsset.id, {
        title: ytTitle,
        description: ytDescription,
        tags: ytTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        privacyStatus: ytPrivacy,
      });
      selectAsset(updated);
      await mutateAssets();
      toast.success("Đã lưu metadata YouTube Shorts");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Lưu metadata thất bại",
      );
    }
  }

  async function handlePublishYoutube() {
    if (!activeAsset) return;
    if (!selectedYoutubeAccountId) {
      toast.error("Vui lòng chọn tài khoản YouTube đã kết nối");
      return;
    }

    setPublishing(true);
    try {
      const res = await publishMediaToYoutube(activeAsset.id, {
        accountId: Number(selectedYoutubeAccountId),
        title: ytTitle,
        description: ytDescription,
        tags: ytTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        privacyStatus: ytPrivacy,
      });
      selectAsset(res.asset);
      await mutateAssets();
      toast.success(
        res.queued
          ? "Đã đẩy video vào hàng đợi YouTube BullMQ"
          : "Đã đăng YouTube Shorts thành công",
      );
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Đăng YouTube thất bại",
      );
    } finally {
      setPublishing(false);
    }
  }

  async function handlePublishInstagram() {
    if (!activeAsset) return;
    if (!selectedInstagramAccountId) {
      toast.error("Vui lòng chọn tài khoản Instagram Business đã kết nối");
      return;
    }

    setPublishingIg(true);
    try {
      const res = await publishMediaToInstagram(activeAsset.id, {
        accountId: Number(selectedInstagramAccountId),
        caption: igCaption.trim() || undefined,
      });
      selectAsset(res.asset);
      await mutateAssets();
      toast.success(
        res.queued
          ? "Đã đẩy video vào hàng đợi Instagram Reels BullMQ"
          : "Đã đăng Instagram Reels thành công",
      );
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Đăng Instagram Reels thất bại",
      );
    } finally {
      setPublishingIg(false);
    }
  }

  const assetColumns = useMemo<ColumnDef<MediaAsset, unknown>[]>(
    () => [
      { accessorKey: "id", header: "ID" },
      { accessorKey: "title", header: "Tiêu đề" },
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
      {
        accessorKey: "r2Key",
        header: "R2 Key",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.r2Key ?? "Chưa lưu R2 (Draft)"}
          </span>
        ),
      },
      {
        accessorKey: "remoteVideoUrl",
        header: "YouTube URL",
        cell: ({ row }) =>
          row.original.remoteVideoUrl ? (
            <a
              href={row.original.remoteVideoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary underline"
            >
              Xem Shorts <ExternalLinkIcon className="size-3" />
            </a>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        id: "actions",
        header: "Thao tác",
        cell: ({ row }) => (
          <Button
            size="sm"
            variant="outline"
            onClick={() => selectAsset(row.original)}
          >
            Chọn
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <DashboardShell title="Video Studio & YouTube Shorts (T07)">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SparklesIcon className="size-5 text-primary" />
              Hyperframes Video Generator
            </CardTitle>
            <CardDescription>
              Stream tiến trình qua SSE (không ghi DB từng chunk) và chỉ lưu
              MediaAsset bản nháp khi hoàn tất.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="video-product">Sản phẩm gốc</FieldLabel>
                <select
                  id="video-product"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="">-- Chọn sản phẩm --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.id} - {p.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field>
                <FieldLabel htmlFor="aspect-ratio">Tỉ lệ khung hình</FieldLabel>
                <select
                  id="aspect-ratio"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="9:16">9:16 (YouTube Shorts / TikTok)</option>
                  <option value="16:9">16:9 (YouTube Standard)</option>
                  <option value="1:1">1:1 (Square)</option>
                </select>
              </Field>

              <Field>
                <FieldLabel htmlFor="custom-prompt">
                  Ghi chú kịch bản bổ sung (tuỳ chọn)
                </FieldLabel>
                <Textarea
                  id="custom-prompt"
                  rows={3}
                  placeholder="Ví dụ: Nhấn mạnh dung tích 6L và bảo hành 12 tháng..."
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                />
              </Field>
            </FieldGroup>

            <Button onClick={handleStartRender} disabled={rendering}>
              {rendering ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : (
                <FilmIcon className="mr-2 size-4" />
              )}
              {rendering ? "Đang render SSE..." : "Tạo Video Hyperframes"}
            </Button>

            {renderProgress && (
              <Alert>
                <AlertTitle className="flex items-center justify-between">
                  <span className="uppercase">{renderProgress.stage}</span>
                  <span>{renderProgress.progress}%</span>
                </AlertTitle>
                <AlertDescription className="space-y-2">
                  <p>{renderProgress.message}</p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${renderProgress.progress}%` }}
                    />
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <VideoIcon className="size-5 text-red-500" />
              Duyệt R2 & Đăng YouTube Shorts
            </CardTitle>
            <CardDescription>
              Xem trước video nháp, duyệt để lưu vĩnh viễn lên Cloudflare R2,
              sau đó chỉnh metadata và đăng lên YouTube.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!activeAsset ? (
              <p className="text-sm text-muted-foreground">
                Hãy render video mới hoặc chọn một MediaAsset từ bảng bên dưới.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
                  <div>
                    <div className="font-medium">{activeAsset.title}</div>
                    <div className="text-xs text-muted-foreground">
                      Asset #{activeAsset.id} · Trạng thái:{" "}
                      <span className="font-semibold uppercase">
                        {activeAsset.status}
                      </span>
                    </div>
                  </div>
                  {activeAsset.status === "draft" && (
                    <Button
                      size="sm"
                      onClick={handleApproveDraft}
                      disabled={approving}
                    >
                      <CloudUploadIcon className="mr-2 size-4" />
                      {approving ? "Đang lưu R2..." : "Duyệt & Lưu vào R2"}
                    </Button>
                  )}
                  {activeAsset.status === "ready" && (
                    <Badge className="gap-1">
                      <CheckCircle2Icon className="size-3" /> Đã lưu R2
                    </Badge>
                  )}
                </div>

                {(activeAsset.r2PublicUrl || activeAsset.externalPreviewUrl) && (
                  <div className="rounded-md border bg-muted/30 p-3 text-xs">
                    <div className="mb-1 font-medium">Preview URL:</div>
                    <div className="truncate font-mono text-muted-foreground">
                      {activeAsset.r2PublicUrl || activeAsset.externalPreviewUrl}
                    </div>
                  </div>
                )}

                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="yt-account">
                      Kênh YouTube đích
                    </FieldLabel>
                    <select
                      id="yt-account"
                      value={selectedYoutubeAccountId}
                      onChange={(e) =>
                        setSelectedYoutubeAccountId(e.target.value)
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                    >
                      <option value="">-- Chọn kênh YouTube --</option>
                      {youtubeAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.accountName} (#{acc.externalAccountId})
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="yt-title">
                      Tiêu đề YouTube Shorts
                    </FieldLabel>
                    <Input
                      id="yt-title"
                      value={ytTitle}
                      onChange={(e) => setYtTitle(e.target.value)}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="yt-desc">Mô tả</FieldLabel>
                    <Textarea
                      id="yt-desc"
                      rows={3}
                      value={ytDescription}
                      onChange={(e) => setYtDescription(e.target.value)}
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field>
                      <FieldLabel htmlFor="yt-tags">
                        Tags (phân cách dấu phẩy)
                      </FieldLabel>
                      <Input
                        id="yt-tags"
                        value={ytTags}
                        onChange={(e) => setYtTags(e.target.value)}
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="yt-privacy">
                        Chế độ hiển thị
                      </FieldLabel>
                      <select
                        id="yt-privacy"
                        value={ytPrivacy}
                        onChange={(e) =>
                          setYtPrivacy(
                            e.target.value as "private" | "unlisted" | "public",
                          )
                        }
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                      >
                        <option value="private">Private</option>
                        <option value="unlisted">Unlisted</option>
                        <option value="public">Public</option>
                      </select>
                    </Field>
                  </div>
                </FieldGroup>

                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleSaveMetadata}>
                    Lưu Metadata
                  </Button>
                  <Button
                    onClick={handlePublishYoutube}
                    disabled={
                      publishing || activeAsset.status !== "ready"
                    }
                  >
                    <VideoIcon className="mr-2 size-4" />
                    {publishing ? "Đang đăng..." : "Đăng lên YouTube"}
                  </Button>
                </div>

                <div className="space-y-3 border-t pt-4">
                  <div className="text-sm font-semibold">
                    Đăng Instagram Reels (Meta Graph API)
                  </div>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="ig-account">
                        Tài khoản Instagram Business
                      </FieldLabel>
                      <select
                        id="ig-account"
                        value={selectedInstagramAccountId}
                        onChange={(e) =>
                          setSelectedInstagramAccountId(e.target.value)
                        }
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                      >
                        <option value="">-- Chọn Instagram Reels --</option>
                        {instagramAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.accountName} (#{acc.externalAccountId})
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="ig-caption">
                        Caption & Hashtags Reels
                      </FieldLabel>
                      <Textarea
                        id="ig-caption"
                        rows={2}
                        value={igCaption}
                        onChange={(e) => setIgCaption(e.target.value)}
                      />
                    </Field>
                  </FieldGroup>
                  <Button
                    variant="secondary"
                    onClick={handlePublishInstagram}
                    disabled={
                      publishingIg ||
                      (activeAsset.status !== "ready" &&
                        activeAsset.status !== "published")
                    }
                  >
                    <FilmIcon className="mr-2 size-4" />
                    {publishingIg
                      ? "Đang đăng Reels..."
                      : "Đăng Instagram Reels"}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Lịch sử MediaAsset</CardTitle>
          <CardDescription>
            Theo dõi vòng đời draft → ready (R2) → published (YouTube Shorts).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable columns={assetColumns} data={assets} />
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
