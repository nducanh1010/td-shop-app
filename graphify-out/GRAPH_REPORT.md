# Graph Report - td-shop-app  (2026-12-08)

## Corpus Check
- 321 files · ~105,330 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 4, .css 3, .ico 2)

## Summary
- 1209 nodes · 2455 edges · 87 communities (59 shown, 28 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 52 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 75
- Community 76
- Community 77
- Community 78
- Community 79
- Community 80
- Community 81

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 42 edges
2. `ChannelsPage()` - 41 edges
3. `ProductsPage()` - 40 edges
4. `ChannelType` - 26 edges
5. `ChannelAccount` - 22 edges
6. `Product` - 22 edges
7. `AppSidebar()` - 22 edges
8. `typeorm` - 21 edges
9. `CreateProductDto` - 21 edges
10. `cn` - 21 edges

## Surprising Connections (you probably didn't know these)
- `SidebarInput()` --calls--> `Input()`  [EXTRACTED]
  td-erp/components/ui/sidebar.tsx → td-erp/components/ui/input.tsx
- `SidebarMenuSkeleton()` --calls--> `Skeleton()`  [EXTRACTED]
  td-erp/components/ui/sidebar.tsx → td-erp/components/ui/skeleton.tsx
- `AuthController` --references--> `SkipCheckPermission()`  [EXTRACTED]
  td-api/src/auth/auth.controller.ts → td-api/src/decorator/customize.ts
- `ChannelListing` --references--> `ChannelType`  [EXTRACTED]
  td-api/src/channels/entities/channel-listing.entity.ts → td-api/src/channels/entities/channel-account.entity.ts
- `ChannelTaxonomyCache` --references--> `ChannelType`  [EXTRACTED]
  td-api/src/channels/entities/channel-taxonomy-cache.entity.ts → td-api/src/channels/entities/channel-account.entity.ts

## Import Cycles
- 2-file cycle: `td-api/src/products/entities/product-variant.entity.ts -> td-api/src/products/entities/product.entity.ts -> td-api/src/products/entities/product-variant.entity.ts`
- 2-file cycle: `td-api/src/permissions/entities/permission.entity.ts -> td-api/src/roles/entities/role.entity.ts -> td-api/src/permissions/entities/permission.entity.ts`
- 2-file cycle: `td-api/src/roles/entities/role.entity.ts -> td-api/src/users/entities/user.entity.ts -> td-api/src/roles/entities/role.entity.ts`
- 3-file cycle: `td-api/src/permissions/entities/permission.entity.ts -> td-api/src/users/entities/user.entity.ts -> td-api/src/roles/entities/role.entity.ts -> td-api/src/permissions/entities/permission.entity.ts`

## Communities (87 total, 28 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (38): AppSidebar(), NAV_GROUPS, Avatar(), AvatarFallback(), DropdownMenu(), DropdownMenuContent(), DropdownMenuGroup(), DropdownMenuItem() (+30 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (54): eslint-config-prettier, eslint-plugin-prettier, jest, @nestjs/cli, @nestjs/schematics, prettier, source-map-support, @swc/core (+46 more)

### Community 2 - "Community 2"
Cohesion: 0.11
Nodes (27): EMPTY_VARIANT, ProductsPage(), handleDelete(), handleImageUpload(), handleSave(), Button(), buttonVariants, Dialog() (+19 more)

### Community 3 - "Community 3"
Cohesion: 0.05
Nodes (37): bcryptjs, class-transformer, cookie-parser, dotenv, mysql2, @nestjs/mapped-types, @nestjs/platform-express, @nestjs/swagger (+29 more)

### Community 4 - "Community 4"
Cohesion: 0.13
Nodes (16): @nestjs/core, @nestjs/passport, @nestjs/testing, passport-jwt, rxjs, supertest, rxjs@^7.8.1, JwtAuthGuard (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.13
Nodes (4): ChannelSyncProcessor, ChannelSyncService, ChannelsController, SkipCheckPermission()

### Community 6 - "Community 6"
Cohesion: 0.13
Nodes (5): CreatePermissionDto, UpdatePermissionDto, PermissionsController, PermissionsModule, PermissionsService

### Community 7 - "Community 7"
Cohesion: 0.13
Nodes (5): CreateRoleDto, UpdateRoleDto, RolesController, RolesModule, RolesService

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (19): matter-js, geistMono, geistSans, metadata, RootLayout(), Home(), FooterContent(), Nav() (+11 more)

### Community 9 - "Community 9"
Cohesion: 0.18
Nodes (23): ChannelsPage(), handleDisconnect(), handleImportListings(), handleRefresh(), handleStartOAuth(), handleSyncTaxonomy(), SUPPORTED_CHANNELS, Table() (+15 more)

### Community 10 - "Community 10"
Cohesion: 0.15
Nodes (12): cn, LoginPage(), Alert(), AlertDescription(), AlertTitle(), alertVariants, Field(), FieldGroup() (+4 more)

### Community 11 - "Community 11"
Cohesion: 0.15
Nodes (8): ms, @nestjs/config, @nestjs/jwt, AuthService, LocalAuthGuard, JwtStrategy, LocalStrategy, IUser

### Community 12 - "Community 12"
Cohesion: 0.12
Nodes (10): @nestjs/common, @nestjs/throttler, @nestjs/typeorm, @nestjs/throttler@^6.8.0, AppController, AppModule, AppService, AuthModule (+2 more)

### Community 13 - "Community 13"
Cohesion: 0.13
Nodes (10): ChannelSyncPort, RemoteLegacyListing, RemoteTaxonomyItem, DefaultChannelSyncAdapter, ChannelAccount, TaxonomyItemType, ATTRIBUTE, CATEGORY (+2 more)

### Community 14 - "Community 14"
Cohesion: 0.26
Nodes (10): bullmq, @nestjs/bullmq, typeorm, CHANNEL_SYNC_PORT, CHANNEL_SYNC_QUEUE, ChannelAccountStatus, CONNECTED, DISCONNECTED (+2 more)

### Community 15 - "Community 15"
Cohesion: 0.12
Nodes (22): @tailwindcss/postcss, devDependencies, eslint@^9, eslint-config-next@15.5.2, tailwindcss@^4, @tailwindcss/postcss@^4, tw-animate-css@^1.3.7, @types/node@^20 (+14 more)

### Community 17 - "Community 17"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 18 - "Community 18"
Cohesion: 0.13
Nodes (20): @tailwindcss/turbopack, devDependencies, eslint@^10, eslint-config-next@16.5.1, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, @types/node@^20, @types/react@^19 (+12 more)

### Community 20 - "Community 20"
Cohesion: 0.23
Nodes (15): sonner, ChannelOAuthCallbackPage(), OAuthCallbackHandler(), exchange(), handleSandboxConnect(), DashboardHomePage(), ROADMAP_CARDS, Card() (+7 more)

### Community 21 - "Community 21"
Cohesion: 0.12
Nodes (3): ResponseMessage(), User, UsersController

### Community 22 - "Community 22"
Cohesion: 0.10
Nodes (19): compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames (+11 more)

### Community 23 - "Community 23"
Cohesion: 0.18
Nodes (3): ChannelsService, ChannelAccountPublicDto, TokenCryptoService

### Community 24 - "Community 24"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 25 - "Community 25"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 27 - "Community 27"
Cohesion: 0.16
Nodes (11): @base-ui/react, DashboardShell(), FieldSeparator(), Separator(), SidebarInset(), SidebarProvider(), SidebarSeparator(), SidebarTrigger() (+3 more)

### Community 28 - "Community 28"
Cohesion: 0.11
Nodes (18): scripts, build, dev, format, lint, migration:generate, migration:revert, migration:run (+10 more)

### Community 29 - "Community 29"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 30 - "Community 30"
Cohesion: 0.19
Nodes (3): CreateProductDto, CreateProductVariantDto, PresignUploadDto

### Community 31 - "Community 31"
Cohesion: 0.22
Nodes (6): class-validator, class-validator@^0.14.0, PaginateAndSort(), CreateUserDto, QueryUserDto, UpdateUserDto

### Community 32 - "Community 32"
Cohesion: 0.18
Nodes (8): DefaultOAuthProvider, ChannelType, INSTAGRAM, SHOPEE, TIKTOK, YOUTUBE, OAuthProviderPort, OAuthTokenBundle

### Community 33 - "Community 33"
Cohesion: 0.12
Nodes (16): framer-motion, lenis, @types/matter-js, dependencies, class-variance-authority@^0.7.1, framer-motion@^12.23.12, lenis@^1.3.11, matter-js@^0.20.0 (+8 more)

### Community 34 - "Community 34"
Cohesion: 0.12
Nodes (16): shadcn, dependencies, @base-ui/react@^1.9.0, class-variance-authority@^0.7.1, cn@^0.5.2, lucide-react@^1.89.0, next@16.5.1, react@19.3.1 (+8 more)

### Community 35 - "Community 35"
Cohesion: 0.18
Nodes (13): ApiClientError, ApiEnvelope, ApiErrorEnvelope, AuthUser, DEFAULT_LOCALE, loginRequest(), LoginResponse, refreshSessionRequest() (+5 more)

### Community 36 - "Community 36"
Cohesion: 0.25
Nodes (6): UpdateProductDto, ProductCondition, NEW, USED, ProductsModule, StorageModule

### Community 37 - "Community 37"
Cohesion: 0.14
Nodes (10): components, missing, source, [uiArg, ...roots], uiDir, walk(), unplugin-swc, vitest (+2 more)

### Community 42 - "Community 42"
Cohesion: 0.25
Nodes (6): ColorPair(), contrast(), luminance(), toHex(), toRgb(), defaultStates

### Community 43 - "Community 43"
Cohesion: 0.24
Nodes (8): next-themes, geistMono, geistSans, metadata, RootLayout(), Toaster(), TooltipProvider(), next-themes@^0.4.6

### Community 46 - "Community 46"
Cohesion: 0.22
Nodes (6): @eslint/eslintrc, compat, __dirname, eslintConfig, __filename, @eslint/eslintrc@^3

### Community 47 - "Community 47"
Cohesion: 0.22
Nodes (9): jest, collectCoverageFrom, coverageDirectory, moduleFileExtensions, rootDir, testEnvironment, testRegex, transform (+1 more)

### Community 49 - "Community 49"
Cohesion: 0.25
Nodes (6): @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, @aws-sdk/client-s3@^3.1186.0, @aws-sdk/s3-request-presigner@^3.1186.0, ALLOWED_CONTENT_TYPES, PresignedUploadResult

### Community 50 - "Community 50"
Cohesion: 0.36
Nodes (5): DEFAULT_LOCALE, MESSAGES, resolveLocale(), SupportedLocale, translateMessage()

### Community 52 - "Community 52"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 53 - "Community 53"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 54 - "Community 54"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 55 - "Community 55"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 56 - "Community 56"
Cohesion: 0.33
Nodes (5): interface, display_name, icon_large, icon_small, short_description

### Community 57 - "Community 57"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 58 - "Community 58"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 59 - "Community 59"
Cohesion: 0.33
Nodes (4): clsx, tailwind-merge, clsx@^2.1.1, tailwind-merge@^3.3.1

### Community 60 - "Community 60"
Cohesion: 0.33
Nodes (5): collection, compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 61 - "Community 61"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 62 - "Community 62"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 63 - "Community 63"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 64 - "Community 64"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 65 - "Community 65"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 66 - "Community 66"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 67 - "Community 67"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 70 - "Community 70"
Cohesion: 0.50
Nodes (3): ./tsconfig.json, exclude, extends

### Community 71 - "Community 71"
Cohesion: 0.50
Nodes (4): ChannelListingStatus, DRAFT, FAILED, PUBLISHED

## Knowledge Gaps
- **17 isolated node(s):** `SHOPEE`, `TIKTOK`, `YOUTUBE`, `INSTAGRAM`, `CONNECTED` (+12 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 460 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `Community 12` to `Community 1`, `Community 3`, `Community 4`, `Community 36`, `Community 6`, `Community 7`, `Community 11`, `Community 13`, `Community 14`, `Community 49`, `Community 50`, `Community 31`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._
- **What connects `SHOPEE`, `TIKTOK`, `YOUTUBE` to the rest of the system?**
  _17 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05608322026232474 - nodes in this community are weakly interconnected._
- **Why does `typeorm` connect `Community 14` to `Community 1`, `Community 3`, `Community 36`, `Community 4`, `Community 72`, `Community 73`, `Community 74`, `Community 16`, `Community 31`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05185185185185185 - nodes in this community are weakly interconnected._
- **Why does `@nestjs/typeorm` connect `Community 12` to `Community 1`, `Community 3`, `Community 36`, `Community 4`, `Community 6`, `Community 7`, `Community 14`, `Community 31`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.10931174089068826 - nodes in this community are weakly interconnected._