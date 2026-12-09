import { Product } from 'src/products/entities/product.entity';
import { ChannelAccount, ChannelType } from '../entities/channel-account.entity';
import { ChannelTaxonomyCache } from '../entities/channel-taxonomy-cache.entity';

export interface PayloadValidationResult {
  valid: boolean;
  errors: string[];
}

export interface BuiltDraftPayload {
  remoteCategoryId: string | null;
  channelAttributes: unknown[];
  channelLogistics: unknown[];
  draftPayload: Record<string, unknown>;
}

export interface MediaUploadResult {
  remoteMediaMap: Record<string, string>;
  remoteMediaIds: string[];
}

export interface PublishExecutionResult {
  remoteItemId: string;
  sanitizedRequest: Record<string, unknown>;
  sanitizedResponse: Record<string, unknown>;
}

export interface ChannelPublisherPort {
  readonly channelType: ChannelType;

  buildDraftPayload(params: {
    product: Product;
    account: ChannelAccount;
    taxonomyItems: ChannelTaxonomyCache[];
  }): BuiltDraftPayload;

  validatePayload(payload: Record<string, unknown>): PayloadValidationResult;

  uploadMedia(params: {
    account: ChannelAccount;
    accessToken: string;
    imageUrls: string[];
    existingMediaMap: Record<string, string>;
  }): Promise<MediaUploadResult>;

  publish(params: {
    account: ChannelAccount;
    accessToken: string;
    payload: Record<string, unknown>;
    product: Product;
    remoteMediaIds: string[];
  }): Promise<PublishExecutionResult>;
}

export const CHANNEL_PUBLISHERS = Symbol('CHANNEL_PUBLISHERS');
