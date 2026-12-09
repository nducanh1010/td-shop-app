"use client";

import React, { useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  BarChart3Icon,
  DollarSignIcon,
  RefreshCwIcon,
  ShoppingBagIcon,
  StoreIcon,
  TrendingUpIcon,
} from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
import { DashboardShell } from "@/components/dashboard-shell";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api";
import {
  fetchAnalyticsSummary,
  ShopBreakdownRow,
  syncAnalyticsSnapshots,
} from "@/lib/analytics-api";
import { useAuth } from "@/lib/auth-context";
import { fetchChannelAccounts } from "@/lib/channels-api";

function formatVnd(amount: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function DashboardHomePage() {
  const { user } = useAuth();
  const displayName = user?.username || user?.name || user?.email || "Operator";

  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [channelType, setChannelType] = useState<string>("");
  const [channelAccountId, setChannelAccountId] = useState<string>("");
  const [syncing, setSyncing] = useState(false);

  const { data: accounts = [] } = useSWR("channels", fetchChannelAccounts);
  const {
    data: summary,
    mutate: mutateSummary,
    isLoading,
  } = useSWR(
    ["analytics-summary", fromDate, toDate, channelType, channelAccountId],
    () =>
      fetchAnalyticsSummary({
        from: fromDate || undefined,
        to: toDate || undefined,
        channelType: channelType || undefined,
        channelAccountId: channelAccountId || undefined,
      }),
  );

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await syncAnalyticsSnapshots(7);
      await mutateSummary();
      toast.success(
        `Đã đồng bộ ${res.snapshotsUpserted ?? 0} snapshots từ ${res.accountsSynced ?? 0} shop`,
      );
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Đồng bộ doanh thu thất bại",
      );
    } finally {
      setSyncing(false);
    }
  }

  const maxDailyRevenue = useMemo(() => {
    const list = summary?.dailyTrend ?? [];
    return Math.max(1, ...list.map((d) => d.revenue));
  }, [summary]);

  const shopColumns = useMemo<ColumnDef<ShopBreakdownRow, unknown>[]>(
    () => [
      { accessorKey: "accountName", header: "Tên Shop" },
      {
        accessorKey: "channelType",
        header: "Nền tảng",
        cell: ({ row }) => (
          <Badge variant="outline" className="uppercase">
            {row.original.channelType}
          </Badge>
        ),
      },
      {
        accessorKey: "orders",
        header: "Số đơn hàng",
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.orders.toLocaleString("vi-VN")}
          </span>
        ),
      },
      {
        accessorKey: "revenue",
        header: "Doanh thu gộp",
        cell: ({ row }) => (
          <span className="font-semibold text-primary">
            {formatVnd(row.original.revenue)}
          </span>
        ),
      },
      {
        accessorKey: "lastSyncedAt",
        header: "Đồng bộ lúc",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.lastSyncedAt
              ? new Date(row.original.lastSyncedAt).toLocaleString("vi-VN")
              : "—"}
          </span>
        ),
      },
    ],
    [],
  );

  const kpis = summary?.kpis ?? {
    totalRevenue: 0,
    totalOrders: 0,
    averageOrderValue: 0,
    connectedShops: accounts.filter((a) => a.status === "connected").length,
  };

  return (
    <DashboardShell title="Omnichannel Dashboard (T08)">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">
            Xin chào, {displayName}
          </h2>
          <p className="text-sm text-muted-foreground">
            Tổng hợp doanh thu & đơn hàng đa kênh từ Shopee và TikTok Shop
            (`channel_order_snapshots`).
          </p>
        </div>

        <Button onClick={handleSyncNow} disabled={syncing}>
          <RefreshCwIcon
            className={`mr-2 size-4 ${syncing ? "animate-spin" : ""}`}
          />
          {syncing ? "Đang đồng bộ..." : "Đồng bộ 7 ngày gần nhất"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Tổng doanh thu</CardTitle>
            <DollarSignIcon className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatVnd(kpis.totalRevenue)}
            </div>
            <p className="text-xs text-muted-foreground">
              Theo bộ lọc thời gian & kênh
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Tổng đơn hàng</CardTitle>
            <ShoppingBagIcon className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {kpis.totalOrders.toLocaleString("vi-VN")}
            </div>
            <p className="text-xs text-muted-foreground">Đơn hợp lệ đã sync</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Giá trị đơn trung bình
            </CardTitle>
            <TrendingUpIcon className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatVnd(kpis.averageOrderValue)}
            </div>
            <p className="text-xs text-muted-foreground">AOV toàn hệ thống</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Shop đang kết nối
            </CardTitle>
            <StoreIcon className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpis.connectedShops}</div>
            <p className="text-xs text-muted-foreground">
              Shopee, TikTok Shop & YouTube
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3Icon className="size-5 text-primary" />
            Xu hướng doanh thu theo ngày
          </CardTitle>
          <CardDescription>
            Lọc theo khoảng ngày, nền tảng hoặc từng shop để đối chiếu hiệu suất.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-4">
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="Từ ngày"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="Đến ngày"
            />
            <select
              value={channelType}
              onChange={(e) => setChannelType(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
            >
              <option value="">Tất cả nền tảng</option>
              <option value="shopee">Shopee</option>
              <option value="tiktok">TikTok Shop</option>
            </select>
            <select
              value={channelAccountId}
              onChange={(e) => setChannelAccountId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
            >
              <option value="">Tất cả Shop</option>
              {accounts
                .filter(
                  (a) =>
                    a.channelType === "shopee" || a.channelType === "tiktok",
                )
                .map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.accountName} ({acc.channelType})
                  </option>
                ))}
            </select>
          </div>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              Đang tải dữ liệu doanh thu...
            </p>
          ) : !summary?.dailyTrend.length ? (
            <p className="text-sm text-muted-foreground">
              Chưa có dữ liệu snapshot. Hãy bấm &quot;Đồng bộ 7 ngày gần nhất&quot;
              để kéo dữ liệu từ các shop đã kết nối.
            </p>
          ) : (
            <div className="flex h-52 items-end gap-2 rounded-md border bg-muted/20 p-4">
              {summary.dailyTrend.map((point) => {
                const heightPct = Math.max(
                  8,
                  Math.round((point.revenue / maxDailyRevenue) * 100),
                );
                return (
                  <div
                    key={point.date}
                    className="flex flex-1 flex-col items-center justify-end gap-1"
                    title={`${point.date}: ${formatVnd(point.revenue)} (${point.orders} đơn)`}
                  >
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {point.orders}đ
                    </span>
                    <div
                      className="w-full max-w-12 rounded-t bg-primary/85 transition-all hover:bg-primary"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[10px] text-muted-foreground">
                      {point.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Chi tiết theo từng Shop</CardTitle>
          <CardDescription>
            Tổng hợp đơn hàng và doanh thu gộp trên từng tài khoản Shopee /
            TikTok Shop.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable columns={shopColumns} data={summary?.shopBreakdown ?? []} />
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
