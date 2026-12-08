# 07: Hyperframes Video Stream + R2 Approval + YouTube Publishing

**What to build:** Implement the `MediaAsset` lifecycle (`draft` -> `ready` -> `published`), integrate Hyperframes (`heygen-com/hyperframes`) skill/runner to generate product videos from `ProductContext` while streaming progress via SSE (without per-chunk DB writes), save finished renders as `draft`, persist approved videos to Cloudflare R2 (`ready`), and implement `YouTubeAdapter` (`googleapis`) to publish Shorts/videos via BullMQ.

**Blocked by:**
- 03: Multi-Account Channel OAuth & Token Refresh (Shopee, TikTok, YouTube)
- 05: AI Chatbot Agent + `product-direction` Skill + Context Store

**Status:** ready-for-agent

- [ ] `media_assets` table tracks `status` (`draft` | `ready` | `published`), `external_preview_url`, `expires_at`, `r2_key`, and `prompt_context`
- [ ] Hyperframes render job streams progress via SSE/Redis only and persists a `draft` `MediaAsset` only upon completion
- [ ] Operator can preview generated video drafts in `td-erp`; approving a draft stores the finalized MP4 in Cloudflare R2 and transitions status to `ready`
- [ ] `YouTubeAdapter` auto-fills video title, description, tags, and Shorts metadata from `ProductContext`, shows Preview & Confirm UI, and uploads asynchronously via BullMQ
- [ ] Unit/integration tests verify `MediaAsset` state transitions, R2 promotion on approval, and YouTube payload mapping with mocked `googleapis`
