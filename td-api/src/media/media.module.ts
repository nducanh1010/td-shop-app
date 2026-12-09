import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChannelsModule } from 'src/channels/channels.module';
import { Product } from 'src/products/entities/product.entity';
import { StorageModule } from 'src/storage/storage.module';
import { MediaAsset } from './entities/media-asset.entity';
import { HyperframesService } from './hyperframes.service';
import { MediaController } from './media.controller';
import { MediaProcessor } from './media.processor';
import { MediaService, YOUTUBE_PUBLISH_QUEUE } from './media.service';
import { YouTubeAdapter } from './youtube.adapter';

@Module({
  imports: [
    TypeOrmModule.forFeature([MediaAsset, Product]),
    StorageModule,
    ChannelsModule,
    ...(process.env.REDIS_ENABLED === 'true'
      ? [BullModule.registerQueue({ name: YOUTUBE_PUBLISH_QUEUE })]
      : []),
  ],
  controllers: [MediaController],
  providers: [
    MediaService,
    HyperframesService,
    YouTubeAdapter,
    ...(process.env.REDIS_ENABLED === 'true' ? [MediaProcessor] : []),
  ],
  exports: [MediaService],
})
export class MediaModule {}
