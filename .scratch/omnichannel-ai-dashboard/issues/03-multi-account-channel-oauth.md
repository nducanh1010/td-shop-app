# 03: Multi-Account Channel OAuth & Token Refresh (Shopee, TikTok, YouTube)

**What to build:** Build the `channel_accounts` domain in `td-api` supporting multiple shops/accounts per platform (Shopee, TikTok Shop, YouTube), encrypted OAuth token storage, automated background token refresh, and a Connected Channels management page in `td-erp`.

**Blocked by:** 01: `td-api` Core Hardening & `td-erp` Next.js + `shadcn/ui` Shell with Auth

**Status:** done

- [x] `channel_accounts` table supports multiple accounts per `channel_type` with encrypted access/refresh tokens and expiration timestamps
- [x] Operator can initiate OAuth2 connection flows for Shopee, TikTok Shop, and YouTube from `td-erp` and handle callbacks cleanly
- [x] Scheduled background job refreshes expiring tokens automatically before publish/sync jobs fail
- [x] `td-erp` displays all connected shops/channels with live connection status, token health, and disconnect/reconnect actions
- [x] Unit tests verify token encryption/decryption and refresh scheduling behavior with mocked OAuth providers
