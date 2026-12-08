# Graph Report - td-shop-app  (2026-12-08)

## Corpus Check
- 287 files · ~92,709 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 4, .css 3, .ico 2)

## Summary
- 902 nodes · 1521 edges · 81 communities (55 shown, 26 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 32 edges (avg confidence: 0.85)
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

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 29 edges
2. `AppSidebar()` - 22 edges
3. `User` - 19 edges
4. `UsersService` - 19 edges
5. `compilerOptions` - 19 edges
6. `scripts` - 18 edges
7. `cn` - 17 edges
8. `LoginPage()` - 16 edges
9. `compilerOptions` - 16 edges
10. `compilerOptions` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Permission` --references--> `Role`  [EXTRACTED]
  td-api/src/permissions/entities/permission.entity.ts → td-api/src/roles/entities/role.entity.ts
- `Permission` --references--> `User`  [EXTRACTED]
  td-api/src/permissions/entities/permission.entity.ts → td-api/src/users/entities/user.entity.ts
- `Role` --references--> `User`  [EXTRACTED]
  td-api/src/roles/entities/role.entity.ts → td-api/src/users/entities/user.entity.ts
- `RootLayout()` --calls--> `AuthProvider()`  [EXTRACTED]
  td-erp/app/layout.tsx → td-erp/lib/auth-context.tsx
- `LoginPage()` --calls--> `Button()`  [EXTRACTED]
  td-erp/app/login/page.tsx → td-erp/components/ui/button.tsx

## Import Cycles
- 2-file cycle: `td-api/src/permissions/entities/permission.entity.ts -> td-api/src/roles/entities/role.entity.ts -> td-api/src/permissions/entities/permission.entity.ts`
- 2-file cycle: `td-api/src/roles/entities/role.entity.ts -> td-api/src/users/entities/user.entity.ts -> td-api/src/roles/entities/role.entity.ts`
- 3-file cycle: `td-api/src/permissions/entities/permission.entity.ts -> td-api/src/users/entities/user.entity.ts -> td-api/src/roles/entities/role.entity.ts -> td-api/src/permissions/entities/permission.entity.ts`

## Communities (81 total, 26 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (13): @nestjs/typeorm, AppController, AppModule, AppService, AuthModule, CreatePermissionDto, UpdatePermissionDto, PermissionsController (+5 more)

### Community 1 - "Community 1"
Cohesion: 0.11
Nodes (22): @base-ui/react, DashboardShell(), FieldSeparator(), Input(), Separator(), SidebarContext, SidebarContextProps, SidebarInput() (+14 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (18): AppSidebar(), NAV_GROUPS, Avatar(), AvatarFallback(), DropdownMenu(), DropdownMenuContent(), DropdownMenuGroup(), DropdownMenuItem() (+10 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (31): bcryptjs, class-transformer, cookie-parser, mysql2, @nestjs/mapped-types, @nestjs/throttler, passport, passport-local (+23 more)

### Community 4 - "Community 4"
Cohesion: 0.11
Nodes (19): lenis, matter-js, nextConfig, geistMono, geistSans, metadata, RootLayout(), Home() (+11 more)

### Community 5 - "Community 5"
Cohesion: 0.14
Nodes (4): CreateProductDto, UpdateProductDto, ProductsController, ProductsService

### Community 6 - "Community 6"
Cohesion: 0.14
Nodes (4): CreateRoleDto, UpdateRoleDto, RolesController, RolesService

### Community 7 - "Community 7"
Cohesion: 0.21
Nodes (15): LoginPage(), DashboardHomePage(), ROADMAP_CARDS, Alert(), AlertDescription(), AlertTitle(), alertVariants, Card() (+7 more)

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (23): eslint-config-prettier, jest, @nestjs/schematics, supertest, ts-node, tsconfig-paths, @types/passport-jwt, @typescript-eslint/eslint-plugin (+15 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (22): @tailwindcss/postcss, devDependencies, eslint@^9, eslint-config-next@15.5.2, tailwindcss@^4, @tailwindcss/postcss@^4, tw-animate-css@^1.3.7, @types/node@^20 (+14 more)

### Community 10 - "Community 10"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "Community 11"
Cohesion: 0.13
Nodes (20): @tailwindcss/turbopack, devDependencies, eslint@^10, eslint-config-next@16.5.1, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, @types/node@^20, @types/react@^19 (+12 more)

### Community 12 - "Community 12"
Cohesion: 0.10
Nodes (19): compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames (+11 more)

### Community 13 - "Community 13"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 14 - "Community 14"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 15 - "Community 15"
Cohesion: 0.11
Nodes (18): scripts, build, dev, format, lint, migration:generate, migration:revert, migration:run (+10 more)

### Community 16 - "Community 16"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 17 - "Community 17"
Cohesion: 0.16
Nodes (5): @nestjs/jwt, AuthController, LocalAuthGuard, Public(), SkipCheckPermission()

### Community 18 - "Community 18"
Cohesion: 0.15
Nodes (6): cn, Badge(), badgeVariants, Field(), fieldVariants, Label()

### Community 19 - "Community 19"
Cohesion: 0.19
Nodes (14): ApiClientError, ApiEnvelope, ApiErrorEnvelope, apiFetch(), AuthUser, DEFAULT_LOCALE, loginRequest(), LoginResponse (+6 more)

### Community 20 - "Community 20"
Cohesion: 0.24
Nodes (5): class-validator, PaginateAndSort(), CreateUserDto, QueryUserDto, UpdateUserDto

### Community 21 - "Community 21"
Cohesion: 0.12
Nodes (15): eslint-plugin-prettier, @nestjs/platform-express, @nestjs/testing, @swc/core, ts-loader, author, @nestjs/platform-express@^12.6.3, eslint-plugin-prettier@^4.2.1 (+7 more)

### Community 22 - "Community 22"
Cohesion: 0.12
Nodes (16): framer-motion, @types/matter-js, dependencies, class-variance-authority@^0.7.1, framer-motion@^12.23.12, lucide-react@^0.542.0, matter-js@^0.20.0, next@15.5.2 (+8 more)

### Community 23 - "Community 23"
Cohesion: 0.23
Nodes (6): ms, @nestjs/config, @nestjs/passport, JwtStrategy, LocalStrategy, IUser

### Community 24 - "Community 24"
Cohesion: 0.13
Nodes (15): shadcn, dependencies, @base-ui/react@^1.9.0, cn@^0.5.2, lucide-react@^1.89.0, next@16.5.1, react@19.3.1, react-dom@19.3.1 (+7 more)

### Community 25 - "Community 25"
Cohesion: 0.18
Nodes (3): typeorm, typeorm@^0.3.17, Role

### Community 26 - "Community 26"
Cohesion: 0.22
Nodes (10): Button(), buttonVariants, Sheet(), SheetContent(), SheetDescription(), SheetHeader(), SheetOverlay(), SheetPortal() (+2 more)

### Community 27 - "Community 27"
Cohesion: 0.18
Nodes (5): @nestjs/swagger, JwtAuthGuard, AllExceptionsFilter, TransformInterceptor, bootstrap()

### Community 28 - "Community 28"
Cohesion: 0.16
Nodes (3): ResponseMessage(), User, UsersController

### Community 29 - "Community 29"
Cohesion: 0.29
Nodes (9): @nestjs/common, @nestjs/core, passport-jwt, rxjs, passport-jwt@^4.0.1, Response, IS_PUBLIC_KEY, IS_PUBLIC_PERMISSION (+1 more)

### Community 30 - "Community 30"
Cohesion: 0.19
Nodes (10): next-themes, sonner, geistMono, geistSans, metadata, RootLayout(), Toaster(), TooltipProvider() (+2 more)

### Community 32 - "Community 32"
Cohesion: 0.25
Nodes (6): ColorPair(), contrast(), luminance(), toHex(), toRgb(), defaultStates

### Community 34 - "Community 34"
Cohesion: 0.22
Nodes (6): @eslint/eslintrc, compat, __dirname, eslintConfig, __filename, @eslint/eslintrc@^3

### Community 35 - "Community 35"
Cohesion: 0.31
Nodes (5): DEFAULT_LOCALE, MESSAGES, resolveLocale(), SupportedLocale, translateMessage()

### Community 36 - "Community 36"
Cohesion: 0.22
Nodes (9): jest, collectCoverageFrom, coverageDirectory, moduleFileExtensions, rootDir, testEnvironment, testRegex, transform (+1 more)

### Community 39 - "Community 39"
Cohesion: 0.25
Nodes (6): components, missing, source, [uiArg, ...roots], uiDir, walk()

### Community 41 - "Community 41"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 42 - "Community 42"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 43 - "Community 43"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 44 - "Community 44"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 45 - "Community 45"
Cohesion: 0.33
Nodes (5): interface, display_name, icon_large, icon_small, short_description

### Community 46 - "Community 46"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 47 - "Community 47"
Cohesion: 0.33
Nodes (5): interface, display_name, short_description, policy, allow_implicit_invocation

### Community 48 - "Community 48"
Cohesion: 0.33
Nodes (4): clsx, tailwind-merge, clsx@^2.1.1, tailwind-merge@^3.3.1

### Community 49 - "Community 49"
Cohesion: 0.33
Nodes (4): unplugin-swc, vitest, unplugin-swc@^2.0.0, vitest@^5.1.2

### Community 50 - "Community 50"
Cohesion: 0.33
Nodes (5): collection, compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 52 - "Community 52"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 53 - "Community 53"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 54 - "Community 54"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 55 - "Community 55"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 56 - "Community 56"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 57 - "Community 57"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 58 - "Community 58"
Cohesion: 0.50
Nodes (3): interface, display_name, short_description

### Community 60 - "Community 60"
Cohesion: 0.50
Nodes (3): dotenv, dotenv@^16.4.7, AppDataSource

### Community 62 - "Community 62"
Cohesion: 0.50
Nodes (3): ./tsconfig.json, exclude, extends

## Knowledge Gaps
- **1 isolated node(s):** `./tsconfig.json`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 349 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `Community 29` to `Community 0`, `Community 3`, `Community 35`, `Community 5`, `Community 6`, `Community 17`, `Community 20`, `Community 21`, `Community 23`, `Community 27`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **What connects `./tsconfig.json` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06386066763425254 - nodes in this community are weakly interconnected._
- **Why does `lenis` connect `Community 4` to `Community 9`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.11260504201680673 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `Community 15` to `Community 21`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09747899159663866 - nodes in this community are weakly interconnected._