import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { DataSource, Repository } from 'typeorm';
import { ProductVariant } from 'src/products/entities/product-variant.entity';
import { Product, ProductCondition } from 'src/products/entities/product.entity';
import { CHANNEL_SYNC_PORT, ChannelSyncPort } from './channel-sync.port';
import { ChannelAccount } from './entities/channel-account.entity';
import {
  ChannelListing,
  ChannelListingStatus,
} from './entities/channel-listing.entity';
import {
  ChannelTaxonomyCache,
  TaxonomyItemType,
} from './entities/channel-taxonomy-cache.entity';
import { TokenCryptoService } from './token-crypto.service';

export const CHANNEL_SYNC_QUEUE = 'channel-sync';

@Injectable()
export class ChannelSyncService {
  constructor(
    @InjectRepository(ChannelAccount)
    private readonly accountRepo: Repository<ChannelAccount>,
    @InjectRepository(ChannelTaxonomyCache)
    private readonly taxonomyRepo: Repository<ChannelTaxonomyCache>,
    @InjectRepository(ChannelListing)
    private readonly listingRepo: Repository<ChannelListing>,
    private readonly dataSource: DataSource,
    private readonly tokenCrypto: TokenCryptoService,
    @Inject(CHANNEL_SYNC_PORT)
    private readonly syncPort: ChannelSyncPort,
    @Optional()
    @InjectQueue(CHANNEL_SYNC_QUEUE)
    private readonly syncQueue?: Queue,
  ) {}

  private async getAccountOrThrow(accountId: number): Promise<ChannelAccount> {
    const account = await this.accountRepo.findOne({ where: { id: accountId } });
    if (!account) {
      throw new NotFoundException(`Channel account #${accountId} not found`);
    }
    return account;
  }

  async enqueueTaxonomySync(accountId: number) {
    await this.getAccountOrThrow(accountId);
    if (!this.syncQueue) {
      const result = await this.syncTaxonomy(accountId);
      return { queued: false, mode: 'in-process', ...result };
    }
    const job = await this.syncQueue.add(
      'sync-taxonomy',
      { accountId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    );
    return { queued: true, jobId: job.id };
  }

  async enqueueLegacyImport(accountId: number) {
    await this.getAccountOrThrow(accountId);
    if (!this.syncQueue) {
      const result = await this.importLegacyListings(accountId);
      return { queued: false, mode: 'in-process', ...result };
    }
    const job = await this.syncQueue.add(
      'import-listings',
      { accountId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    );
    return { queued: true, jobId: job.id };
  }

  async syncTaxonomy(accountId: number): Promise<{ synced: number }> {
    const account = await this.getAccountOrThrow(accountId);
    const accessToken = this.tokenCrypto.decrypt(account.encryptedAccessToken);
    const items = await this.syncPort.fetchTaxonomy(account, accessToken);
    const now = new Date();

    for (const item of items) {
      let existing = await this.taxonomyRepo.findOne({
        where: {
          channelAccountId: account.id,
          itemType: item.itemType,
          externalId: item.externalId,
        },
      });
      if (!existing) {
        existing = this.taxonomyRepo.create({
          channelAccountId: account.id,
          channelType: account.channelType,
          itemType: item.itemType,
          externalId: item.externalId,
          parentExternalId: item.parentExternalId ?? null,
          name: item.name,
          isLeaf: item.isLeaf,
          payload: item.payload ?? null,
          syncedAt: now,
        });
      } else {
        existing.parentExternalId = item.parentExternalId ?? null;
        existing.name = item.name;
        existing.isLeaf = item.isLeaf;
        existing.payload = item.payload ?? null;
        existing.syncedAt = now;
      }
      await this.taxonomyRepo.save(existing);
    }

    return { synced: items.length };
  }

  async importLegacyListings(
    accountId: number,
  ): Promise<{ imported: number; updated: number }> {
    const account = await this.getAccountOrThrow(accountId);
    const accessToken = this.tokenCrypto.decrypt(account.encryptedAccessToken);
    const items = await this.syncPort.fetchLegacyListings(account, accessToken);

    if (items.length === 0) {
      return { imported: 0, updated: 0 };
    }

    let imported = 0;
    let updated = 0;

    for (const remote of items) {
      const existingListing = await this.listingRepo.findOne({
        where: {
          channelAccountId: account.id,
          remoteItemId: remote.remoteItemId,
        },
      });

      if (existingListing) {
        existingListing.remoteCategoryId = remote.remoteCategoryId ?? null;
        existingListing.draftPayload = remote.rawPayload ?? null;
        existingListing.syncStatus = ChannelListingStatus.PUBLISHED;
        await this.listingRepo.save(existingListing);
        updated += 1;
        continue;
      }

      await this.dataSource.transaction(async (manager) => {
        const slugBase = remote.name
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 180);

        const product = manager.create(Product, {
          name: remote.name,
          slug: `${slugBase}-${account.channelType}-${remote.remoteItemId}`,
          description: remote.description ?? null,
          condition: ProductCondition.NEW,
          brandName: remote.brandName ?? null,
          images: remote.images ?? [],
          weightKg: remote.weightKg ?? 0.5,
          lengthCm: remote.lengthCm ?? 10,
          widthCm: remote.widthCm ?? 10,
          heightCm: remote.heightCm ?? 10,
          publishToWeb: false,
          variants: remote.variants.map((v) =>
            manager.create(ProductVariant, {
              sku: v.sku,
              title: v.title,
              price: v.price,
              stock: v.stock,
            }),
          ),
        });
        const savedProduct = await manager.save(Product, product);

        const listing = manager.create(ChannelListing, {
          productId: savedProduct.id,
          channelAccountId: account.id,
          channelType: account.channelType,
          remoteItemId: remote.remoteItemId,
          remoteCategoryId: remote.remoteCategoryId ?? null,
          syncStatus: ChannelListingStatus.PUBLISHED,
          syncStockEnabled: true,
          draftPayload: remote.rawPayload ?? null,
        });
        await manager.save(ChannelListing, listing);
      });

      imported += 1;
    }

    return { imported, updated };
  }

  async getTaxonomy(
    accountId: number,
    itemType?: TaxonomyItemType,
  ): Promise<ChannelTaxonomyCache[]> {
    await this.getAccountOrThrow(accountId);
    return this.taxonomyRepo.find({
      where: itemType
        ? { channelAccountId: accountId, itemType }
        : { channelAccountId: accountId },
      order: { itemType: 'ASC', name: 'ASC' },
    });
  }
}
