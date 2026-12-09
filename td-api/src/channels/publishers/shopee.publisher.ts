import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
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
export class ShopeePublisher implements ChannelPublisherPort {
  readonly channelType = ChannelType.SHOPEE;

  constructor(private readonly configService: ConfigService) {}

  private isMockMode(): boolean {
    return this.configService.get<string>('SHOPEE_MODE') === 'mock';
  }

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

    const categoryId = matchedCategory ? Number(matchedCategory.externalId) : 0;

    const attributes = taxonomyItems
      .filter(
        (t) =>
          t.itemType === TaxonomyItemType.ATTRIBUTE &&
          (!matchedCategory || t.parentExternalId === matchedCategory.externalId),
      )
      .map((attr) => {
        const values = (
          attr.payload as { values?: Array<{ value_id: number; name: string }> } | null
        )?.values;
        const firstVal = values?.[0];
        return {
          attribute_id: Number(attr.externalId),
          attribute_value_list: firstVal
            ? [{ value_id: firstVal.value_id, original_value_name: firstVal.name }]
            : [{ value_id: 0, original_value_name: 'Đang cập nhật' }],
        };
      });

    const logistics = taxonomyItems
      .filter((t) => t.itemType === TaxonomyItemType.LOGISTIC)
      .map((log) => ({
        logistic_id: Number(log.externalId),
        enabled: true,
        shipping_fee: 0,
      }));

    const firstVariant = product.variants?.[0];
    const summaryText = String(
      (product.productContext as Record<string, unknown> | null)
        ?.summaryMarkdown || '',
    );
    const description =
      product.description || summaryText || product.name;

    const draftPayload: Record<string, unknown> = {
      category_id: categoryId,
      item_name: product.name.slice(0, 120),
      description,
      item_sku: firstVariant?.sku || `TD-${product.id}`,
      condition: product.condition || 'NEW',
      weight: Number(product.weightKg) || 0.5,
      dimension: {
        package_length: product.lengthCm || 10,
        package_width: product.widthCm || 10,
        package_height: product.heightCm || 10,
      },
      image: {
        image_id_list: [],
      },
      attribute_list: attributes,
      logistic_info: logistics,
      price_info: [{ original_price: Number(firstVariant?.price ?? 0) }],
      seller_stock: [{ stock: Number(firstVariant?.stock ?? 0) }],
      item_status: 'NORMAL',
      brand: {
        brand_id: 0,
        original_brand_name: product.brandName || 'No Brand',
      },
    };

    return {
      remoteCategoryId: categoryId ? String(categoryId) : null,
      channelAttributes: attributes,
      channelLogistics: logistics,
      draftPayload,
    };
  }

  validatePayload(payload: Record<string, unknown>): PayloadValidationResult {
    const errors: string[] = [];
    if (!payload.category_id || Number(payload.category_id) <= 0) {
      errors.push('category_id (leaf category) is required');
    }
    if (!payload.item_name || String(payload.item_name).trim().length < 5) {
      errors.push('item_name must be at least 5 characters');
    }
    if (!payload.description || String(payload.description).trim().length < 10) {
      errors.push('description must be at least 10 characters');
    }
    const priceInfo = payload.price_info as Array<{ original_price?: number }> | undefined;
    if (!priceInfo?.[0] || Number(priceInfo[0].original_price) <= 0) {
      errors.push('price_info[0].original_price must be greater than 0');
    }
    const logistics = payload.logistic_info as unknown[] | undefined;
    if (!logistics || logistics.length === 0) {
      errors.push('logistic_info requires at least 1 enabled shipping channel');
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

    for (const url of params.imageUrls) {
      if (updatedMap[url]) {
        remoteMediaIds.push(updatedMap[url]);
        continue;
      }

      if (this.isMockMode()) {
        const mockId = `shopee-mock-img-${Buffer.from(url).toString('base64url').slice(0, 12)}`;
        updatedMap[url] = mockId;
        remoteMediaIds.push(mockId);
        continue;
      }

      throw new ServiceUnavailableException(
        'Shopee live v2.media_space.upload_image requires SHOPEE_PARTNER_ID/KEY or SHOPEE_MODE=mock',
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
      image: {
        image_id_list:
          params.remoteMediaIds.length > 0
            ? params.remoteMediaIds
            : ['mock-placeholder-img'],
      },
    };

    if (this.isMockMode()) {
      const remoteItemId = `shopee-mock-${params.product.id}-${Date.now().toString(36)}`;
      const hasMultiVariants = (params.product.variants?.length ?? 0) > 1;
      return {
        remoteItemId,
        sanitizedRequest: {
          endpoint: '/api/v2/product/add_item',
          shopId: params.account.externalAccountId,
          payload: finalPayload,
          tierVariationCalled: hasMultiVariants,
        },
        sanitizedResponse: {
          mode: 'mock',
          item_id: remoteItemId,
          status: 'NORMAL',
          variantsCount: params.product.variants?.length ?? 1,
        },
      };
    }

    const partnerId = this.configService.get<string>('SHOPEE_PARTNER_ID');
    const partnerKey = this.configService.get<string>('SHOPEE_PARTNER_KEY');
    if (!partnerId || !partnerKey) {
      throw new ServiceUnavailableException(
        'SHOPEE_PARTNER_ID and SHOPEE_PARTNER_KEY are required (or set SHOPEE_MODE=mock)',
      );
    }

    const host =
      this.configService.get<string>('SHOPEE_API_BASE') ||
      'https://partner.shopeemobile.com';
    const path = '/api/v2/product/add_item';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = createHmac('sha256', partnerKey)
      .update(
        `${partnerId}${path}${timestamp}${params.accessToken}${params.account.externalAccountId}`,
      )
      .digest('hex');

    const query = new URLSearchParams({
      partner_id: partnerId,
      timestamp: String(timestamp),
      access_token: params.accessToken,
      shop_id: params.account.externalAccountId,
      sign,
    });

    const res = await fetch(`${host}${path}?${query.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(finalPayload),
    });
    const json = (await res.json()) as {
      error?: string;
      message?: string;
      response?: { item_id?: number };
    };
    if (!res.ok || json.error || !json.response?.item_id) {
      throw new ServiceUnavailableException(
        json.message || json.error || `Shopee add_item failed (${res.status})`,
      );
    }

    return {
      remoteItemId: String(json.response.item_id),
      sanitizedRequest: {
        endpoint: path,
        shopId: params.account.externalAccountId,
        payload: finalPayload,
      },
      sanitizedResponse: {
        item_id: json.response.item_id,
      },
    };
  }
}
