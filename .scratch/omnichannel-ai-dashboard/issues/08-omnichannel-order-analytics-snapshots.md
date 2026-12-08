# 08: Omnichannel Order & Revenue Analytics Snapshots

**What to build:** Implement scheduled BullMQ sync jobs in `td-api` to pull order and revenue summaries from connected Shopee and TikTok shops into `channel_order_snapshots`, and build the omnichannel KPI cards, revenue trends, and per-shop breakdown charts on the `td-erp` home dashboard.

**Blocked by:**
- 03: Multi-Account Channel OAuth & Token Refresh (Shopee, TikTok, YouTube)
- 06: Auto-Fill SDK Payloads + Preview & Publish Pipeline (Shopee & TikTok)

**Status:** ready-for-agent

- [ ] `channel_order_snapshots` table stores aggregated order counts, gross revenue, and sync timestamps per `channel_account`
- [ ] Scheduled BullMQ worker syncs recent order/revenue snapshots from connected Shopee and TikTok accounts without hitting rate limits
- [ ] `td-erp` Dashboard home page displays omnichannel KPI cards and filterable charts by date range and shop/platform
- [ ] Unit tests with mocked order responses verify snapshot aggregation and idempotent upserts
