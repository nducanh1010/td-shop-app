import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductVariant } from 'src/products/entities/product-variant.entity';
import { Product } from 'src/products/entities/product.entity';
import { CHANNEL_SYNC_PORT } from './channel-sync.port';
import { ChannelSyncProcessor } from './channel-sync.processor';
import { CHANNEL_SYNC_QUEUE, ChannelSyncService } from './channel-sync.service';
import { ChannelsController } from './channels.controller';
import { ChannelsService } from './channels.service';
import { DefaultChannelSyncAdapter } from './default-channel-sync.adapter';
import { DefaultOAuthProvider } from './default-oauth.provider';
import { ChannelAccount } from './entities/channel-account.entity';
import { ChannelListing } from './entities/channel-listing.entity';
import { ChannelOrderSnapshot } from './entities/channel-order-snapshot.entity';
import { ChannelTaxonomyCache } from './entities/channel-taxonomy-cache.entity';
import { PublishJob } from './entities/publish-job.entity';
import { AnalyticsController } from './analytics/analytics.controller';
import { AnalyticsProcessor } from './analytics/analytics.processor';
import {
  ANALYTICS_SYNC_QUEUE,
  AnalyticsService,
} from './analytics/analytics.service';
import { OAUTH_PROVIDER_PORT } from './oauth-provider.port';
import { PublishController } from './publish/publish.controller';
import { PublishProcessor } from './publish/publish.processor';
import { PUBLISH_QUEUE, PublishService } from './publish/publish.service';
import { CHANNEL_PUBLISHERS } from './publishers/channel-publisher.port';
import { InstagramPublisher } from './publishers/instagram.publisher';
import { ShopeePublisher } from './publishers/shopee.publisher';
import { TikTokPublisher } from './publishers/tiktok.publisher';
import { TokenCryptoService } from './token-crypto.service';

const isRedisEnabled = process.env.REDIS_ENABLED === 'true';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChannelAccount,
      ChannelOrderSnapshot,
      ChannelTaxonomyCache,
      ChannelListing,
      PublishJob,
      Product,
      ProductVariant,
    ]),
    ...(isRedisEnabled
      ? [
          BullModule.registerQueue(
            { name: CHANNEL_SYNC_QUEUE },
            { name: PUBLISH_QUEUE },
            { name: ANALYTICS_SYNC_QUEUE },
          ),
        ]
      : []),
  ],
  controllers: [ChannelsController, PublishController, AnalyticsController],
  providers: [
    ChannelsService,
    ChannelSyncService,
    PublishService,
    AnalyticsService,
    ShopeePublisher,
    TikTokPublisher,
    InstagramPublisher,
    ...(isRedisEnabled
      ? [ChannelSyncProcessor, PublishProcessor, AnalyticsProcessor]
      : []),
    TokenCryptoService,
    {
      provide: OAUTH_PROVIDER_PORT,
      useClass: DefaultOAuthProvider,
    },
    {
      provide: CHANNEL_SYNC_PORT,
      useClass: DefaultChannelSyncAdapter,
    },
    {
      provide: CHANNEL_PUBLISHERS,
      useFactory: (
        shopee: ShopeePublisher,
        tiktok: TikTokPublisher,
        instagram: InstagramPublisher,
      ) => [shopee, tiktok, instagram],
      inject: [ShopeePublisher, TikTokPublisher, InstagramPublisher],
    },
  ],
  exports: [
    ChannelsService,
    ChannelSyncService,
    PublishService,
    TokenCryptoService,
    InstagramPublisher,
  ],
})
export class ChannelsModule {}
