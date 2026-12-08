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
