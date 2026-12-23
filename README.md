# AoaKhareedLou

A multi-tenant online-store platform for sellers in Pakistan: a seller signs up, builds a store, takes orders (cash on delivery, card, point of sale) and is billed by plan. The platform owner runs it from an admin console. A pnpm + turbo monorepo on Node 22 or newer with pnpm 9. The npm scope is still `@markaz/*`.

Deploy step by step, environment variables and runbooks: [SETUP.md](SETUP.md). How it fits together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); every route: [docs/ROUTE_MAP.md](docs/ROUTE_MAP.md); who may do what: [docs/CAPABILITY_MAP.md](docs/CAPABILITY_MAP.md). Documents: [docs/](docs/README.md).

## Apps

| Folder | Package | Port | What it is |
| --- | --- | --- | --- |
| [apps/storefront](apps/storefront/README.md) | `@markaz/storefront` | 3000 | Marketing website and every seller's store |
| [apps/seller/frontend](apps/seller/frontend/README.md) | `@markaz/seller-portal` | 3002 | Seller dashboard and point of sale |
| [apps/seller/backend](apps/seller/backend/README.md) | `@markaz/seller-backend` | 4001 | Seller and storefront API |
| [apps/admin/backend](apps/admin/backend/README.md) | `@markaz/admin-backend-next` | 4010 | Platform API |
| [apps/admin/frontend](apps/admin/frontend/README.md) | `@markaz/admin-frontend` | 4020 | Admin console |
| [apps/seller/mobile](apps/seller/mobile/README.md) | `@markaz/seller-mobile` | Expo | Android app for sellers |
| [apps/admin/mobile](apps/admin/mobile/README.md) | `@markaz/admin-mobile` | Expo | Android app for admins |
| [apps/theme-lab](apps/theme-lab/README.md) | `@markaz/theme-lab` | 3100 | Local-only theme workbench, never deployed |

The mobile API is off unless a backend has `MOBILE_API_ENABLED=true`.

## Packages and themes

| Folder | What it is |
| --- | --- |
| [packages/api-compat](packages/api-compat/README.md) | List envelope and `where` query helpers |
| [packages/auth](packages/auth/README.md) | Passwords, sessions, roles, rate limits, account flows |
| [packages/billing](packages/billing/README.md) | Stripe client, webhooks, commission |
| [packages/contracts](packages/contracts/README.md) | Request and response schemas, shared types, the brand name |
| [packages/core](packages/core/README.md) | Older cart, currency and WhatsApp helpers (no importers) |
| [packages/db-schemas](packages/db-schemas/README.md) | Mongoose models |
| [packages/design-system](packages/design-system/README.md) | Empty placeholder (no importers) |
| [packages/design-tokens](packages/design-tokens/README.md) | Platform accents, fonts, motion, website themes |
| [packages/mobile-kit](packages/mobile-kit/README.md) | Code the two Android apps share |
| [packages/notifications](packages/notifications/README.md) | E-mail providers, templates, outbox, push |
| [packages/platform-kit](packages/platform-kit/README.md) | Platform rules: access, reserved slugs, theme manifest, cache tags |
| [packages/web-query](packages/web-query/README.md) | The data cache of the two portals: keys, stale times, invalidation |
| [packages/storefront-data](packages/storefront-data/README.md) | The data layer storefront themes read |
| [packages/storefront-theme-kit](packages/storefront-theme-kit/README.md) | The contract a theme implements |
| [packages/sync-core](packages/sync-core/README.md) | Outbox sync between the admin and seller sides |
| [themes/stiletto](themes/stiletto/README.md), [milli](themes/milli/README.md), [rang](themes/rang/README.md), [noor](themes/noor/README.md) | The four store themes (Stiletto is the default) |

## Run locally on a throwaway database

Use only `sprint-15-prompts/tools/dev-throwaway.mjs`. It reads the database address from `verify/env.txt`, refuses anything that is not a local database with `throwaway` in its name, and overrides each app's own `.env` so real mail, Stripe and database settings are not used. Both folders are kept out of git, so a fresh clone does not have them, and the script holds this PC's repository path.

One app per terminal (`dev` is the default; `build` and `start` also work):

```bash
node sprint-15-prompts/tools/dev-throwaway.mjs seller-backend
node sprint-15-prompts/tools/dev-throwaway.mjs seller-portal
node sprint-15-prompts/tools/dev-throwaway.mjs storefront
node sprint-15-prompts/tools/dev-throwaway.mjs admin-backend
node sprint-15-prompts/tools/dev-throwaway.mjs admin-frontend
```

A test admin, and any other script with the same environment:

```bash
node sprint-15-prompts/tools/dev-throwaway.mjs make-admin
node sprint-15-prompts/tools/dev-throwaway.mjs run . pnpm ensure:indexes
```

The PC has 8 GB: run only the servers you need.

## Checks

```bash
pnpm type-check:all
pnpm lint
pnpm test
pnpm check:env
pnpm check:claims
pnpm check:brand
pnpm check:tokens
pnpm check:contrast
pnpm check:page-wrappers
pnpm check:motion
```

Builds on this PC go through the same script, one app at a time (`node sprint-15-prompts/tools/dev-throwaway.mjs <app> build`); the storefront build needs the seller backend running. The Theme Lab builds with `pnpm --filter @markaz/theme-lab build`. CI builds with placeholder values.

Tests use stubbed models and need no database. The storefront also has `check:flat`, `check:classes` and `check:contrast` of its own (`pnpm --filter @markaz/storefront check:flat`). CI (`.github/workflows/ci.yml`) runs on pull requests and on pushes to `main`.

## How a theme is registered

A theme is a package in `themes/<slug>`. It must have an entry in the manifest `packages/platform-kit/src/themes/manifest.ts`, and then appear in six places:

1. `apps/storefront/lib/themes.ts`, `LOADERS`
2. `apps/storefront/components/themed-state.tsx`, `STATES`
3. `apps/storefront/lib/theme-fonts.ts`, `themeFonts`
4. `apps/storefront/next.config.mjs`, `transpilePackages`
5. `apps/storefront/package.json`, dependencies
6. `THEME_APPEARANCE` in `packages/contracts/src/theme-config.ts`

`packages/storefront-data/test/theme-registration.check.ts` fails when one is missing. The Theme Lab also lists themes in `apps/theme-lab/lib/themes.ts` and `lib/theme-slugs.ts`. Rules for a theme: [docs/themes/THEME_STANDARD.md](docs/themes/THEME_STANDARD.md).
