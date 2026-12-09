# Technical Specification: Omnichannel E-Commerce Dashboard & AI Product/Media Agent

## Problem Statement

Selling household products across multiple e-commerce and social video platforms (Shopee, TikTok Shop, YouTube, Instagram, and the `td-web` storefront) requires manually re-entering product specs, mapping platform-specific categories and mandatory attributes, formatting descriptions, and producing short-form videos for each channel. The existing ERP frontend (`td-erp`) is built on an outdated Nuxt/Vue stack inconsistent with the Next.js storefront (`td-web`), while the backend (`td-api`) only has authentication/RBAC foundations and an empty scaffold for products.

## Solution

Rebuild `td-erp` in Next.js App Router + `shadcn/ui` (consistent with `td-web`) as an omnichannel operations dashboard powered by `td-api` (NestJS + TypeORM + MySQL). Introduce a **Canonical Product & Media Draft** model paired with **Channel Adapters** and an embedded **AI Chatbot Agent** (using paid Gemini via a model-agnostic `SKILL.md` wrapper). Users can feed product images, raw descriptions, or links into the Chatbot; the agent runs a lightweight `product-direction` workflow to build a shared `ProductContext`, auto-fills SDK payloads using real cached category/attribute trees from connected shops, and generates draft videos via Hyperframes. Every generated payload and video goes through a **Preview & Confirm** step before background queues publish to Shopee, TikTok Shop, YouTube, `td-web` (MVP), and Instagram (post-MVP).

## User Stories

1. As an operator, I want to connect multiple shop/channel accounts per platform (Shopee, TikTok Shop, YouTube, Instagram) via OAuth, so that I can manage multiple stores from one dashboard.
2. As an operator, I want OAuth tokens to refresh automatically in the background, so that scheduled syncs and publish jobs do not fail silently when tokens expire.
3. As an operator, I want to import existing products from my connected Shopee and TikTok shops into `td-api` once, so that I can manage legacy listings alongside new ones.
4. As an operator, I want to create a canonical product with multiple variants (SKUs for color, capacity, wattage) and centralized stock, so that inventory stays consistent across channels.
5. As an operator, I want to toggle inventory sync and web publishing (`publish_to_web`) per product and per channel, so that I control where each item appears.
6. As an operator, I want to upload product images, paste raw descriptions, or paste a product link into the AI Chatbot, so that I do not have to fill every form field manually.
7. As an operator, I want the system to extract full specs and category info directly via the Shopee/TikTok SDK when I paste a link belonging to my own connected shop, so that data is 100% accurate without scraping.
8. As an operator, I want the system to fetch metadata lightly from public brand/web URLs and fall back cleanly to pasted text/screenshots for anti-bot competitor links, so that MVP ingestion stays simple and reliable.
9. As an operator, I want the AI Chatbot to run a short `product-direction` skill to clarify target audience, USP, and tone into a reusable `ProductContext`, so that downstream listing and video generation stay consistent without repeating questions.
10. As an operator, I want to load and test standard `SKILL.md` files (such as from `skills.sh`) inside the AI agent without rewriting core backend logic, so that I can iterate on prompts and skills quickly.
11. As an operator, I want the AI agent to auto-fill Shopee and TikTok SDK payloads using real cached `category_id`, `attribute_list`, and `logistic_info` from my connected shops, so that payloads pass platform validation.
12. As an operator, I want to preview and edit every auto-filled channel payload on the dashboard before clicking Publish, so that AI mistakes in price, stock, or category never go live unreviewed.
13. As an operator, I want to generate product videos via Hyperframes from the shared `ProductContext` and see live streaming progress on the dashboard, so that I know rendering status in real time.
14. As an operator, I want finished Hyperframes renders to save as `draft` media assets (retaining provider preview URLs temporarily) and copy to Cloudflare R2 only when I approve them, so that failed or rejected drafts do not waste permanent storage.
15. As an operator, I want approved media assets and product listings to publish asynchronously via background queues with retry and full request/response logs, so that large video uploads never time out and failures are debuggable.
16. As an operator, I want to see order and revenue snapshots synced from Shopee and TikTok on the dashboard, so that I can monitor omnichannel performance in one place.

## Implementation Decisions

### Architecture & Tech Stack
- **Monorepo Layout:** Delete the legacy Nuxt `td-erp` directly (no backup branch/tag) and replace it in place with Next.js App Router + `shadcn/ui` + Tailwind CSS + `swr` + `@tanstack/react-table` + `next-themes` (following the Apple Design Token System in `DESIGN.md`). Client API requests use a centralized native `fetch` interceptor with automatic `Bearer` injection, `Accept-Language: vi` default, and single-flight `401 -> /auth/refresh -> retry`. Keep `td-api` (NestJS v12 + TypeORM + MySQL) as the single backend, preserving existing Auth, Users, Roles, and Permissions modules.
- **Core Refactoring of `td-api` (`/nestjs-best-practices`):**
  - Replace the empty `products` scaffold with full domain entities, DTOs, and repository-backed services.
  - Add a global `HttpExceptionFilter` to normalize internal and external SDK errors.
  - Enable `transform: true` alongside `whitelist: true` in `ValidationPipe`, enforce `ParseIntPipe`/UUID validation on params, add `ThrottlerModule` rate limiting on AI/upload endpoints, support `Accept-Language` (`vi` default, `en` supported) in API headers/error envelopes, and disable TypeORM `synchronize` in non-local environments in favor of migrations.
- **Canonical + Adapter Pattern:**
  - `CanonicalProduct` + `ProductVariant` + `ProductContext` sit at the center.
  - All external channels implement a shared `ChannelPublisherPort` interface (`validatePayload`, `syncCatalogMetadata`, `uploadMedia`, `publish`, `fetchOrders`) with concrete adapters for Shopee (v2 Open Platform SDK), TikTok Shop, YouTube (`googleapis`), `td-web`, and Instagram (post-MVP).

### Data & Storage Model (Hybrid)
- **Stored in MySQL (`td-api`):**
  - `channel_accounts`: platform type, shop/channel external ID, encrypted OAuth access/refresh tokens, expiry timestamps, active status.
  - `channel_taxonomy_cache`: periodic snapshots of Shopee/TikTok leaf categories, mandatory attribute trees, and shop logistic channels.
  - `canonical_products` & `product_variants`: master SKU, pricing, stock, dimensions/weight, `publish_to_web` flag, and `product_context` (JSON + Markdown summary).
  - `channel_listings`: mapping between canonical product/variant and remote `item_id`/`model_id`, per-channel sync toggles, and last synced state.
  - `media_assets`: status (`draft` | `ready` | `published`), `external_preview_url` + `expires_at`, `r2_key`, generation prompt/context.
  - `publish_jobs`: job state machine (`draft` -> `validating` -> `pending_approval` -> `queued` -> `publishing` -> `published` | `failed`), sanitized SDK request/response logs.
  - `channel_order_snapshots`: aggregated order/revenue records for dashboard analytics.
- **Fetched Live (Not Persisted Heavy):**
  - Public web URL metadata/OpenGraph extraction and on-demand remote listing checks during preview.
- **Object Storage & Queues:**
  - Cloudflare R2 (presigned upload/download URLs) for raw uploaded assets and approved video files (`ready`).
  - Redis + BullMQ in `td-api` for video uploads, Shopee Media Space uploads, channel publishing, and scheduled taxonomy/order syncs.

### AI Chatbot Agent & Skill Runtime
- **Embedded `ai-agent` Module in `td-api`:** Uses Vercel AI SDK behind `LlmProviderPort`, supporting **direct Gemini (`AI_PROVIDER=gemini`)** and **OmniRoute OpenAI-compatible gateway (`AI_PROVIDER=omniroute`, configurable `OMNIROUTE_BASE_URL`, `OMNIROUTE_API_KEY`, `OMNIROUTE_MODEL`)** for Vision, Structured Output, and SSE streaming to `td-erp`.
- **Model-Agnostic Skill Wrapper:** Reads standard `SKILL.md` files from the agent skills directory without modifying upstream files, injecting system tools (`fetch_public_url`, `fetch_own_channel_item`, `lookup_channel_taxonomy`, `save_product_context`, `fill_channel_payload`, `trigger_hyperframes_render`).
- **Simplified MVP Workflow:** Focused 2-step flow using `product-direction` to establish `ProductContext`, which directly feeds both channel payload filling and Hyperframes video prompts.
- **Hyperframes Streaming Policy:** Progress chunks stream via SSE/Redis only (zero per-chunk MySQL writes). Completed renders persist as `MediaAsset` (`status = 'draft'`). User approval downloads/copies the final video to Cloudflare R2 (`status = 'ready'`).

### Channel SDK Specifics & Link Ingestion
- **Shopee v2 (`add_item` + `init_tier_variation`):** Requires uploading images to Shopee Media Space (`v2.media_space.upload_image`) for `image_id_list`, resolving leaf `category_id`, mapping valid `attribute_id`/`value_id` pairs, and attaching `logistic_info` + `weight`/`dimension`.
- **Link Ingestion Rules:**
  - Links matching a connected shop ID -> parse ID and fetch full metadata via channel SDK.
  - Public web/brand links -> light HTTP fetch + HTML/JSON-LD extraction.
  - Anti-bot competitor Shopee/TikTok links -> inform user and accept pasted text/screenshots in chat (browser extension deferred post-MVP).

## Testing Decisions

- **Testing Strategy (Highest Seam Possible):** Test external behavior through NestJS controller/service boundaries and Adapter ports rather than internal helper implementation details.
- **Key Modules to Test:**
  - `CanonicalProduct` -> `ChannelAdapter` payload transformers (Shopee, TikTok, YouTube): unit tests using mocked SDK clients verifying mandatory fields, category/attribute mapping, and error normalization.
  - `ai-agent` skill/context flow: integration tests with mocked LLM structured outputs verifying `ProductContext` persistence, `MediaAsset` draft lifecycle, and `PublishJob` state transitions (`draft` -> `pending_approval` -> `queued` -> `published`/`failed`).
  - `td-api` Auth/Validation/ExceptionFilter seams: Supertest e2e tests matching existing `test/jest-e2e.json` setup.
- **Prior Art:** `td-api` already includes Jest + Supertest configuration in `test/jest-e2e.json`.

## Out of Scope

- Instagram Graph API live publishing (deferred to immediately after MVP once Meta App Review & Business account linking are ready; adapter interface is included).
- Automated scraping of third-party/competitor Shopee or TikTok URLs via headless browsers, proxies, or paid scraping APIs.
- Building a Chrome browser extension for one-click competitor product capture (deferred post-MVP).
- In-dashboard WYSIWYG editor for editing `SKILL.md` files (skills are managed as files in version control during MVP).
- Automated publishing without human Preview & Confirm approval.

## Further Notes

- **Phase Sequencing:**
  - **Phase 1:** `td-api` core hardening (`nestjs-best-practices`), `products` rewrite, `channel_accounts` OAuth, and `td-erp` Next.js + `shadcn/ui` shell.
  - **Phase 2:** Taxonomy sync, Cloudflare R2 + BullMQ media/job infrastructure, and `td-web` sync.
  - **Phase 3:** Shopee, TikTok Shop, and YouTube adapters + Preview UI.
  - **Phase 4:** `ai-agent` (`product-direction` skill + Gemini structured fill) + Hyperframes draft streaming.
  - **Phase 5:** Order analytics snapshots, Instagram adapter, and optional internal Chrome extension.
