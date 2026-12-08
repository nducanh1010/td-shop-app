# 06: Auto-Fill SDK Payloads + Preview & Publish Pipeline (Shopee & TikTok)

**What to build:** Implement `ChannelPublisherPort` with `ShopeeAdapter` (`v2.media_space.upload_image`, `add_item`, `init_tier_variation`) and `TikTokAdapter` (`Create Product`) in `td-api`. Have the AI agent auto-fill `channel_listings.draft_payload` from `ProductContext` and `channel_taxonomy_cache`, render an editable Preview & Confirm screen in `td-erp`, and execute asynchronous publishing via BullMQ with `PublishJob` state tracking and sanitized request/response logs.

**Blocked by:**
- 04: Taxonomy Cache Sync & Legacy Listings Import (Shopee & TikTok)
- 05: AI Chatbot Agent + `product-direction` Skill + Context Store

**Status:** ready-for-agent

- [ ] `ChannelPublisherPort` interface defines `validatePayload`, `uploadMedia`, and `publish` contracts implemented by `ShopeeAdapter` (supporting `SHOPEE_MODE=mock` when Mall/Preferred criteria are not yet met) and `TikTokAdapter`
- [ ] `td-erp` Preview & Confirm UI includes a bulk Excel export fallback matching Shopee Seller Centre templates for non-Mall/non-Preferred shops
- [ ] AI agent + adapter maps `ProductContext` and `CanonicalProduct` into valid `channel_listings.draft_payload` using real `category_id`, `attribute_id`/`value_id`, and `logistic_info`/`warehouse_id` from `channel_taxonomy_cache`
- [ ] `td-erp` Preview & Confirm UI lets the operator inspect, edit, and validate every channel payload field before clicking Publish
- [ ] BullMQ publish worker tracks `PublishJob` states (`draft` -> `validating` -> `pending_approval` -> `queued` -> `publishing` -> `published` | `failed`), caches uploaded media IDs in `remote_media_map`, and supports manual retry on failure
- [ ] Unit tests with mocked Shopee/TikTok SDKs verify payload transformation, media ID reuse, and `PublishJob` state transitions
