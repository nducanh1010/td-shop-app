import { apiFetch, getAccessToken } from "@/lib/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export interface YoutubeMetadata {
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  privacyStatus: "private" | "unlisted" | "public";
  isShorts: boolean;
}

export interface MediaAsset {
  id: number;
  productId: number;
  title: string;
  status: "draft" | "ready" | "published" | "failed";
  provider: string;
  externalPreviewUrl: string | null;
  expiresAt: string | null;
  r2Key: string | null;
  r2PublicUrl: string | null;
  promptContext: Record<string, unknown> | null;
  youtubeMetadata: YoutubeMetadata | null;
  remoteVideoId: string | null;
  remoteVideoUrl: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface RenderProgressEvent {
  jobId: string;
  productId: number;
  stage: "queued" | "scripting" | "rendering" | "encoding" | "completed" | "failed";
  progress: number;
  message: string;
  mediaAssetId?: number;
  externalPreviewUrl?: string;
}

export function startHyperframesRender(payload: {
  productId: number;
  customPrompt?: string;
  aspectRatio?: string;
}) {
  return apiFetch<{ jobId: string; promptContext: Record<string, unknown> }>(
    "/media/render",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function subscribeRenderStream(
  jobId: string,
  onEvent: (event: RenderProgressEvent) => void,
): Promise<void> {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE_URL}/media/renders/${jobId}/stream`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!res.ok || !res.body) {
    throw new Error(`Không thể kết nối SSE stream (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const dataLine = chunk
        .split("\n")
        .find((line) => line.startsWith("data:"));
      if (!dataLine) continue;
      const jsonStr = dataLine.slice(5).trim();
      if (!jsonStr) continue;
      try {
        const parsed = JSON.parse(jsonStr) as RenderProgressEvent;
        onEvent(parsed);
      } catch {
        // Ignore malformed SSE frame
      }
    }
  }
}

export function listMediaAssets(productId?: number) {
  const query = productId ? `?productId=${productId}` : "";
  return apiFetch<MediaAsset[]>(`/media/assets${query}`);
}

export function approveMediaDraft(assetId: number) {
  return apiFetch<MediaAsset>(`/media/assets/${assetId}/approve`, {
    method: "POST",
  });
}

export function updateYoutubeMetadata(
  assetId: number,
  payload: Partial<YoutubeMetadata>,
) {
  return apiFetch<MediaAsset>(`/media/assets/${assetId}/youtube-metadata`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function publishMediaToYoutube(
  assetId: number,
  payload: Partial<YoutubeMetadata> & { accountId: number },
) {
  return apiFetch<{ queued: boolean; asset: MediaAsset }>(
    `/media/assets/${assetId}/publish/youtube`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export function publishMediaToInstagram(
  assetId: number,
  payload: { accountId: number; caption?: string },
) {
  return apiFetch<{ queued: boolean; asset: MediaAsset }>(
    `/media/assets/${assetId}/publish/instagram`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}
