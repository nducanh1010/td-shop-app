import { ChannelAccount } from './entities/channel-account.entity';
import { TaxonomyItemType } from './entities/channel-taxonomy-cache.entity';

export interface RemoteTaxonomyItem {
  itemType: TaxonomyItemType;
  externalId: string;
  parentExternalId?: string | null;
  name: string;
  isLeaf: boolean;
  payload?: Record<string, unknown>;
}

export interface RemoteLegacyListing {
  remoteItemId: string;
  remoteCategoryId?: string | null;
  name: string;
  description?: string | null;
  brandName?: string | null;
  images?: string[];
  weightKg?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  variants: Array<{
    sku: string;
    title: string;
    price: number;
    stock: number;
  }>;
  rawPayload?: Record<string, unknown>;
}

export interface ChannelSyncPort {
  fetchTaxonomy(
    account: ChannelAccount,
    decryptedAccessToken: string,
  ): Promise<RemoteTaxonomyItem[]>;

  fetchLegacyListings(
    account: ChannelAccount,
    decryptedAccessToken: string,
  ): Promise<RemoteLegacyListing[]>;
}

export const CHANNEL_SYNC_PORT = Symbol('CHANNEL_SYNC_PORT');
