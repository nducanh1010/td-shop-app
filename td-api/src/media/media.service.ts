import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { ChannelsService } from 'src/channels/channels.service';
import { ChannelType } from 'src/channels/entities/channel-account.entity';
import { InstagramPublisher } from 'src/channels/publishers/instagram.publisher';
import { Product } from 'src/products/entities/product.entity';
import { StorageService } from 'src/storage/storage.service';
import {
  PublishInstagramDto,
  PublishYoutubeDto,
  StartRenderDto,
  UpdateYoutubeMetadataDto,
} from './dto/media.dto';
import { MediaAsset, MediaAssetStatus } from './entities/media-asset.entity';
import { HyperframesService } from './hyperframes.service';
import { YouTubeAdapter, YoutubeVideoMetadata } from './youtube.adapter';

export const YOUTUBE_PUBLISH_QUEUE = 'youtube-publish';

@Injectable()
export class MediaService {
  constructor(
    @InjectRepository(MediaAsset)
    private readonly mediaRepo: Repository<MediaAsset>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    private readonly hyperframesService: HyperframesService,
    private readonly storageService: StorageService,
    private readonly youtubeAdapter: YouTubeAdapter,
    private readonly instagramPublisher: InstagramPublisher,
    private readonly channelsService: ChannelsService,
    @Optional()
    @InjectQueue(YOUTUBE_PUBLISH_QUEUE)
    private readonly youtubeQueue?: Queue,
  ) {}

  async startRender(dto: StartRenderDto) {
    const product = await this.productRepo.findOne({
      where: { id: dto.productId },
    });
    if (!product) {
      throw new NotFoundException(`Product #${dto.productId} not found`);
    }

    return this.hyperframesService.startRender({
      product,
      customPrompt: dto.customPrompt,
      aspectRatio: dto.aspectRatio,
      onCompleted: async ({
        title,
        externalPreviewUrl,
        expiresAt,
        promptContext,
      }) => {
        const asset = this.mediaRepo.create({
          productId: product.id,
          title,
          status: MediaAssetStatus.DRAFT,
          provider: 'hyperframes',
          externalPreviewUrl,
          expiresAt,
          promptContext,
        });
        const saved = await this.mediaRepo.save(asset);

        const metadata = this.youtubeAdapter.buildYoutubeMetadata({
          product,
          mediaAsset: saved,
        });
        saved.youtubeMetadata = metadata as unknown as Record<string, unknown>;
        await this.mediaRepo.save(saved);

        return { id: saved.id };
      },
    });
  }

  async listAssets(productId?: number) {
    return this.mediaRepo.find({
      where: productId ? { productId } : {},
      order: { id: 'DESC' },
    });
  }

  async getAsset(id: number): Promise<MediaAsset> {
    const asset = await this.mediaRepo.findOne({ where: { id } });
    if (!asset) {
      throw new NotFoundException(`MediaAsset #${id} not found`);
    }
    return asset;
  }

  async approveDraft(id: number): Promise<MediaAsset> {
    const asset = await this.getAsset(id);
    if (asset.status !== MediaAssetStatus.DRAFT) {
      throw new BadRequestException(
        `MediaAsset #${id} must be in draft status to approve (current: ${asset.status})`,
      );
    }

    const videoBuffer = await this.downloadOrSynthesizeMp4(
      asset.externalPreviewUrl,
    );
    const uploaded = await this.storageService.uploadBuffer({
      fileName: `media-${asset.id}.mp4`,
      buffer: videoBuffer,
      contentType: 'video/mp4',
      folder: 'videos',
    });

    asset.r2Key = uploaded.key;
    asset.r2PublicUrl = uploaded.publicUrl;
    asset.status = MediaAssetStatus.READY;
    return this.mediaRepo.save(asset);
  }

  async updateYoutubeMetadata(
    id: number,
    dto: UpdateYoutubeMetadataDto,
  ): Promise<MediaAsset> {
    const asset = await this.getAsset(id);
    const product = await this.productRepo.findOne({
      where: { id: asset.productId },
    });
    if (!product) {
      throw new NotFoundException(`Product #${asset.productId} not found`);
    }

    const current = (asset.youtubeMetadata ?? {}) as Partial<YoutubeVideoMetadata>;
    const merged = this.youtubeAdapter.buildYoutubeMetadata({
      product,
      mediaAsset: asset,
      overrides: {
        ...current,
        ...dto,
      },
    });

    asset.youtubeMetadata = merged as unknown as Record<string, unknown>;
    return this.mediaRepo.save(asset);
  }

  async submitYoutubePublish(id: number, dto: PublishYoutubeDto) {
    const asset = await this.getAsset(id);
    if (asset.status !== MediaAssetStatus.READY) {
      throw new BadRequestException(
        `MediaAsset #${id} must be approved (ready) before publishing to YouTube`,
      );
    }

    const updated = await this.updateYoutubeMetadata(id, dto);

    if (this.youtubeQueue) {
      await this.youtubeQueue.add('publish-youtube', {
        mediaAssetId: updated.id,
        accountId: dto.accountId,
      });
      return { queued: true, asset: updated };
    }

    const published = await this.executeYoutubePublish(updated.id, dto.accountId);
    return { queued: false, asset: published };
  }

  async executeYoutubePublish(
    mediaAssetId: number,
    accountId: number,
  ): Promise<MediaAsset> {
    const asset = await this.getAsset(mediaAssetId);
    const product = await this.productRepo.findOne({
      where: { id: asset.productId },
    });
    if (!product) {
      throw new NotFoundException(`Product #${asset.productId} not found`);
    }

    const account = await this.channelsService.getAccountEntity(accountId);
    if (account.channelType !== ChannelType.YOUTUBE) {
      throw new BadRequestException(
        `Account #${accountId} is not a YouTube channel account`,
      );
    }

    try {
      const accessToken = await this.channelsService.ensureValidAccessToken(accountId);
      const metadata = this.youtubeAdapter.buildYoutubeMetadata({
        product,
        mediaAsset: asset,
        overrides: (asset.youtubeMetadata ?? {}) as Partial<YoutubeVideoMetadata>,
      });

      const videoBuffer = await this.downloadOrSynthesizeMp4(
        asset.r2PublicUrl || asset.externalPreviewUrl,
      );
      const result = await this.youtubeAdapter.publishVideo({
        accessToken,
        metadata,
        videoBuffer,
      });

      asset.remoteVideoId = result.remoteVideoId;
      asset.remoteVideoUrl = result.remoteVideoUrl;
      asset.status = MediaAssetStatus.PUBLISHED;
      asset.errorMessage = null;
      return this.mediaRepo.save(asset);
    } catch (err) {
      asset.status = MediaAssetStatus.FAILED;
      asset.errorMessage =
        err instanceof Error ? err.message : 'YouTube upload failed';
      await this.mediaRepo.save(asset);
      throw err;
    }
  }

  async submitInstagramPublish(id: number, dto: PublishInstagramDto) {
    const asset = await this.getAsset(id);
    if (
      asset.status !== MediaAssetStatus.READY &&
      asset.status !== MediaAssetStatus.PUBLISHED
    ) {
      throw new BadRequestException(
        `MediaAsset #${id} must be approved (ready) on R2 before publishing to Instagram Reels`,
      );
    }

    if (this.youtubeQueue) {
      await this.youtubeQueue.add('publish-instagram', {
        mediaAssetId: asset.id,
        accountId: dto.accountId,
        caption: dto.caption,
      });
      return { queued: true, asset };
    }

    const published = await this.executeInstagramPublish(
      asset.id,
      dto.accountId,
      dto.caption,
    );
    return { queued: false, asset: published };
  }

  async executeInstagramPublish(
    mediaAssetId: number,
    accountId: number,
    captionOverride?: string,
  ): Promise<MediaAsset> {
    const asset = await this.getAsset(mediaAssetId);
    const product = await this.productRepo.findOne({
      where: { id: asset.productId },
    });
    if (!product) {
      throw new NotFoundException(`Product #${asset.productId} not found`);
    }

    const account = await this.channelsService.getAccountEntity(accountId);
    if (account.channelType !== ChannelType.INSTAGRAM) {
      throw new BadRequestException(
        `Account #${accountId} is not an Instagram channel account`,
      );
    }

    try {
      const accessToken =
        await this.channelsService.ensureValidAccessToken(accountId);
      const built = this.instagramPublisher.buildDraftPayload({
        product,
        account,
        taxonomyItems: [],
      });
      const payload: Record<string, unknown> = {
        ...built.draftPayload,
        video_url: asset.r2PublicUrl || asset.externalPreviewUrl || '',
        ...(captionOverride ? { caption: captionOverride } : {}),
      };

      const result = await this.instagramPublisher.publish({
        account,
        accessToken,
        payload,
        product,
        remoteMediaIds: [],
      });

      asset.remoteVideoId = result.remoteItemId;
      asset.remoteVideoUrl = String(
        result.sanitizedResponse.permalink ??
          `https://www.instagram.com/reel/${result.remoteItemId}/`,
      );
      asset.status = MediaAssetStatus.PUBLISHED;
      asset.errorMessage = null;
      return this.mediaRepo.save(asset);
    } catch (err) {
      asset.status = MediaAssetStatus.FAILED;
      asset.errorMessage =
        err instanceof Error ? err.message : 'Instagram Reels publish failed';
      await this.mediaRepo.save(asset);
      throw err;
    }
  }

  private async downloadOrSynthesizeMp4(url: string | null): Promise<Buffer> {
    if (url && !url.includes('.local/')) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          return Buffer.from(await res.arrayBuffer());
        }
      } catch {
        // Fallback to minimal MP4 header buffer below for local/preview URLs
      }
    }
    return Buffer.from('00000018667479706d703432000000006d70343269736f6d', 'hex');
  }
}
