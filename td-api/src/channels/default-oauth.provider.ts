import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import { ChannelType } from './entities/channel-account.entity';
import { OAuthProviderPort, OAuthTokenBundle } from './oauth-provider.port';

/**
 * Default OAuth2 provider adapter supporting Shopee (live/sandbox/mock), TikTok Shop, and YouTube.
 */
@Injectable()
export class DefaultOAuthProvider implements OAuthProviderPort {
  constructor(private readonly configService: ConfigService) {}

  private isShopeeMockMode(): boolean {
    return this.configService.get<string>('SHOPEE_MODE') === 'mock';
  }

  buildAuthUrl(
    channelType: ChannelType,
    redirectUri: string,
    state: string,
  ): string {
    if (channelType === ChannelType.SHOPEE) {
      if (this.isShopeeMockMode()) {
        const separator = redirectUri.includes('?') ? '&' : '?';
        return `${redirectUri}${separator}code=mock-shopee-code&shop_id=mock-shopee-1&state=${encodeURIComponent(state)}`;
      }

      const partnerId = this.configService.get<string>('SHOPEE_PARTNER_ID');
      const partnerKey = this.configService.get<string>('SHOPEE_PARTNER_KEY');
      if (!partnerId || !partnerKey) {
        throw new ServiceUnavailableException(
          'SHOPEE_PARTNER_ID and SHOPEE_PARTNER_KEY are required (or set SHOPEE_MODE=mock for local dev)',
        );
      }

      const host =
        this.configService.get<string>('SHOPEE_API_BASE') ||
        'https://partner.shopeemobile.com';
      const path = '/api/v2/shop/auth_partner';
      const timestamp = Math.floor(Date.now() / 1000);
      const sign = createHmac('sha256', partnerKey)
        .update(`${partnerId}${path}${timestamp}`)
        .digest('hex');

      const params = new URLSearchParams({
        partner_id: partnerId,
        timestamp: String(timestamp),
        sign,
        redirect: redirectUri,
      });
      return `${host}${path}?${params.toString()}`;
    }

    if (channelType === ChannelType.TIKTOK) {
      const appKey = this.configService.get<string>('TIKTOK_APP_KEY');
      if (!appKey) {
        throw new ServiceUnavailableException(
          'TIKTOK_APP_KEY is required in .env',
        );
      }
      const params = new URLSearchParams({
        app_key: appKey,
        state,
        redirect_uri: redirectUri,
      });
      return `https://services.tiktokshop.com/open/authorize?${params.toString()}`;
    }

    if (channelType === ChannelType.YOUTUBE) {
      const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
      if (!clientId) {
        throw new ServiceUnavailableException(
          'GOOGLE_CLIENT_ID is required in .env',
        );
      }
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        access_type: 'offline',
        prompt: 'consent',
        scope:
          'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
        state,
      });
      return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    }

    if (channelType === ChannelType.INSTAGRAM) {
      if (this.configService.get<string>('META_MODE') === 'mock') {
        const separator = redirectUri.includes('?') ? '&' : '?';
        return `${redirectUri}${separator}code=mock-ig-code&shop_id=mock-ig-1&state=${encodeURIComponent(state)}`;
      }
      const appId = this.configService.get<string>('META_APP_ID');
      if (!appId) {
        throw new ServiceUnavailableException(
          'META_APP_ID is required in .env (or set META_MODE=mock for local dev)',
        );
      }
      const params = new URLSearchParams({
        client_id: appId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope:
          'instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement',
        state,
      });
      return `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
    }

    throw new ServiceUnavailableException(
      `OAuth flow for ${channelType} is not enabled yet`,
    );
  }

  async exchangeCode(
    channelType: ChannelType,
    code: string,
    externalAccountId?: string,
  ): Promise<OAuthTokenBundle> {
    if (channelType === ChannelType.SHOPEE && this.isShopeeMockMode()) {
      const shopId = externalAccountId || 'mock-shopee-1';
      return {
        externalAccountId: shopId,
        accountName: `Shopee Mock (${shopId})`,
        accessToken: `mock-access-${code}`,
        refreshToken: `mock-refresh-${code}`,
        expiresInSeconds: 14400,
        refreshExpiresInSeconds: 30 * 24 * 3600,
        metadata: { mode: 'mock' },
      };
    }

    if (channelType === ChannelType.YOUTUBE) {
      const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
      const clientSecret =
        this.configService.get<string>('GOOGLE_CLIENT_SECRET');
      const redirectUri =
        this.configService.get<string>('GOOGLE_REDIRECT_URI') || '';

      if (!clientId || !clientSecret) {
        throw new ServiceUnavailableException(
          'Google OAuth credentials are not configured',
        );
      }

      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const json = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error_description?: string;
      };
      if (!res.ok || !json.access_token) {
        throw new ServiceUnavailableException(
          json.error_description || 'YouTube OAuth token exchange failed',
        );
      }
      return {
        externalAccountId: externalAccountId || `yt-${Date.now()}`,
        accountName: `YouTube Channel (${externalAccountId || 'New'})`,
        accessToken: json.access_token,
        refreshToken: json.refresh_token ?? null,
        expiresInSeconds: json.expires_in ?? 3600,
      };
    }

    if (
      channelType === ChannelType.INSTAGRAM &&
      this.configService.get<string>('META_MODE') === 'mock'
    ) {
      const igUserId = externalAccountId || 'mock-ig-1';
      return {
        externalAccountId: igUserId,
        accountName: `Instagram Reels Mock (${igUserId})`,
        accessToken: `mock-ig-access-${code}`,
        refreshToken: null,
        expiresInSeconds: 60 * 24 * 3600,
        metadata: { mode: 'mock', mediaType: 'REELS' },
      };
    }

    if (channelType === ChannelType.INSTAGRAM) {
      const appId = this.configService.get<string>('META_APP_ID');
      const appSecret = this.configService.get<string>('META_APP_SECRET');
      const redirectUri =
        this.configService.get<string>('META_REDIRECT_URI') || '';

      if (!appId || !appSecret) {
        throw new ServiceUnavailableException(
          'META_APP_ID and META_APP_SECRET are required in .env',
        );
      }

      const tokenUrl = new URL(
        'https://graph.facebook.com/v21.0/oauth/access_token',
      );
      tokenUrl.searchParams.set('client_id', appId);
      tokenUrl.searchParams.set('client_secret', appSecret);
      tokenUrl.searchParams.set('redirect_uri', redirectUri);
      tokenUrl.searchParams.set('code', code);

      const res = await fetch(tokenUrl.toString());
      const json = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
        error?: { message?: string };
      };
      if (!res.ok || !json.access_token) {
        throw new ServiceUnavailableException(
          json.error?.message || 'Instagram OAuth token exchange failed',
        );
      }

      return {
        externalAccountId: externalAccountId || `ig-${Date.now()}`,
        accountName: `Instagram Business (${externalAccountId || 'New'})`,
        accessToken: json.access_token,
        refreshToken: null,
        expiresInSeconds: json.expires_in ?? 5184000,
      };
    }

    throw new ServiceUnavailableException(
      `Live code exchange for ${channelType} requires partner credentials or direct token callback`,
    );
  }

  async refreshToken(
    channelType: ChannelType,
    refreshToken: string,
    externalAccountId: string,
  ): Promise<OAuthTokenBundle> {
    if (channelType === ChannelType.SHOPEE && this.isShopeeMockMode()) {
      return {
        externalAccountId,
        accountName: `Shopee Mock (${externalAccountId})`,
        accessToken: `mock-access-refreshed-${Date.now()}`,
        refreshToken,
        expiresInSeconds: 14400,
        metadata: { mode: 'mock' },
      };
    }

    if (channelType === ChannelType.YOUTUBE) {
      const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
      const clientSecret =
        this.configService.get<string>('GOOGLE_CLIENT_SECRET');
      if (!clientId || !clientSecret) {
        throw new ServiceUnavailableException(
          'Google OAuth credentials are not configured',
        );
      }
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          refresh_token: refreshToken,
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'refresh_token',
        }),
      });
      const json = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
        error_description?: string;
      };
      if (!res.ok || !json.access_token) {
        throw new ServiceUnavailableException(
          json.error_description || 'YouTube token refresh failed',
        );
      }
      return {
        externalAccountId,
        accountName: `YouTube Channel (${externalAccountId})`,
        accessToken: json.access_token,
        refreshToken,
        expiresInSeconds: json.expires_in ?? 3600,
      };
    }

    throw new ServiceUnavailableException(
      `Live refresh for ${channelType} requires partner credentials`,
    );
  }
}
