import { ChannelType } from './entities/channel-account.entity';

export interface OAuthTokenBundle {
  externalAccountId: string;
  accountName: string;
  accessToken: string;
  refreshToken?: string | null;
  expiresInSeconds: number;
  refreshExpiresInSeconds?: number | null;
  metadata?: Record<string, unknown>;
}

export interface OAuthProviderPort {
  buildAuthUrl(
    channelType: ChannelType,
    redirectUri: string,
    state: string,
  ): string;

  exchangeCode(
    channelType: ChannelType,
    code: string,
    externalAccountId?: string,
  ): Promise<OAuthTokenBundle>;

  refreshToken(
    channelType: ChannelType,
    refreshToken: string,
    externalAccountId: string,
  ): Promise<OAuthTokenBundle>;
}

export const OAUTH_PROVIDER_PORT = Symbol('OAUTH_PROVIDER_PORT');
