# Architecture overview

AoaKhareedLou is "Shopify for Pakistan": a seller signs up, builds a store and takes orders; shoppers are the seller's customers. The platform owner runs it from an admin console.
This page is the map. How to deploy it: [../setup/SETUP.md](../setup/SETUP.md). Every route: [ROUTE_MAP.md](ROUTE_MAP.md). Who may do what: [CAPABILITY_MAP.md](CAPABILITY_MAP.md).

A pnpm 9 + turbo monorepo on Node 22 or newer: Next.js 15.5, React 19, Tailwind v4, Mongoose 8, zod 4. The npm scope is `@markaz/*` (an internal name, not the brand).

## Apps and ports

| App | Folder | Package | Port | Who uses it | Talks to |
| --- | --- | --- | --- | --- | --- |
| Storefront | `apps/storefront` | `@markaz/storefront` | 3000 | Shoppers (every store, on `<slug>.<root domain>` or the seller's own domain) and visitors of the marketing website | Seller backend |
| Seller portal | `apps/seller/frontend` | `@markaz/seller-portal` | 3002 | Sellers and their staff: dashboard and point of sale | Seller backend |
| Seller backend | `apps/seller/backend` | `@markaz/seller-backend` | 4001 | API of the seller portal, the storefront, the public API v1 and the seller app | Database, storefront (purge), admin backend (signed calls), Cloudinary, email, Stripe |
| Admin backend | `apps/admin/backend` | `@markaz/admin-backend-next` | 4010 | API of the admin console and the admin app | Database, seller backend (signed calls), storefront (purge), email, Stripe |
| Admin console | `apps/admin/frontend` | `@markaz/admin-frontend` | 4020 | The platform owner and admins | Admin backend (and the seller backend, only for the public platform theme) |
| Theme Lab | `apps/theme-lab` | `@markaz/theme-lab` | 3100 | Theme designers, local only, **never deployed** | Nothing (seeded fake data) |
| Seller app (V2) | `apps/seller/mobile` | `@markaz/seller-mobile` | Expo | Sellers on Android | Seller backend `/api/mobile/v1` |
| Admin app (V2) | `apps/admin/mobile` | `@markaz/admin-mobile` | Expo | Admins on Android | Admin backend `/api/admin/mobile/v1` |

The ports are set in each app's `dev` and `start` scripts (`package.json`); the storefront uses the Next.js default, 3000.

## Packages

| Package | What it holds | Used by |
| --- | --- | --- |
| `packages/contracts` | Request and response schemas (zod), shared types, money and tax rules, the brand name (`packages/contracts/src/brand.ts`), the Pakistan-day helper | Every app |
| `packages/auth` | Passwords, sessions, rate limits, account flows, the two capability matrices (`packages/auth/src/admin-levels.ts`, `packages/auth/src/seller-capabilities.ts`) | Both backends, both mobile apps |
| `packages/db-schemas` | The Mongoose models | Both backends, `scripts/` |
| `packages/platform-kit` | Platform rules: reserved slugs, theme manifest, content Markdown, page templates, the storefront cache-tag contract (`packages/platform-kit/src/revalidate/tags.ts`) | Backends, storefront, portals |
| `packages/storefront-data` | The data layer storefront themes read: remote transport to the seller backend, loaders, the mock transport of the Theme Lab | Storefront, Theme Lab, themes, admin console |
| `packages/storefront-theme-kit` | The contract a theme implements | Themes, storefront, Theme Lab |
| `packages/web-query` | The browser-side data cache of the two portals (TanStack Query, memory only) | Seller portal, admin console |
| `packages/notifications` | E-mail providers, templates, outbox, push | Backends, seller portal, storefront |
| `packages/billing` | Stripe client, webhooks, commission | Both backends |
| `packages/sync-core` | Signed outbox sync between the admin and seller sides | Both backends, auth |
| `packages/api-compat` | List envelope and `where` query helpers | Seller backend, seller portal |
| `packages/design-tokens` | Platform accents, fonts, motion, website themes, the contrast check | Apps |
| `packages/mobile-kit` | What the two Android apps share (V2) | Mobile apps only |
| `packages/core`, `packages/design-system` | Old code with **no importer** (carry-over CO-228: removal after launch) | Nobody |
| `themes/stiletto`, `milli`, `rang`, `noor` | The four store themes (Stiletto is the default) | Storefront, Theme Lab |

Import rules (checked by `pnpm check:boundaries`, part of `pnpm lint`): an app imports packages, never another app; a package never imports an app; the storefront never imports seller code. Exceptions are listed in `scripts/boundaries-allowlist.json`.

## Data flow

```
 shopper browser ──> storefront (3000) ──────────────┐            ┌──> Cloudinary (media)
                     server components and /api/storefront/*      │    e-mail (Resend or SMTP)
                                                     v            │    Stripe (V2 card, seller billing)
 seller browser  ──> seller portal (3002) ──> seller backend (4001) ─┤
                     /api/proxy/*, /api/dashboard/*      │   ^   │   └──> ONE MongoDB database
                                                     purge │   │ signed                  ^
                                                         v   │ calls                   │
 storefront /api/revalidate <──────────────────────────────┘   │                       │
                                                               v                       │
 admin browser   ──> admin console (4020) ──> admin backend (4010) ───────────────────┘
                     /api/*  (server side)
```

- **Browsers never call a backend directly.** Each web app has a server side (a backend-for-frontend): the storefront's server components and `/api/storefront/*` routes, the seller portal's `/api/proxy/*` and `/api/dashboard/*`, the admin console's `/api/*`. They forward the session cookie and a signed client address (`CLIENT_ADDRESS_SIGNING_SECRET`), so the backend's per-IP limits see the real browser.
- **One shared database.** `SELLER_MONGODB_URI` (seller backend) and `MONGODB_URI` (admin backend) point at the same database (D-087, D-098, D-105). Both backends use the same models, so the admin console reads the very documents a seller wrote. Indexes are not built at runtime: `scripts/ensure-indexes.mjs` builds them (SETUP step 3).
- **Admin backend to seller backend:** moderation and the internal calls of the console (accounts, store limits, payouts, subscription payments, orders, KPIs: `/api/internal/*` of the seller backend) are signed with `MODERATION_API_SECRET` (`apps/admin/backend/src/lib/seller-moderation-client.ts`). Governance and settings changes also travel through the sync outbox (`SYNC_KEY_ID_CURRENT` / `SYNC_SECRET_CURRENT`), drained every minute by the admin backend's `/api/internal/sync/drain`.
- **Seller backend to admin backend:** two internal calls through `ADMIN_BACKEND_API_URL`: the go-live notice (`src/lib/admin-go-live.ts`, signed with the sync secret) and the Stripe checkout bridge (V2, off).
- **Backends to storefront:** after every save shoppers can see, a purge `POST {STOREFRONT_URL}/api/revalidate` with the header `x-revalidate-secret: REVALIDATE_SECRET` (next section).
- **Money** is whole rupees. Orders are priced on the server only (`apps/seller/backend/src/lib/storefront/pricing.ts`); commission goes to the append-only `commissionEntries` ledger.
- **Scheduled jobs** call `/api/internal/*` routes with a cron secret (SETUP step 7).

### How a store is found

The storefront's `middleware.ts` turns the host into a store: `<slug>.<ROOT_DOMAIN>` or a verified custom domain is rewritten to `/tenant/<key>/...`; a host in `PLATFORM_HOSTNAMES` or the root domain itself is the marketing website. The store record comes from the seller backend (`/api/storefront/v1/stores/by-key/<key>`). A theme package draws the pages; the store's theme is read from its settings, an unknown theme falls back to Stiletto.

## The caching layer (Sprint 12)

Three layers, each with its own rule. Details and the settings to check after a deploy: SETUP step 6.

1. **Storefront server: the backend's catalogue reads** are kept in Next.js's data cache (`apps/storefront/lib/api/client.ts`), each under tags from the one tag map `packages/platform-kit/src/revalidate/tags.ts` (`store:<id>:static|settings|categories|products`, `store:<id>:product:<slug>`, `store-resolve:<key>`, `domain-resolve:<host>`, `public-plans`, `platform-banner`, `site-content`, `platform-theme` ...).
   - **Purge:** the seller backend (`src/lib/revalidate.ts`) and the admin backend (`src/lib/admin-storefront-purge.ts`) post the tags to the storefront's `/api/revalidate`, which accepts only tags matching `ALLOWED_TAG_PATTERNS` and only with the right secret. A purge drops the copy at once.
   - **Time window:** every kept read carries the header `x-mz-window: floor(now / 60 s)` (`CACHE_WINDOW_SECONDS`), so even a purge that never arrives leaves a change at most 60 seconds behind.
   - **Never kept:** the shopper's pages themselves (`private, no-store`), the cart quote, checkout, orders, tracking, returns and previews.
   - **Self-hosted clean-up:** the storefront deletes fetch-cache entries older than 30 minutes every 10 minutes (`apps/storefront/instrumentation.ts` starts `@markaz/platform-kit/fetch-cache-cleanup`; off on Vercel or with `FETCH_CACHE_CLEANUP=off`).
2. **Storefront server: in-process copies.** The platform banner (fresh 30 s, never used after 60 s, cleared by a `platform-banner` purge) and the marketing site's last good content copy (`SITE_CONTENT_CACHE_DIR`).
3. **Browser: the portals' query cache** (`packages/web-query`). Memory only; a write drops the store's (or the admin's) whole cache; cleared on sign-out, on another account's sign-in in any tab, on a store or role change. POS and checkout are never cached.

Money and stock never depend on a cache: the order is priced from the live catalogue, stock is taken with a conditional write, and a checkout may send `expectedTotal` (a different server total answers `409 PRICE_CHANGED`).

## What is V1 and what is V2

**V1 is the web platform** and is what launches (Sprint 16). Shoppers pay **cash on delivery only**.

| V1 (built, launching) | V2 (in the repository, switched off or not deployed) |
| --- | --- |
| Storefront, seller portal (with POS), seller backend, admin backend, admin console | The two Android apps `apps/seller/mobile`, `apps/admin/mobile` and `packages/mobile-kit` |
| Cash on delivery | The mobile API: `/api/mobile/v1/*` (seller backend) and `/api/admin/mobile/v1/*` (admin backend). Every route answers 404 unless `MOBILE_API_ENABLED=true` (default off) |
| Manual subscription payments (bank, JazzCash, Easypaisa) confirmed by an admin | Card checkout for shoppers (Stripe, behind `CARD_CHECKOUT_ENABLED`, default off) and payment gateways |
| The public read-only API v1 for store owners' tools (`/api/v1`, [api-v1.md](../api/api-v1.md)) | Stripe subscriptions (behind `SUBSCRIPTION_STRIPE_ENABLED`, default off) |
| The Theme Lab (local tool, never deployed) | iOS (not started) |

The mobile documents ([mobile-api-v1.md](../api/mobile-api-v1.md), [mobile-performance.md](../api/mobile-performance.md), SETUP "Mobile apps") describe V2. V2 code is kept working (its type checks and tests run in CI) but is not refactored in V1 sprints.

## Checks that keep the shape

| Check | Command | What it stops |
| --- | --- | --- |
| Type check, every workspace | `pnpm type-check:all` | Type errors |
| Tests, every workspace | `pnpm test` | Behaviour changes (tests use stubbed models, no database) |
| Lint | `pnpm lint` | Import boundaries (`check:boundaries`), helper exports from route files (`check:route-exports`), the 800-line warning (`check:size`), then each app's ESLint |
| Guards | `pnpm check:env`, `check:claims`, `check:brand`, `check:tokens`, `check:contrast`, `check:page-wrappers`, `check:motion` | Unlisted environment variables, unproven marketing claims, the old name, raw colours, contrast, page wrappers, motion |
| Route capabilities | `apps/seller/backend/test/route-capabilities.test.ts` | A seller backend route without an entry in the capability map |
| Theme registration | `packages/storefront-data/test/theme-registration.check.ts` | A theme missing in one of the six storefront places |
