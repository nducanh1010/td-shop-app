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
import { ChannelTaxonomyCache } from './entities/channel-taxonomy-cache.entity';
import { OAUTH_PROVIDER_PORT } from './oauth-provider.port';
import { TokenCryptoService } from './token-crypto.service';

const isRedisEnabled = process.env.REDIS_ENABLED === 'true';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChannelAccount,
      ChannelTaxonomyCache,
      ChannelListing,
      Product,
      ProductVariant,
    ]),
    ...(isRedisEnabled
      ? [BullModule.registerQueue({ name: CHANNEL_SYNC_QUEUE })]
      : []),
  ],
  controllers: [ChannelsController],
  providers: [
    ChannelsService,
    ChannelSyncService,
    ...(isRedisEnabled ? [ChannelSyncProcessor] : []),
    TokenCryptoService,
    {
      provide: OAUTH_PROVIDER_PORT,
      useClass: DefaultOAuthProvider,
    },
    {
      provide: CHANNEL_SYNC_PORT,
      useClass: DefaultChannelSyncAdapter,
    },
  ],
  exports: [ChannelsService, ChannelSyncService, TokenCryptoService],
})
export class ChannelsModule {}
