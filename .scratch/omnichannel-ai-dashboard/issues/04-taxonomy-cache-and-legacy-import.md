# 04: Taxonomy Cache Sync & Legacy Listings Import (Shopee & TikTok)

**What to build:** Set up Redis + BullMQ in `td-api` to sync Shopee and TikTok leaf category trees, mandatory category attributes, and shop logistics/warehouse metadata into `channel_taxonomy_cache` (works even for brand-new shops with 0 products), plus a one-time legacy product import flow into `products`, `product_variants`, and `channel_listings`.

**Blocked by:**
- 02: Canonical Product + Variant + Cloudflare R2 + `td-web` Sync
- 03: Multi-Account Channel OAuth & Token Refresh (Shopee, TikTok, YouTube)

**Status:** done

- [x] Redis + BullMQ queue infrastructure is configured in `td-api` with job retry and failure logging
- [x] Taxonomy sync job populates `channel_taxonomy_cache` with leaf categories, mandatory attributes, and shop logistics/warehouses for connected Shopee and TikTok accounts
- [x] One-time import job pulls existing listings from a connected Shopee/TikTok shop into `products`, `product_variants`, and `channel_listings` (gracefully no-ops for shops with 0 products)
- [x] `td-erp` allows triggering taxonomy sync, triggering legacy import, and browsing cached categories/attributes per channel
- [x] Unit tests with mocked Shopee/TikTok SDK responses verify taxonomy caching and listing import idempotency
