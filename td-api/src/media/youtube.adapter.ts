import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google } from 'googleapis';
import { Readable } from 'node:stream';
import { Product } from 'src/products/entities/product.entity';
import { MediaAsset } from './entities/media-asset.entity';

export interface YoutubeVideoMetadata {
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
  isShorts: boolean;
}

export interface YoutubePublishResult {
  remoteVideoId: string;
  remoteVideoUrl: string;
  snippet: Record<string, unknown>;
  status: Record<string, unknown>;
}

@Injectable()
export class YouTubeAdapter {
  constructor(private readonly configService: ConfigService) {}

  buildYoutubeMetadata(params: {
    product: Product;
    mediaAsset: MediaAsset;
    overrides?: Partial<YoutubeVideoMetadata>;
  }): YoutubeVideoMetadata {
    const ctx = (params.product.productContext ?? {}) as Record<string, unknown>;
    const valueProp = String(
      ctx.valueProposition ?? params.product.description ?? params.product.name,
    );
    const cta = String(ctx.callToAction ?? 'Xem chi tiết tại giỏ hàng!');

    const rawTitle =
      params.overrides?.title ||
      `${params.product.name} #Shorts`;
    const title = rawTitle.slice(0, 100);

    const description =
      params.overrides?.description ||
      [
        valueProp,
        '',
        `Thương hiệu: ${params.product.brandName || 'TD Shop'}`,
        cta,
        '#Shorts #GiaDung #TDShop',
      ].join('\n');

    const baseTags = [
      params.product.brandName || 'TD Shop',
      ...params.product.name
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length > 2)
        .slice(0, 5),
      'Shorts',
      'GiaDung',
    ];

    return {
      title,
      description,
      tags: params.overrides?.tags?.length ? params.overrides.tags : baseTags,
      categoryId: params.overrides?.categoryId || '26',
      privacyStatus: params.overrides?.privacyStatus || 'private',
      isShorts: true,
    };
  }

  async publishVideo(params: {
    accessToken: string;
    metadata: YoutubeVideoMetadata;
    videoBuffer: Buffer;
  }): Promise<YoutubePublishResult> {
    const mode =
      this.configService.get<string>('YOUTUBE_MODE') ||
      (this.configService.get<string>('NODE_ENV') === 'test' ? 'mock' : 'live');

    const requestBody = {
      snippet: {
        title: params.metadata.title,
        description: params.metadata.description,
        tags: params.metadata.tags,
        categoryId: params.metadata.categoryId,
      },
      status: {
        privacyStatus: params.metadata.privacyStatus,
        selfDeclaredMadeForKids: false,
      },
    };

    if (mode === 'mock') {
      const remoteVideoId = `yt-short-${Date.now().toString(36)}`;
      return {
        remoteVideoId,
        remoteVideoUrl: `https://youtube.com/shorts/${remoteVideoId}`,
        snippet: requestBody.snippet,
        status: requestBody.status,
      };
    }

    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: params.accessToken });
    const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

    const response = await youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody,
      media: {
        mimeType: 'video/mp4',
        body: Readable.from(params.videoBuffer),
      },
    });

    const remoteVideoId = response.data.id || `yt-${Date.now()}`;
    return {
      remoteVideoId,
      remoteVideoUrl: `https://youtube.com/shorts/${remoteVideoId}`,
      snippet: requestBody.snippet,
      status: requestBody.status,
    };
  }
}
