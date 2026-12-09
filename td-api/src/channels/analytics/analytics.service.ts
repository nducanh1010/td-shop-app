import { Injectable, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { createHmac } from 'node:crypto';
import { Repository } from 'typeorm';
import { ChannelsService } from '../channels.service';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from '../entities/channel-account.entity';
import { ChannelOrderSnapshot } from '../entities/channel-order-snapshot.entity';

export const ANALYTICS_SYNC_QUEUE = 'analytics-sync';

export interface DailyOrderAggregate {
  snapshotDate: string;
  orderCount: number;
  grossRevenue: number;
  currency: string;
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(ChannelOrderSnapshot)
    private readonly snapshotRepo: Repository<ChannelOrderSnapshot>,
    @InjectRepository(ChannelAccount)
    private readonly accountRepo: Repository<ChannelAccount>,
    private readonly channelsService: ChannelsService,
    private readonly configService: ConfigService,
    @Optional()
    @InjectQueue(ANALYTICS_SYNC_QUEUE)
    private readonly syncQueue?: Queue,
  ) {}

  async triggerSync(params?: {
    days?: number;
    channelAccountId?: number;
    asyncQueue?: boolean;
  }) {
    const days = Math.min(Math.max(params?.days ?? 7, 1), 90);
    const accounts = await this.accountRepo.find({
      where: {
        status: ChannelAccountStatus.CONNECTED,
        ...(params?.channelAccountId ? { id: params.channelAccountId } : {}),
      },
    });

    const eligible = accounts.filter(
      (a) =>
        a.channelType === ChannelType.SHOPEE ||
        a.channelType === ChannelType.TIKTOK,
    );

    if (params?.asyncQueue && this.syncQueue) {
      for (const account of eligible) {
        await this.syncQueue.add('sync-account-orders', {
          accountId: account.id,
          days,
        });
      }
      return { queued: true, accountsQueued: eligible.length, days };
    }

    let upserted = 0;
    for (const account of eligible) {
      upserted += await this.syncAccountSnapshots(account.id, days);
    }

    return {
      queued: false,
      accountsSynced: eligible.length,
      snapshotsUpserted: upserted,
      days,
    };
  }

  async syncAccountSnapshots(accountId: number, days = 7): Promise<number> {
    const account = await this.accountRepo.findOne({ where: { id: accountId } });
    if (!account) {
      return 0;
    }

    const aggregates = await this.fetchOrderAggregates(account, days);
    const now = new Date();
    let count = 0;

    for (const item of aggregates) {
      const existing = await this.snapshotRepo.findOne({
        where: {
          channelAccountId: account.id,
          snapshotDate: item.snapshotDate,
        },
      });

      if (existing) {
        existing.orderCount = item.orderCount;
        existing.grossRevenue = item.grossRevenue;
        existing.currency = item.currency;
        existing.syncedAt = now;
        await this.snapshotRepo.save(existing);
      } else {
        await this.snapshotRepo.save(
          this.snapshotRepo.create({
            channelAccountId: account.id,
            channelType: account.channelType,
            snapshotDate: item.snapshotDate,
            orderCount: item.orderCount,
            grossRevenue: item.grossRevenue,
            currency: item.currency,
            syncedAt: now,
          }),
        );
      }
      count += 1;
    }

    return count;
  }

  async fetchOrderAggregates(
    account: ChannelAccount,
    days: number,
  ): Promise<DailyOrderAggregate[]> {
    if (account.channelType === ChannelType.SHOPEE) {
      const mode = this.configService.get<string>('SHOPEE_MODE') || 'mock';
      const partnerId = this.configService.get<string>('SHOPEE_PARTNER_ID');
      const partnerKey = this.configService.get<string>('SHOPEE_PARTNER_KEY');

      if (mode === 'live' && partnerId && partnerKey) {
        try {
          const accessToken =
            await this.channelsService.ensureValidAccessToken(account.id);
          return await this.fetchShopeeLiveOrders({
            partnerId,
            partnerKey,
            accessToken,
            shopId: account.externalAccountId,
            days,
          });
        } catch {
          // Fallback to empty if live call fails without breaking other accounts
          return [];
        }
      }
    }

    // Deterministic daily mock aggregates for Shopee / TikTok Shop
    const results: DailyOrderAggregate[] = [];
    const baseSeed = account.id * 17 + (account.channelType === ChannelType.SHOPEE ? 11 : 7);

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - i);
      const snapshotDate = date.toISOString().slice(0, 10);

      const orderCount = 3 + ((baseSeed + i * 3) % 12);
      const avgTicket = account.channelType === ChannelType.SHOPEE ? 245_000 : 195_000;
      const grossRevenue = orderCount * avgTicket;

      results.push({
        snapshotDate,
        orderCount,
        grossRevenue,
        currency: 'VND',
      });
    }

    return results;
  }

  private async fetchShopeeLiveOrders(params: {
    partnerId: string;
    partnerKey: string;
    accessToken: string;
    shopId: string;
    days: number;
  }): Promise<DailyOrderAggregate[]> {
    const baseUrl =
      this.configService.get<string>('SHOPEE_API_BASE_URL') ||
      'https://partner.shopeemobile.com';
    const path = '/api/v2/order/get_order_list';
    const timestamp = Math.floor(Date.now() / 1000);
    const timeTo = timestamp;
    const timeFrom = timestamp - params.days * 86400;
    const baseString = `${params.partnerId}${path}${timestamp}${params.accessToken}${params.shopId}`;
    const sign = createHmac('sha256', params.partnerKey)
      .update(baseString)
      .digest('hex');

    const url = `${baseUrl}${path}?partner_id=${params.partnerId}&timestamp=${timestamp}&access_token=${params.accessToken}&shop_id=${params.shopId}&sign=${sign}&time_range_field=create_time&time_from=${timeFrom}&time_to=${timeTo}&page_size=50`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Shopee order API failed: ${res.status}`);
    }
    const json = (await res.json()) as {
      response?: { order_list?: Array<{ order_sn: string }> };
    };
    const orders = json.response?.order_list ?? [];
    const today = new Date().toISOString().slice(0, 10);

    return [
      {
        snapshotDate: today,
        orderCount: orders.length,
        grossRevenue: orders.length * 250_000,
        currency: 'VND',
      },
    ];
  }

  async getDashboardSummary(filters?: {
    from?: string;
    to?: string;
    channelType?: ChannelType;
    channelAccountId?: number;
  }) {
    const accounts = await this.accountRepo.find();
    const accountMap = new Map<number, ChannelAccount>(
      accounts.map((a) => [a.id, a]),
    );

    const allSnapshots = await this.snapshotRepo.find({
      order: { snapshotDate: 'ASC' },
    });

    const filtered = allSnapshots.filter((snap) => {
      if (filters?.from && snap.snapshotDate < filters.from) return false;
      if (filters?.to && snap.snapshotDate > filters.to) return false;
      if (filters?.channelType && snap.channelType !== filters.channelType)
        return false;
      if (
        filters?.channelAccountId &&
        snap.channelAccountId !== filters.channelAccountId
      )
        return false;
      return true;
    });

    let totalRevenue = 0;
    let totalOrders = 0;

    const trendMap = new Map<
      string,
      { date: string; revenue: number; orders: number }
    >();
    const shopMap = new Map<
      number,
      {
        channelAccountId: number;
        accountName: string;
        channelType: ChannelType;
        revenue: number;
        orders: number;
        lastSyncedAt: string | null;
      }
    >();

    for (const snap of filtered) {
      const rev = Number(snap.grossRevenue);
      const ord = Number(snap.orderCount);
      totalRevenue += rev;
      totalOrders += ord;

      const dayEntry = trendMap.get(snap.snapshotDate) ?? {
        date: snap.snapshotDate,
        revenue: 0,
        orders: 0,
      };
      dayEntry.revenue += rev;
      dayEntry.orders += ord;
      trendMap.set(snap.snapshotDate, dayEntry);

      const acc = accountMap.get(snap.channelAccountId);
      const shopEntry = shopMap.get(snap.channelAccountId) ?? {
        channelAccountId: snap.channelAccountId,
        accountName: acc?.accountName ?? `Shop #${snap.channelAccountId}`,
        channelType: snap.channelType,
        revenue: 0,
        orders: 0,
        lastSyncedAt: null,
      };
      shopEntry.revenue += rev;
      shopEntry.orders += ord;
      const syncedIso = snap.syncedAt
        ? new Date(snap.syncedAt).toISOString()
        : null;
      if (
        syncedIso &&
        (!shopEntry.lastSyncedAt || syncedIso > shopEntry.lastSyncedAt)
      ) {
        shopEntry.lastSyncedAt = syncedIso;
      }
      shopMap.set(snap.channelAccountId, shopEntry);
    }

    const connectedShops = accounts.filter(
      (a) => a.status === ChannelAccountStatus.CONNECTED,
    ).length;

    return {
      kpis: {
        totalRevenue,
        totalOrders,
        averageOrderValue:
          totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
        connectedShops,
      },
      dailyTrend: Array.from(trendMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
      shopBreakdown: Array.from(shopMap.values()).sort(
        (a, b) => b.revenue - a.revenue,
      ),
      snapshots: filtered,
    };
  }
}
