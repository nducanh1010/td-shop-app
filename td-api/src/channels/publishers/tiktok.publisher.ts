import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Product } from 'src/products/entities/product.entity';
import { ChannelAccount, ChannelType } from '../entities/channel-account.entity';
import {
  ChannelTaxonomyCache,
  TaxonomyItemType,
} from '../entities/channel-taxonomy-cache.entity';
import {
  BuiltDraftPayload,
  ChannelPublisherPort,
  MediaUploadResult,
  PayloadValidationResult,
  PublishExecutionResult,
} from './channel-publisher.port';

@Injectable()
export class TikTokPublisher implements ChannelPublisherPort {
  readonly channelType = ChannelType.TIKTOK;

  constructor(private readonly configService: ConfigService) {}

  buildDraftPayload(params: {
    product: Product;
    taxonomyItems: ChannelTaxonomyCache[];
  }): BuiltDraftPayload {
    const { product, taxonomyItems } = params;
    const categories = taxonomyItems.filter(
      (t) => t.itemType === TaxonomyItemType.CATEGORY && t.isLeaf,
    );
    const keyword = String(
      (product.productContext as Record<string, unknown> | null)
        ?.suggestedCategoryKeyword || product.name,
    ).toLowerCase();
    const matchedCategory =
      categories.find((c) => c.name.toLowerCase().includes(keyword)) ||
      categories[0];

    const warehouse = taxonomyItems.find(
      (t) => t.itemType === TaxonomyItemType.WAREHOUSE,
    );
    const attributes = taxonomyItems
      .filter(
        (t) =>
          t.itemType === TaxonomyItemType.ATTRIBUTE &&
          (!matchedCategory || t.parentExternalId === matchedCategory.externalId),
      )
      .map((attr) => {
        const values = (attr.payload as { values?: string[] } | null)?.values;
        return {
          id: attr.externalId,
          values: [{ name: values?.[0] || 'Standard' }],
        };
      });

    const summaryText = String(
      (product.productContext as Record<string, unknown> | null)
        ?.summaryMarkdown || '',
    );
    const rawDesc = product.description || summaryText || product.name;
    const htmlDescription = rawDesc.startsWith('<')
      ? rawDesc
      : `<p>${rawDesc}</p>`;

    const skus = (product.variants ?? []).map((v) => ({
      seller_sku: v.sku,
      price: {
        currency: 'VND',
        amount: String(v.price),
      },
      inventory: [
        {
          warehouse_id: warehouse?.externalId || '',
          quantity: Number(v.stock),
        },
      ],
    }));

    const draftPayload: Record<string, unknown> = {
      product_name: product.name.slice(0, 255),
      description: htmlDescription,
      category_id: matchedCategory?.externalId || '',
      main_images: [],
      package_dimensions: {
        length: String(product.lengthCm || 10),
        width: String(product.widthCm || 10),
        height: String(product.heightCm || 10),
        unit: 'CENTIMETER',
        weight: String(product.weightKg || 0.5),
        weight_unit: 'KG',
      },
      product_attributes: attributes,
      skus,
      save_mode: 'LISTING',
    };

    return {
      remoteCategoryId: matchedCategory?.externalId || null,
      channelAttributes: attributes,
      channelLogistics: warehouse
        ? [{ warehouse_id: warehouse.externalId, name: warehouse.name }]
        : [],
      draftPayload,
    };
  }

  validatePayload(payload: Record<string, unknown>): PayloadValidationResult {
    const errors: string[] = [];
    if (!payload.category_id) {
      errors.push('category_id is required');
    }
    if (!payload.product_name || String(payload.product_name).trim().length < 5) {
      errors.push('product_name must be at least 5 characters');
    }
    const skus = payload.skus as
      | Array<{ price?: { amount?: string }; inventory?: Array<{ warehouse_id?: string }> }>
      | undefined;
    if (!skus || skus.length === 0) {
      errors.push('skus requires at least 1 SKU');
    } else {
      if (Number(skus[0].price?.amount || 0) <= 0) {
        errors.push('skus[0].price.amount must be greater than 0');
      }
      if (!skus[0].inventory?.[0]?.warehouse_id) {
        errors.push('skus[0].inventory[0].warehouse_id is required');
      }
    }
    return { valid: errors.length === 0, errors };
  }

  async uploadMedia(params: {
    account: ChannelAccount;
    accessToken: string;
    imageUrls: string[];
    existingMediaMap: Record<string, string>;
  }): Promise<MediaUploadResult> {
    const updatedMap = { ...params.existingMediaMap };
    const remoteMediaIds: string[] = [];
    const isMock = this.configService.get<string>('TIKTOK_MODE') === 'mock';

    for (const url of params.imageUrls) {
      if (updatedMap[url]) {
        remoteMediaIds.push(updatedMap[url]);
        continue;
      }
      if (isMock) {
        const uri = `tos-mock-${Buffer.from(url).toString('base64url').slice(0, 12)}`;
        updatedMap[url] = uri;
        remoteMediaIds.push(uri);
        continue;
      }
      throw new ServiceUnavailableException(
        'TikTok image upload requires TIKTOK_APP_KEY/SECRET or TIKTOK_MODE=mock',
      );
    }

    return { remoteMediaMap: updatedMap, remoteMediaIds };
  }

  async publish(params: {
    account: ChannelAccount;
    accessToken: string;
    payload: Record<string, unknown>;
    product: Product;
    remoteMediaIds: string[];
  }): Promise<PublishExecutionResult> {
    const finalPayload = {
      ...params.payload,
      main_images: (params.remoteMediaIds.length > 0
        ? params.remoteMediaIds
        : ['tos-mock-placeholder']
      ).map((uri) => ({ uri })),
    };

    if (this.configService.get<string>('TIKTOK_MODE') === 'mock') {
      const remoteItemId = `tiktok-mock-${params.product.id}-${Date.now().toString(36)}`;
      return {
        remoteItemId,
        sanitizedRequest: {
          endpoint: '/product/202309/products',
          shopId: params.account.externalAccountId,
          payload: finalPayload,
        },
        sanitizedResponse: {
          mode: 'mock',
          product_id: remoteItemId,
          status: 'ACTIVATE',
        },
      };
    }

    throw new ServiceUnavailableException(
      'TikTok live Create Product requires TIKTOK_APP_KEY/SECRET (or set TIKTOK_MODE=mock)',
    );
  }
}
