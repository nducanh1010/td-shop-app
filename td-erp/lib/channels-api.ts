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

export async function fetchChannelAccounts(
  token: string,
): Promise<ChannelAccount[]> {
  return apiFetch<ChannelAccount[]>("/channels", { token });
}

export async function createChannelOAuthUrl(
  token: string,
  channelType: ChannelType,
  redirectUri: string,
): Promise<{ authUrl: string; state: string }> {
  return apiFetch<{ authUrl: string; state: string }>(
    `/channels/${channelType}/oauth-url`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ redirectUri }),
    },
  );
}

export async function submitChannelCallback(
  token: string,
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
    token,
    body: JSON.stringify(payload),
  });
}

export async function refreshChannelAccount(
  token: string,
  id: number,
): Promise<ChannelAccount> {
  return apiFetch<ChannelAccount>(`/channels/${id}/refresh`, {
    method: "POST",
    token,
  });
}

export async function disconnectChannelAccount(
  token: string,
  id: number,
): Promise<ChannelAccount> {
  return apiFetch<ChannelAccount>(`/channels/${id}`, {
    method: "DELETE",
    token,
  });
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

export async function syncChannelTaxonomy(
  token: string,
  id: number,
): Promise<{ synced: number }> {
  return apiFetch<{ synced: number }>(`/channels/${id}/sync-taxonomy`, {
    method: "POST",
    token,
  });
}

export async function importChannelListings(
  token: string,
  id: number,
): Promise<{ imported: number; updated: number }> {
  return apiFetch<{ imported: number; updated: number }>(
    `/channels/${id}/import-listings`,
    {
      method: "POST",
      token,
    },
  );
}

export async function fetchChannelTaxonomy(
  token: string,
  id: number,
): Promise<ChannelTaxonomyItem[]> {
  return apiFetch<ChannelTaxonomyItem[]>(`/channels/${id}/taxonomy`, { token });
}
