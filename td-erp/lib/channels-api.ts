import { apiFetch } from "@/lib/api";

export type ChannelType = "shopee" | "tiktok" | "youtube" | "instagram";

export interface ChannelAccount {
  id: number;
  channelType: ChannelType;
  externalAccountId: string;
  accountName: string;
  status: "connected" | "expired" | "disconnected";
  accessTokenExpiresAt: string | null;
  refreshTokenExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelTaxonomyItem {
  id: number;
  channelAccountId: number;
  channelType: ChannelType;
  itemType: "category" | "attribute" | "logistic" | "warehouse";
  externalId: string;
  parentExternalId: string | null;
  name: string;
  isLeaf: boolean;
  payload: Record<string, unknown> | null;
  syncedAt: string;
}

export function fetchChannelAccounts(): Promise<ChannelAccount[]> {
  return apiFetch<ChannelAccount[]>("/channels");
}

export function createChannelOAuthUrl(
  channelType: ChannelType,
  redirectUri: string,
): Promise<{ authUrl: string; state: string }> {
  return apiFetch<{ authUrl: string; state: string }>(
    `/channels/${channelType}/oauth-url`,
    {
      method: "POST",
      body: JSON.stringify({ redirectUri }),
    },
  );
}

export function submitChannelCallback(
  channelType: ChannelType,
  payload: {
    code?: string;
    externalAccountId?: string;
    accountName?: string;
    accessToken?: string;
    refreshToken?: string;
    expiresInSeconds?: number;
  },
): Promise<ChannelAccount> {
  return apiFetch<ChannelAccount>(`/channels/${channelType}/callback`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function refreshChannelAccount(id: number): Promise<ChannelAccount> {
  return apiFetch<ChannelAccount>(`/channels/${id}/refresh`, {
    method: "POST",
  });
}

export function disconnectChannelAccount(id: number): Promise<ChannelAccount> {
  return apiFetch<ChannelAccount>(`/channels/${id}`, {
    method: "DELETE",
  });
}

export function syncChannelTaxonomy(id: number): Promise<{ synced: number }> {
  return apiFetch<{ synced: number }>(`/channels/${id}/sync-taxonomy`, {
    method: "POST",
  });
}

export function importChannelListings(
  id: number,
): Promise<{ imported: number; updated: number }> {
  return apiFetch<{ imported: number; updated: number }>(
    `/channels/${id}/import-listings`,
    { method: "POST" },
  );
}

export function fetchChannelTaxonomy(
  id: number,
): Promise<ChannelTaxonomyItem[]> {
  return apiFetch<ChannelTaxonomyItem[]>(`/channels/${id}/taxonomy`);
}
