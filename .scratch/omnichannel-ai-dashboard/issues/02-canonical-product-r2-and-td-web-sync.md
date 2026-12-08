# 02: Canonical Product + Variant + Cloudflare R2 + `td-web` Sync

**What to build:** Replace the empty `products` scaffold in `td-api` with a full `CanonicalProduct` and `ProductVariant` (SKU) domain model, centralized stock management, `publish_to_web` flag, and Cloudflare R2 presigned image upload. Build the Products List and Create/Edit UI in `td-erp` and wire `td-web` to display products marked `publish_to_web`.

**Blocked by:** 01: `td-api` Core Hardening & `td-erp` Next.js + `shadcn/ui` Shell with Auth

**Status:** done

- [x] `products` and `product_variants` MySQL tables and TypeORM migrations support multi-variant SKUs, pricing, stock, package weight/dimensions, `product_context` JSON, and `publish_to_web`
- [x] `td-api` issues Cloudflare R2 presigned upload URLs and serves product/variant CRUD endpoints with DTO validation
- [x] Operator can create, edit, search, and upload product images on `td-erp`
- [x] Storefront `td-web` fetches and renders products where `publish_to_web` is enabled
- [x] Integration/e2e tests verify product + variant creation, validation, and `publish_to_web` filtering
