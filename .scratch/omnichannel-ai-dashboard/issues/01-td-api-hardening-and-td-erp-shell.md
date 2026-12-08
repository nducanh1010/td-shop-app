# 01: `td-api` Core Hardening & `td-erp` Next.js + `shadcn/ui` Shell with Auth

**What to build:** Upgrade `td-api` NestJS packages to the latest stable version and harden the core according to `nestjs-best-practices` (global exception filter, rate limiting, `ValidationPipe` transform, `ParseIntPipe` param validation, migration-only DB mode for non-local environments). Delete the legacy Nuxt `td-erp` directory without creating a backup branch, and initialize the new `td-erp` Next.js App Router + `shadcn/ui` dashboard shell wired to `td-api` JWT authentication and RBAC.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] `td-api` NestJS core and ecosystem packages (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/config`, `@nestjs/typeorm`, `@nestjs/jwt`, `@nestjs/swagger`, `@nestjs/cli`) are upgraded to latest stable versions with all existing modules compiling and passing
- [x] `td-api` normalizes all HTTP and external errors through a global exception filter with `Accept-Language` localization (`vi` default, `en` supported)
- [x] `td-erp` sends `Accept-Language` (default `vi`) on auth and API requests
- [x] `td-api` enforces `ValidationPipe({ whitelist: true, transform: true })`, `ParseIntPipe`/UUID validation on route params, rate limiting via `ThrottlerModule`, and disables TypeORM `synchronize` outside local development
- [x] Legacy Nuxt `td-erp` is deleted directly (no backup branch/tag) and replaced by a new Next.js App Router + `shadcn/ui` dashboard matching `td-web` styling
- [x] Operator can log in on `td-erp` using existing `td-api` credentials and access protected routes according to RBAC permissions
- [x] Supertest e2e tests verify auth, validation, and normalized error responses
