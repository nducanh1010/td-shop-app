import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { Product } from 'src/products/entities/product.entity';
import { ChannelAccount, ChannelType } from '../entities/channel-account.entity';
import {
  ChannelListing,
  ChannelListingStatus,
} from '../entities/channel-listing.entity';
import { ChannelTaxonomyCache } from '../entities/channel-taxonomy-cache.entity';
import { PublishJob, PublishJobStatus } from '../entities/publish-job.entity';
import {
  CHANNEL_PUBLISHERS,
  ChannelPublisherPort,
} from '../publishers/channel-publisher.port';
import { TokenCryptoService } from '../token-crypto.service';

export const PUBLISH_QUEUE = 'channel-publish';

@Injectable()
export class PublishService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(ChannelAccount)
    private readonly accountRepo: Repository<ChannelAccount>,
    @InjectRepository(ChannelTaxonomyCache)
    private readonly taxonomyRepo: Repository<ChannelTaxonomyCache>,
    @InjectRepository(ChannelListing)
    private readonly listingRepo: Repository<ChannelListing>,
    @InjectRepository(PublishJob)
    private readonly jobRepo: Repository<PublishJob>,
    private readonly tokenCrypto: TokenCryptoService,
    @Inject(CHANNEL_PUBLISHERS)
    private readonly publishers: ChannelPublisherPort[],
    @Optional()
    @InjectQueue(PUBLISH_QUEUE)
    private readonly publishQueue?: Queue,
  ) {}

  private getPublisher(channelType: ChannelType): ChannelPublisherPort {
    const found = this.publishers.find((p) => p.channelType === channelType);
    if (!found) {
      throw new BadRequestException(
        `No publisher adapter registered for ${channelType}`,
      );
    }
    return found;
  }

  async prepareDraft(productId: number, channelAccountId: number) {
    const product = await this.productRepo.findOne({
      where: { id: productId },
      relations: ['variants'],
    });
    if (!product) {
      throw new NotFoundException(`Product #${productId} not found`);
    }

    const account = await this.accountRepo.findOne({
      where: { id: channelAccountId },
    });
    if (!account) {
      throw new NotFoundException(
        `Channel account #${channelAccountId} not found`,
      );
    }

    const taxonomyItems = await this.taxonomyRepo.find({
      where: { channelAccountId: account.id },
    });

    const publisher = this.getPublisher(account.channelType);
    const built = publisher.buildDraftPayload({
      product,
      account,
      taxonomyItems,
    });
    const validation = publisher.validatePayload(built.draftPayload);

    let listing = await this.listingRepo.findOne({
      where: { productId: product.id, channelAccountId: account.id },
    });
    if (!listing) {
      listing = this.listingRepo.create({
        productId: product.id,
        channelAccountId: account.id,
        channelType: account.channelType,
        remoteCategoryId: built.remoteCategoryId,
        syncStatus: ChannelListingStatus.DRAFT,
        syncStockEnabled: true,
        channelAttributes: built.channelAttributes,
        channelLogistics: built.channelLogistics,
        remoteMediaMap: {},
        draftPayload: built.draftPayload,
      });
    } else {
      listing.remoteCategoryId = built.remoteCategoryId;
      listing.channelAttributes = built.channelAttributes;
      listing.channelLogistics = built.channelLogistics;
      listing.draftPayload = built.draftPayload;
    }
    const savedListing = await this.listingRepo.save(listing);

    const job = this.jobRepo.create({
      channelListingId: savedListing.id,
      productId: product.id,
      channelAccountId: account.id,
      channelType: account.channelType,
      status: validation.valid
        ? PublishJobStatus.PENDING_APPROVAL
        : PublishJobStatus.DRAFT,
      errorMessage: validation.valid ? null : validation.errors.join('; '),
    });
    const savedJob = await this.jobRepo.save(job);

    return {
      listing: savedListing,
      job: savedJob,
      validation,
    };
  }

  async updateDraftPayload(
    listingId: number,
    draftPayload: Record<string, unknown>,
  ) {
    const listing = await this.listingRepo.findOne({
      where: { id: listingId },
    });
    if (!listing) {
      throw new NotFoundException(`Channel listing #${listingId} not found`);
    }

    const publisher = this.getPublisher(listing.channelType);
    const validation = publisher.validatePayload(draftPayload);

    listing.draftPayload = draftPayload;
    const savedListing = await this.listingRepo.save(listing);

    const job = this.jobRepo.create({
      channelListingId: savedListing.id,
      productId: savedListing.productId,
      channelAccountId: savedListing.channelAccountId,
      channelType: savedListing.channelType,
      status: validation.valid
        ? PublishJobStatus.PENDING_APPROVAL
        : PublishJobStatus.DRAFT,
      errorMessage: validation.valid ? null : validation.errors.join('; '),
    });
    const savedJob = await this.jobRepo.save(job);

    return { listing: savedListing, job: savedJob, validation };
  }

  async submitListing(listingId: number) {
    const listing = await this.listingRepo.findOne({
      where: { id: listingId },
    });
    if (!listing || !listing.draftPayload) {
      throw new NotFoundException(
        `Channel listing #${listingId} or draftPayload not found`,
      );
    }

    const publisher = this.getPublisher(listing.channelType);
    const validation = publisher.validatePayload(listing.draftPayload);
    if (!validation.valid) {
      throw new BadRequestException(validation.errors.join('; '));
    }

    const job = await this.jobRepo.save(
      this.jobRepo.create({
        channelListingId: listing.id,
        productId: listing.productId,
        channelAccountId: listing.channelAccountId,
        channelType: listing.channelType,
        status: PublishJobStatus.QUEUED,
      }),
    );

    if (!this.publishQueue) {
      const processed = await this.executePublishJob(job.id);
      return { queued: false, mode: 'in-process', job: processed };
    }

    await this.publishQueue.add(
      'publish-listing',
      { jobId: job.id },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    );
    return { queued: true, job };
  }

  async executePublishJob(jobId: number): Promise<PublishJob> {
    const job = await this.jobRepo.findOne({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException(`PublishJob #${jobId} not found`);
    }

    job.status = PublishJobStatus.PUBLISHING;
    job.attempts += 1;
    job.errorMessage = null;
    await this.jobRepo.save(job);

    try {
      const listing = await this.listingRepo.findOne({
        where: { id: job.channelListingId },
      });
      const product = await this.productRepo.findOne({
        where: { id: job.productId },
        relations: ['variants'],
      });
      const account = await this.accountRepo.findOne({
        where: { id: job.channelAccountId },
      });

      if (!listing || !listing.draftPayload || !product || !account) {
        throw new NotFoundException('Missing listing, product, or account');
      }

      const publisher = this.getPublisher(listing.channelType);
      const accessToken = this.tokenCrypto.decrypt(account.encryptedAccessToken);

      const mediaResult = await publisher.uploadMedia({
        account,
        accessToken,
        imageUrls: product.images ?? [],
        existingMediaMap: listing.remoteMediaMap ?? {},
      });

      listing.remoteMediaMap = mediaResult.remoteMediaMap;

      const execResult = await publisher.publish({
        account,
        accessToken,
        payload: listing.draftPayload,
        product,
        remoteMediaIds: mediaResult.remoteMediaIds,
      });

      listing.remoteItemId = execResult.remoteItemId;
      listing.syncStatus = ChannelListingStatus.PUBLISHED;
      await this.listingRepo.save(listing);

      job.status = PublishJobStatus.PUBLISHED;
      job.sanitizedRequest = execResult.sanitizedRequest;
      job.sanitizedResponse = execResult.sanitizedResponse;
      return await this.jobRepo.save(job);
    } catch (err) {
      job.status = PublishJobStatus.FAILED;
      job.errorMessage = err instanceof Error ? err.message : String(err);
      return await this.jobRepo.save(job);
    }
  }

  async retryJob(jobId: number) {
    const job = await this.jobRepo.findOne({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException(`PublishJob #${jobId} not found`);
    }
    if (job.status !== PublishJobStatus.FAILED) {
      throw new BadRequestException('Only failed jobs can be retried');
    }

    job.status = PublishJobStatus.QUEUED;
    job.errorMessage = null;
    await this.jobRepo.save(job);

    if (!this.publishQueue) {
      const processed = await this.executePublishJob(job.id);
      return { queued: false, mode: 'in-process', job: processed };
    }

    await this.publishQueue.add('publish-listing', { jobId: job.id });
    return { queued: true, job };
  }

  async listJobs(productId?: number): Promise<PublishJob[]> {
    return this.jobRepo.find({
      where: productId ? { productId } : {},
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async listListings(productId?: number): Promise<ChannelListing[]> {
    return this.listingRepo.find({
      where: productId ? { productId } : {},
      order: { updatedAt: 'DESC' },
      take: 50,
    });
  }
}
