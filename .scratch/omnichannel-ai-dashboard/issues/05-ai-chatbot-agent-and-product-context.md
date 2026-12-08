# 05: AI Chatbot Agent + `product-direction` Skill + Context Store

**What to build:** Implement the embedded `ai-agent` module in `td-api` using Vercel AI SDK with paid Gemini (Vision + Structured Output + SSE streaming) and a model-agnostic `SKILL.md` runtime wrapper. Run the `product-direction` workflow from uploaded images, pasted text, public web URLs, or own-shop SDK links to build a reusable `ProductContext` and populate a `CanonicalProduct` draft inside an interactive `td-erp` Chat Drawer.

**Blocked by:**
- 02: Canonical Product + Variant + Cloudflare R2 + `td-web` Sync
- 04: Taxonomy Cache Sync & Legacy Listings Import (Shopee & TikTok)

**Status:** ready-for-agent

- [ ] Skill runtime wrapper loads standard `SKILL.md` files without modifying upstream skill files and injects system tools (`fetch_public_url`, `fetch_own_channel_item`, `lookup_channel_taxonomy`, `save_product_context`)
- [ ] Link ingestion routes own-shop Shopee/TikTok URLs through the channel SDK, public web URLs through light HTTP/OpenGraph fetch, and prompts for pasted text/screenshots on anti-bot competitor links
- [ ] `product-direction` skill asks 2–3 clarifying questions (or infers from media) and persists a structured `ProductContext` (JSON + Markdown summary) on the product draft
- [ ] `td-erp` Chat Drawer supports image upload, link/text input, live SSE streaming, and one-click apply to the product draft form
- [ ] Integration tests with mocked LLM structured outputs verify `ProductContext` persistence and link-routing behavior
