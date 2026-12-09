import { apiFetch } from "@/lib/api";

export interface ChannelListing {
  id: number;
  productId: number;
  channelAccountId: number;
  channelType: "shopee" | "tiktok" | "youtube" | "instagram";
  remoteItemId: string | null;
  remoteCategoryId: string | null;
  syncStatus: "draft" | "published" | "failed";
  draftPayload: Record<string, unknown> | null;
  remoteMediaMap: Record<string, string> | null;
  updatedAt: string;
}

export interface PublishJob {
  id: number;
  channelListingId: number;
  productId: number;
  channelAccountId: number;
  channelType: "shopee" | "tiktok" | "youtube" | "instagram";
  status:
    | "draft"
    | "validating"
    | "pending_approval"
    | "queued"
    | "publishing"
    | "published"
    | "failed";
  sanitizedRequest: Record<string, unknown> | null;
  sanitizedResponse: Record<string, unknown> | null;
  errorMessage: string | null;
  attempts: number;
  createdAt: string;
}

export interface PreparePublishResponse {
  listing: ChannelListing;
  job: PublishJob;
  validation: { valid: boolean; errors: string[] };
}

export function prepareChannelDraft(
  productId: number,
  channelAccountId: number,
): Promise<PreparePublishResponse> {
  return apiFetch<PreparePublishResponse>("/publish/prepare", {
    method: "POST",
    body: JSON.stringify({ productId, channelAccountId }),
  });
}

export function updateDraftPayload(
  listingId: number,
  draftPayload: Record<string, unknown>,
): Promise<PreparePublishResponse> {
  return apiFetch<PreparePublishResponse>(
    `/publish/listings/${listingId}/payload`,
    {
      method: "PATCH",
      body: JSON.stringify({ draftPayload }),
    },
  );
}

export function submitListingPublish(
  listingId: number,
): Promise<{ queued: boolean; job: PublishJob }> {
  return apiFetch<{ queued: boolean; job: PublishJob }>(
    `/publish/listings/${listingId}/submit`,
    { method: "POST" },
  );
}

export function retryPublishJob(
  jobId: number,
): Promise<{ queued: boolean; job: PublishJob }> {
  return apiFetch<{ queued: boolean; job: PublishJob }>(
    `/publish/jobs/${jobId}/retry`,
    { method: "POST" },
  );
}

export function fetchPublishJobs(): Promise<PublishJob[]> {
  return apiFetch<PublishJob[]>("/publish/jobs");
}
