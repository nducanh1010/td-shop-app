import { apiFetch } from "@/lib/api";

export interface AnalyticsKpis {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  connectedShops: number;
}

export interface DailyTrendPoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface ShopBreakdownRow {
  channelAccountId: number;
  accountName: string;
  channelType: "shopee" | "tiktok" | "youtube" | "instagram";
  revenue: number;
  orders: number;
  lastSyncedAt: string | null;
}

export interface AnalyticsSummary {
  kpis: AnalyticsKpis;
  dailyTrend: DailyTrendPoint[];
  shopBreakdown: ShopBreakdownRow[];
}

export function fetchAnalyticsSummary(params?: {
  from?: string;
  to?: string;
  channelType?: string;
  channelAccountId?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  if (params?.channelType) qs.set("channelType", params.channelType);
  if (params?.channelAccountId)
    qs.set("channelAccountId", params.channelAccountId);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<AnalyticsSummary>(`/analytics/summary${query}`);
}

export function syncAnalyticsSnapshots(days = 7) {
  return apiFetch<{
    queued: boolean;
    accountsSynced?: number;
    snapshotsUpserted?: number;
    days: number;
  }>("/analytics/sync", {
    method: "POST",
    body: JSON.stringify({ days }),
  });
}
