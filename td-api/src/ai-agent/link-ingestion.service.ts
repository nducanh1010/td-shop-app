import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CHANNEL_SYNC_PORT,
  ChannelSyncPort,
} from 'src/channels/channel-sync.port';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from 'src/channels/entities/channel-account.entity';
import { TokenCryptoService } from 'src/channels/token-crypto.service';

export interface LinkIngestionResult {
  url: string;
  source: 'own_channel_sdk' | 'public_web' | 'competitor_blocked' | 'fetch_failed';
  title?: string;
  description?: string;
  images?: string[];
  rawItem?: Record<string, unknown>;
  message?: string;
}

@Injectable()
export class LinkIngestionService {
  constructor(
    @InjectRepository(ChannelAccount)
    private readonly accountRepo: Repository<ChannelAccount>,
    private readonly tokenCrypto: TokenCryptoService,
    @Inject(CHANNEL_SYNC_PORT)
    private readonly syncPort: ChannelSyncPort,
  ) {}

  private parseChannelUrl(url: string): {
    channelType: ChannelType;
    shopId?: string;
    itemId: string;
  } | null {
    // Shopee pattern: ...-i.<shopId>.<itemId>
    const shopeeMatch = url.match(/shopee\.[a-z.]+\/.*-i\.(\d+)\.(\d+)/i);
    if (shopeeMatch) {
      return {
        channelType: ChannelType.SHOPEE,
        shopId: shopeeMatch[1],
        itemId: shopeeMatch[2],
      };
    }

    // TikTok Shop pattern: .../product/<productId>
    const tiktokMatch = url.match(
      /(?:shop\.tiktok\.com|tiktok\.com\/view\/product)\/.*?(\d{10,})/i,
    );
    if (tiktokMatch) {
      return {
        channelType: ChannelType.TIKTOK,
        itemId: tiktokMatch[1],
      };
    }

    if (/shopee\.|tiktok\.com/i.test(url)) {
      return {
        channelType: /shopee\./i.test(url)
          ? ChannelType.SHOPEE
          : ChannelType.TIKTOK,
        itemId: '',
      };
    }

    return null;
  }

  async ingestUrl(url: string): Promise<LinkIngestionResult> {
    const channelRef = this.parseChannelUrl(url);

    if (channelRef) {
      if (channelRef.shopId) {
        const ownAccount = await this.accountRepo.findOne({
          where: {
            channelType: channelRef.channelType,
            externalAccountId: channelRef.shopId,
            status: ChannelAccountStatus.CONNECTED,
          },
        });

        if (ownAccount) {
          const accessToken = this.tokenCrypto.decrypt(
            ownAccount.encryptedAccessToken,
          );
          const listings = await this.syncPort.fetchLegacyListings(
            ownAccount,
            accessToken,
          );
          const matched = listings.find(
            (l) => l.remoteItemId === channelRef.itemId,
          );
          return {
            url,
            source: 'own_channel_sdk',
            title: matched?.name || `Own ${channelRef.channelType} item #${channelRef.itemId}`,
            description: matched?.description || undefined,
            images: matched?.images || [],
            rawItem: matched
              ? (matched as unknown as Record<string, unknown>)
              : { shopId: channelRef.shopId, itemId: channelRef.itemId },
          };
        }
      }

      return {
        url,
        source: 'competitor_blocked',
        message:
          'Link thuộc shop khác trên Shopee/TikTok bị chặn anti-bot và không đọc được qua Seller SDK. Vui lòng copy mô tả hoặc chụp ảnh sản phẩm dán vào khung chat.',
      };
    }

    // Public web / brand URL: light HTTP fetch + OpenGraph/title extraction
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'TDShopBot/1.0 (+https://tdshop.local)',
        },
      }).finally(() => clearTimeout(timeout));

      if (!res.ok) {
        return {
          url,
          source: 'fetch_failed',
          message: `Không đọc được trang web (HTTP ${res.status}). Hãy dán mô tả hoặc ảnh trực tiếp.`,
        };
      }

      const html = await res.text();
      const titleMatch =
        html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const descMatch =
        html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
      const imgMatch = html.match(
        /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      );

      return {
        url,
        source: 'public_web',
        title: titleMatch?.[1]?.trim(),
        description: descMatch?.[1]?.trim(),
        images: imgMatch?.[1] ? [imgMatch[1].trim()] : [],
      };
    } catch {
      return {
        url,
        source: 'fetch_failed',
        message:
          'Không thể tải URL công khai. Vui lòng dán mô tả hoặc upload ảnh sản phẩm.',
      };
    }
  }
}
