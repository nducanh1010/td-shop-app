import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Product } from 'src/products/entities/product.entity';
import { ChannelAccount, ChannelType } from '../entities/channel-account.entity';
import { ChannelTaxonomyCache } from '../entities/channel-taxonomy-cache.entity';
import {
  BuiltDraftPayload,
  ChannelPublisherPort,
  MediaUploadResult,
  PayloadValidationResult,
  PublishExecutionResult,
} from './channel-publisher.port';

@Injectable()
export class InstagramPublisher implements ChannelPublisherPort {
  readonly channelType = ChannelType.INSTAGRAM;

  constructor(private readonly configService: ConfigService) {}

  buildDraftPayload(params: {
    product: Product;
    account: ChannelAccount;
    taxonomyItems: ChannelTaxonomyCache[];
  }): BuiltDraftPayload {
    const ctx = (params.product.productContext ?? {}) as Record<string, unknown>;
    const valueProp = String(
      ctx.valueProposition ?? params.product.description ?? params.product.name,
    );
    const cta = String(ctx.callToAction ?? 'Link mua hàng ở bio!');
    const caption = `${params.product.name}\n\n${valueProp}\n\n${cta}\n#Reels #GiaDung #TDShop`;

    return {
      remoteCategoryId: null,
      channelAttributes: [],
      channelLogistics: [],
      draftPayload: {
        ig_user_id: params.account.externalAccountId,
        media_type: 'REELS',
        video_url: '',
        caption: caption.slice(0, 2200),
        share_to_feed: true,
        cover_url: params.product.images?.[0] ?? null,
      },
    };
  }

  validatePayload(payload: Record<string, unknown>): PayloadValidationResult {
    const errors: string[] = [];
    if (payload.media_type !== 'REELS') {
      errors.push('media_type must be REELS');
    }
    if (!payload.video_url || typeof payload.video_url !== 'string') {
      errors.push('video_url (R2 public MP4 URL) is required');
    }
    if (!payload.caption || typeof payload.caption !== 'string') {
      errors.push('caption is required');
    } else if (payload.caption.length > 2200) {
      errors.push('caption must not exceed 2200 characters');
    }
    return { valid: errors.length === 0, errors };
  }

  async uploadMedia(params: {
    account: ChannelAccount;
    accessToken: string;
    imageUrls: string[];
    existingMediaMap: Record<string, string>;
  }): Promise<MediaUploadResult> {
    const remoteMediaMap = { ...params.existingMediaMap };
    const remoteMediaIds: string[] = [];
    for (const url of params.imageUrls) {
      if (!remoteMediaMap[url]) {
        remoteMediaMap[url] = url;
      }
      remoteMediaIds.push(remoteMediaMap[url]);
    }
    return { remoteMediaMap, remoteMediaIds };
  }

  async publish(params: {
    account: ChannelAccount;
    accessToken: string;
    payload: Record<string, unknown>;
    product: Product;
    remoteMediaIds: string[];
  }): Promise<PublishExecutionResult> {
    const validation = this.validatePayload(params.payload);
    if (!validation.valid) {
      throw new BadRequestException(validation.errors.join('; '));
    }

    const mode =
      this.configService.get<string>('META_MODE') ||
      (this.configService.get<string>('NODE_ENV') === 'test' ? 'mock' : 'live');

    const igUserId = String(
      params.payload.ig_user_id || params.account.externalAccountId,
    );

    if (mode === 'mock') {
      const remoteItemId = `ig-reel-${Date.now().toString(36)}`;
      return {
        remoteItemId,
        sanitizedRequest: {
          ig_user_id: igUserId,
          media_type: 'REELS',
          video_url: params.payload.video_url,
          share_to_feed: Boolean(params.payload.share_to_feed ?? true),
        },
        sanitizedResponse: {
          mode: 'mock',
          container_id: `cnt-${remoteItemId}`,
          media_id: remoteItemId,
          permalink: `https://www.instagram.com/reel/${remoteItemId}/`,
        },
      };
    }

    const graphBase =
      this.configService.get<string>('META_GRAPH_BASE_URL') ||
      'https://graph.facebook.com/v21.0';

    // Step 1: Create Reels media container
    const createRes = await fetch(`${graphBase}/${igUserId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'REELS',
        video_url: params.payload.video_url,
        caption: params.payload.caption,
        share_to_feed: params.payload.share_to_feed ?? true,
        access_token: params.accessToken,
      }),
    });

    const createJson = (await createRes.json()) as {
      id?: string;
      error?: { message?: string };
    };
    if (!createRes.ok || !createJson.id) {
      throw new BadRequestException(
        createJson.error?.message || 'Meta Graph Reels container creation failed',
      );
    }

    const containerId = createJson.id;

    // Step 2: Poll container status until FINISHED
    let statusCode = 'IN_PROGRESS';
    for (let attempt = 0; attempt < 10; attempt++) {
      const statusRes = await fetch(
        `${graphBase}/${containerId}?fields=status_code,status&access_token=${encodeURIComponent(params.accessToken)}`,
      );
      const statusJson = (await statusRes.json()) as {
        status_code?: string;
        status?: string;
      };
      statusCode = statusJson.status_code || 'ERROR';
      if (statusCode === 'FINISHED') {
        break;
      }
      if (statusCode === 'ERROR' || statusCode === 'EXPIRED') {
        throw new BadRequestException(
          `Instagram Reels container failed with status: ${statusCode}`,
        );
      }
      await new Promise((r) => setTimeout(r, 15));
    }

    if (statusCode !== 'FINISHED') {
      throw new BadRequestException(
        `Instagram Reels container timed out (last status: ${statusCode})`,
      );
    }

    // Step 3: Publish container
    const publishRes = await fetch(`${graphBase}/${igUserId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: containerId,
        access_token: params.accessToken,
      }),
    });
    const publishJson = (await publishRes.json()) as {
      id?: string;
      error?: { message?: string };
    };
    if (!publishRes.ok || !publishJson.id) {
      throw new BadRequestException(
        publishJson.error?.message || 'Instagram Reels media_publish failed',
      );
    }

    return {
      remoteItemId: publishJson.id,
      sanitizedRequest: {
        ig_user_id: igUserId,
        media_type: 'REELS',
        video_url: params.payload.video_url,
      },
      sanitizedResponse: {
        container_id: containerId,
        media_id: publishJson.id,
        permalink: `https://www.instagram.com/reel/${publishJson.id}/`,
      },
    };
  }
}
