# 09: Instagram Reels Adapter (Post-MVP)

**What to build:** Implement `InstagramAdapter` conforming to `ChannelPublisherPort` using the Meta Graph API (Business/Creator account linked to Facebook Page OAuth) so approved `MediaAsset` videos on Cloudflare R2 can be previewed and published as Instagram Reels through the same `PublishJob` pipeline.

**Blocked by:**
- 03: Multi-Account Channel OAuth & Token Refresh (Shopee, TikTok, YouTube)
- 07: Hyperframes Video Stream + R2 Approval + YouTube Publishing

**Status:** ready-for-agent

- [ ] Meta/Instagram Business OAuth flow connects Instagram accounts alongside existing channels in `channel_accounts`
- [ ] `InstagramAdapter` builds Reels container payloads (R2 video URL, caption, hashtags from `ProductContext`), polls container status, and publishes via BullMQ
- [ ] `td-erp` Video Preview & Confirm UI supports selecting Instagram alongside YouTube for multi-channel video publishing
- [ ] Unit tests with mocked Meta Graph API responses verify Reels container creation, status polling, and error handling
