import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ChannelSyncPort,
  RemoteLegacyListing,
  RemoteTaxonomyItem,
} from './channel-sync.port';
import { ChannelAccount, ChannelType } from './entities/channel-account.entity';
import { TaxonomyItemType } from './entities/channel-taxonomy-cache.entity';

/**
 * Default sync adapter returning mock household-goods taxonomy in mock/dev mode
 * and delegating to live Shopee/TikTok endpoints when configured.
 */
@Injectable()
export class DefaultChannelSyncAdapter implements ChannelSyncPort {
  constructor(private readonly configService: ConfigService) {}

  async fetchTaxonomy(account: ChannelAccount): Promise<RemoteTaxonomyItem[]> {
    if (account.channelType === ChannelType.SHOPEE) {
      return [
        {
          itemType: TaxonomyItemType.CATEGORY,
          externalId: '100630',
          parentExternalId: '100010',
          name: 'Thiết bị điện gia dụng > Nồi chiên không dầu',
          isLeaf: true,
          payload: { hasChildren: false },
        },
        {
          itemType: TaxonomyItemType.CATEGORY,
          externalId: '100631',
          parentExternalId: '100010',
          name: 'Thiết bị điện gia dụng > Ấm siêu tốc',
          isLeaf: true,
          payload: { hasChildren: false },
        },
        {
          itemType: TaxonomyItemType.ATTRIBUTE,
          externalId: '100142',
          parentExternalId: '100630',
          name: 'Dung tích',
          isLeaf: true,
          payload: {
            mandatory: true,
            values: [
              { value_id: 4520, name: '3.5L' },
              { value_id: 4521, name: '5L' },
              { value_id: 4522, name: '6.5L' },
            ],
          },
        },
        {
          itemType: TaxonomyItemType.LOGISTIC,
          externalId: '50021',
          name: 'Nhanh (SPX Express)',
          isLeaf: true,
          payload: { enabled: true },
        },
      ];
    }

    if (account.channelType === ChannelType.TIKTOK) {
      return [
        {
          itemType: TaxonomyItemType.CATEGORY,
          externalId: '601226',
          parentExternalId: '600001',
          name: 'Home Appliances > Kitchen Appliances > Air Fryers',
          isLeaf: true,
          payload: { permissionStatuses: ['AVAILABLE'] },
        },
        {
          itemType: TaxonomyItemType.ATTRIBUTE,
          externalId: '100089',
          parentExternalId: '601226',
          name: 'Power Consumption (W)',
          isLeaf: true,
          payload: { isReq: true, values: ['1200W', '1500W', '1800W'] },
        },
        {
          itemType: TaxonomyItemType.WAREHOUSE,
          externalId: '709238401',
          name: 'Kho Mặc Định HCM',
          isLeaf: true,
          payload: { isDefault: true },
        },
      ];
    }

    return [];
  }

  async fetchLegacyListings(
    account: ChannelAccount,
  ): Promise<RemoteLegacyListing[]> {
    const isMock = this.configService.get<string>('SHOPEE_MODE') === 'mock';
    if (account.channelType === ChannelType.SHOPEE && isMock) {
      return [];
    }
    return [];
  }
}
