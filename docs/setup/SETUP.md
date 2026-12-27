# AoaKhareedLou setup and deploy

A pnpm + turbo monorepo: five deployed Next.js apps, shared packages and four storefront themes. How the parts fit together: [docs/architecture/ARCHITECTURE.md](../architecture/ARCHITECTURE.md).
Every route: [docs/architecture/ROUTE_MAP.md](../architecture/ROUTE_MAP.md). Who may do what: [docs/architecture/CAPABILITY_MAP.md](../architecture/CAPABILITY_MAP.md).

| App | Folder | Package | Port |
| --- | --- | --- | --- |
| Storefront (shopper site, BFF, marketing website) | `apps/storefront` | `@markaz/storefront` | 3000 |
| Seller frontend (dashboard, point of sale) | `apps/seller/frontend` | `@markaz/seller-portal` | 3002 |
| Seller backend (API) | `apps/seller/backend` | `@markaz/seller-backend` | 4001 |
| Admin backend (API) | `apps/admin/backend` | `@markaz/admin-backend-next` | 4010 |
| Admin frontend (operator console) | `apps/admin/frontend` | `@markaz/admin-frontend` | 4020 |

Shared code is in `packages/*` (auth, contracts, db-schemas, billing, platform-kit, storefront-data, sync-core and others).
The four store themes are in `themes/`: Stiletto (the default), Milli, Rang and Noor. Sprint 11 (D-127) removed the three old themes; every theme is on every plan.
The Theme Lab (`apps/theme-lab`, port 3100) and the two Android apps (V2) are not deployed with the web platform.

**How this file is ordered.** Part A is the deploy, step by step, in the order a person does it. Part B is local development. Part C explains how each
feature works and what it needs; Part A links to it.

- Part A, deploy: [1. Accounts and services](#step-1-accounts-and-services) · [2. Environment variables](#step-2-environment-variables-per-app) · [3. Database and indexes](#step-3-database-and-indexes) · [4. Deploy the apps](#step-4-deploy-the-apps-in-this-order) · [5. First-deploy steps](#step-5-first-deploy-steps-once-per-database) · [6. Domains, STOREFRONT_URL and REVALIDATE_SECRET](#step-6-domains-storefront_url-and-revalidate_secret) · [7. Scheduled jobs](#step-7-scheduled-jobs) · [8. Check the deploy](#step-8-check-the-deploy)
- Part B, local: [Install](#install) · [Environment files](#environment-files) · [A throwaway database](#a-throwaway-database) · [Run](#run) · [package.json scripts that pointed to missing files](#packagejson-scripts-that-pointed-to-missing-files-ep-06us04)
- Part C, features: [Plans and subscriptions](#plans-and-subscriptions) · [Accounts](#accounts-sprint-4-ep-08) · [Content](#content-articles-and-pages-sprint-7) · [Store tax](#store-tax-sprint-8-s8-b1-d-118) · [Store team](#store-team-staff-roles-and-invites-sprint-8-s8-b2-d-118) · [Referrals and counters](#referrals-and-storefront-counters-sprint-8-s8-b5-and-s8-b6-d-118) · [Analytics](#analytics-and-reports-sprint-8-s8-b7-d-118) · [Themes](#themes-sprint-7-s7-b7) · [Custom domains](#custom-domain-runbook-sprint-7-s7-b6) · [Caching](#caching-what-is-kept-for-how-long-sprint-12-s12-b6) · [Backup and retention](#backup-and-retention-policy-sprint-6-ep-29) · [Name and brand](#the-platforms-name-and-brand-sprint-15-phase-7b) · [Theme Lab](#theme-lab-sprint-11-d-126-local-only-never-deployed) · [Mobile apps (V2)](#mobile-apps-v2-sprint-9-d-123-d-124)

---

# Part A. Deploy, step by step

## Step 1. Accounts and services

Open these before anything else. Nothing in the repository creates them.

| Service | What for | Needed for V1 launch |
| --- | --- | --- |
| **MongoDB** (Atlas or your own) | ONE database for both backends ([Step 3](#step-3-database-and-indexes)). Turn on backups ([Backup and retention](#backup-and-retention-policy-sprint-6-ep-29)). | yes |
| **A host for five Next.js apps** (the code assumes Vercel: `TRUSTED_PROXY_HOPS=1`, the domains API, the cron in `apps/admin/backend/vercel.json`) | One project per app: storefront, seller frontend, seller backend, admin backend, admin frontend. **Never** a project for `apps/theme-lab`. | yes |
| **A domain** and its DNS | The platform host, the store subdomains `<slug>.<root domain>`, the portals and the backends ([Step 6](#step-6-domains-storefront_url-and-revalidate_secret)). The real domain is still an owner TODO (CO-210). | yes |
| **Cloudinary** | Product and store pictures, site-content pictures (`CLOUDINARY_*` on both backends). | yes |
| **E-mail: Resend or an SMTP server**, with a sender domain verified there | Verification, password reset, order and subscription e-mails, broadcasts (`EMAIL_PROVIDER`, `EMAIL_FROM`). | yes |
| **A scheduler** (Vercel Cron, cron-job.org, GitHub Actions schedule, a server cron) | The jobs of [Step 7](#step-7-scheduled-jobs). | yes |
| Stripe | Only card checkout for shoppers and Stripe subscriptions, both **off** in V1 (`CARD_CHECKOUT_ENABLED`, `SUBSCRIPTION_STRIPE_ENABLED`). The Stripe client loads lazily, so the apps start without its keys. | no |
| Expo / EAS and Firebase | The Android apps (V2, [Mobile apps](#mobile-apps-v2-sprint-9-d-123-d-124)). The mobile API stays off (`MOBILE_API_ENABLED`). | no |

## Step 2. Environment variables per app

Each app reads its own environment. Every variable the code reads is listed, with a one-line comment, in the app's `.env.example`
(`pnpm check:env` fails when one is missing). On the host, set them in each project's settings; locally, copy the example to `.env` ([Environment files](#environment-files)). Never commit real values.

### 2.1 What each app needs

**Storefront** (`apps/storefront/.env.example`)

| Variable | Required | Meaning |
| --- | --- | --- |
| `SELLER_BACKEND_API_URL` | yes | The seller backend's address. |
| `STOREFRONT_DATA_SOURCE` | yes, `remote` | `mock` is refused in production (CO-27). |
| `REVALIDATE_SECRET` | yes | Protects `/api/revalidate`. **Same value as both backends.** |
| `CLIENT_ADDRESS_SIGNING_SECRET` | yes | Signs the shopper's address for the seller backend. **Same value as the seller backend.** |
| `ROOT_DOMAIN`, `PLATFORM_HOSTNAMES` | **yes, required for the launch** | The root the store subdomains hang from (no built-in value: the start-up log says "ROOT_DOMAIN is required" when it is missing), and the hosts that serve the marketing website. **Same values as the seller backend.** |
| `TRUSTED_PROXY_HOPS` (or `TRUSTED_CLIENT_IP_HEADER`) | yes (`1` on Vercel) | See [Per-IP limits](#per-ip-limits-the-client-address-sprint-4-d-097). |
| `SELLER_PORTAL_URL` | yes | Links to the seller portal. |
| `STOREFRONT_REMOTE_MODE`, `FETCH_CACHE_CLEANUP`, `SITE_CONTENT_CACHE_DIR`, `SITE_CONTENT_IMAGE_HOSTS` | no | Build without a backend; self-hosted cache clean-up switch; site-content copy folder; extra image hosts. |
| `CARD_CHECKOUT_ENABLED` | **never set here** | Listed (commented) only so nobody sets it on the storefront; the seller backend decides. |

**Seller frontend** (`apps/seller/frontend/.env.example`)

| Variable | Required | Meaning |
| --- | --- | --- |
| `SELLER_BACKEND_API_URL` | yes | The seller backend's address. |
| `SELLER_PORTAL_URL` | yes | This portal's own address. |
| `CLIENT_ADDRESS_SIGNING_SECRET` | yes | **Same value as the seller backend.** |
| `TRUSTED_PROXY_HOPS` (or `TRUSTED_CLIENT_IP_HEADER`) | yes (`1` on Vercel) | Do not leave it out ([Per-IP limits](#per-ip-limits-the-client-address-sprint-4-d-097)). |
| `NEXT_PUBLIC_ROOT_DOMAIN_URL` | yes | The storefront root shown in the store links (no scheme). |
| `COOKIE_DOMAIN`, `MULTISTORE_IMPLICIT_DEFAULT` | no | Session cookie domain; one-store sellers go straight to their store. |

**Seller backend** (`apps/seller/backend/.env.example`)

| Variable | Required | Meaning |
| --- | --- | --- |
| `SELLER_MONGODB_URI` | yes | **The same database as the admin backend's `MONGODB_URI`.** |
| `SELLER_AUTH_SECRET` | yes | Signs seller sessions (32+ characters). |
| `STOREFRONT_URL`, `REVALIDATE_SECRET` | yes | Cache purges ([Step 6](#step-6-domains-storefront_url-and-revalidate_secret)). |
| `CLIENT_ADDRESS_SIGNING_SECRET` | yes | **Same value as the storefront and the seller frontend.** |
| `TRUSTED_PROXY_HOPS` (or `TRUSTED_CLIENT_IP_HEADER`) | yes | 1 when the storefront connects straight to it, 2 with a load balancer between. |
| `MODERATION_API_SECRET` | yes | **Same value as the admin backend** (32+ characters, CO-28). |
| `SYNC_KEY_ID_CURRENT`, `SYNC_SECRET_CURRENT` | yes | **Same pair as the admin backend.** `SYNC_*_PREVIOUS` only while rotating keys. |
| `PREVIEW_TOKEN_SECRET`, `ORDER_ACCESS_SECRET` | yes | Store preview links; reading an order back after checkout. |
| `RETENTION_CRON_SECRET`, `OUTBOX_CRON_SECRET` | yes | Scheduled jobs ([Step 7](#step-7-scheduled-jobs)). |
| `UNSUBSCRIBE_SIGNING_SECRET` | yes | Without it no broadcast can be sent. |
| `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY` or `SMTP_*` | yes | E-mail. |
| `APP_BASE_URL_SELLER` | yes | Links in e-mails. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (`CLOUDINARY_FOLDER` optional) | yes | Media uploads, and the payment screenshots of plan upgrades. The screenshots are private files (Cloudinary type `authenticated`) in `<folder>/payment-proofs`: their address opens nothing without a signature, and only the backend reads them. Do not delete that folder: the pictures stay with the payment records. |
| `ADMIN_BACKEND_API_URL` | yes | The go-live notice and the billing bridge to the admin backend. |
| `ROOT_DOMAIN`, `PLATFORM_HOSTNAMES` | **yes, required for the launch** | **Same values as the storefront.** |
| `SITE_CONTENT_PREVIEW_SECRET` | for site-content preview | **Same value as the admin backend.** |
| `PLATFORM_DEFAULT_COMMISSION_PERCENT`, `COD_COMMISSION_PERCENT`, `SELLER_MAX_STORES`, `PLATFORM_STORE_APPROVAL_REQUIRED` | fallbacks | Used only while the platform settings document does not say otherwise. Give `SELLER_MAX_STORES` the same value on both backends. |
| `CUSTOM_DOMAIN_CNAME_TARGET`, `CUSTOM_DOMAIN_A_TARGET`, `VERCEL_API_TOKEN`, `VERCEL_PROJECT_ID` | no | [Custom domains](#custom-domains-sprint-7-s7-b5-all-optional). |
| `CARD_CHECKOUT_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_ORDER_WEBHOOK_SECRET`, `SUBSCRIPTION_STRIPE_ENABLED` | no (off in V1) | Card checkout and Stripe subscriptions. |
| `MOBILE_API_ENABLED`, `EXPO_PUSH_ACCESS_TOKEN` | no (off in V1) | The V2 mobile API stays off unless exactly `true`. |
| `SELLER_APP_URL` | no | Old billing onboarding return links. |

**Admin backend** (`apps/admin/backend/.env.example`)

| Variable | Required | Meaning |
| --- | --- | --- |
| `MONGODB_URI` | yes | **The same database as the seller backend's `SELLER_MONGODB_URI`.** |
| `ADMIN_AUTH_SECRET` | yes | Signs admin sessions (32+ characters). |
| `SELLER_BACKEND_API_URL` (`SELLER_BACKEND_URL` overrides it) | yes | Moderation and internal calls to the seller backend. |
| `MODERATION_API_SECRET`, `SYNC_KEY_ID_CURRENT`, `SYNC_SECRET_CURRENT` | yes | **Same values as the seller backend.** |
| `SYNC_HMAC_SECRET` | yes | The older single-secret check of the internal sync routes. |
| `CRON_SECRET` | yes | The sync drain cron (`vercel.json`). |
| `OUTBOX_CRON_SECRET` | yes | The admin e-mail outbox flush. |
| `STOREFRONT_URL`, `REVALIDATE_SECRET` | yes | Purges for plans, the platform banner and site content ([Step 6](#step-6-domains-storefront_url-and-revalidate_secret)). |
| `CLIENT_ADDRESS_SIGNING_SECRET` | yes | **Same value as the admin frontend.** |
| `TRUSTED_PROXY_HOPS` (or `TRUSTED_CLIENT_IP_HEADER`) | when there is no signed address | |
| `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY` or `SMTP_*` | yes | Operator password reset and invites. |
| `APP_BASE_URL_SELLER`, `APP_BASE_URL_ADMIN` | yes | Links in e-mails. |
| `CLOUDINARY_*`, `SITE_CONTENT_IMAGE_HOSTS` | for site-content pictures | Without the first three, uploads answer 503. |
| `SITE_CONTENT_PREVIEW_SECRET` | for site-content preview | **Same value as the seller backend.** |
| `PLATFORM_DEFAULT_COMMISSION_PERCENT`, `SELLER_MAX_STORES` | fallbacks | Same values as the seller backend. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUBSCRIPTION_STRIPE_ENABLED` | no (off in V1) | Platform Stripe account. Same `SUBSCRIPTION_STRIPE_ENABLED` as the seller backend. |
| `MOBILE_API_ENABLED`, `EXPO_PUSH_ACCESS_TOKEN` | no (off in V1) | The V2 admin app API. |

**Admin frontend** (`apps/admin/frontend/.env.example`)

| Variable | Required | Meaning |
| --- | --- | --- |
| `ADMIN_BACKEND_API_URL` | yes | The admin backend's address. |
| `CLIENT_ADDRESS_SIGNING_SECRET` | yes | **Same value as the admin backend.** |
| `TRUSTED_PROXY_HOPS` (or `TRUSTED_CLIENT_IP_HEADER`) | yes (`1` on Vercel) | |
| `SELLER_BACKEND_API_URL` | no | Only to read the public platform theme; without it the default theme is used. |

### 2.2 Values that must match across apps

| Value | Must be identical on | Without it |
| --- | --- | --- |
| The database (`SELLER_MONGODB_URI` = `MONGODB_URI`) | seller backend, admin backend | The admin console reads another database; `bootstrap-admin-data` stops. |
| `REVALIDATE_SECRET` | storefront, seller backend, admin backend | Purges are refused (401); changes show only after 60 seconds. |
| `CLIENT_ADDRESS_SIGNING_SECRET` (seller side) | storefront, seller frontend, seller backend | Per-IP limits fall back or share one bucket. |
| `CLIENT_ADDRESS_SIGNING_SECRET` (admin side) | admin frontend, admin backend | The same, for the console. |
| `MODERATION_API_SECRET` | seller backend, admin backend | Every console call to the seller side fails. |
| `SYNC_KEY_ID_CURRENT` + `SYNC_SECRET_CURRENT` (and `*_PREVIOUS` while rotating) | seller backend, admin backend | Sync events and the go-live notice are refused. |
| `SITE_CONTENT_PREVIEW_SECRET` | seller backend, admin backend | Site-content preview links answer 404. |
| `ROOT_DOMAIN`, `PLATFORM_HOSTNAMES` | storefront, seller backend | A platform host could be claimed as a custom domain. |
| `SUBSCRIPTION_STRIPE_ENABLED`, `SELLER_MAX_STORES`, `PLATFORM_DEFAULT_COMMISSION_PERCENT` | seller backend, admin backend | The console shows other limits than the seller backend enforces. |
| `OUTBOX_CRON_SECRET` | the scheduler and each backend (may differ per backend) | The flush routes answer 401. |

### 2.3 What the variables mean

**Sprint 4 variable names (fixed: later batches rely on them)**

| Name | Where | Meaning |
| --- | --- | --- |
| `EMAIL_PROVIDER` | seller backend, admin backend | `resend`, `smtp` or `log`. Empty or `log` keeps each message in the outbox as `skipped` (development). |
| `EMAIL_FROM` | seller backend, admin backend | Sender address on a domain verified with the provider. |
| `RESEND_API_KEY` | seller backend, admin backend | Resend key when `EMAIL_PROVIDER=resend`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | seller backend, admin backend | SMTP settings when `EMAIL_PROVIDER=smtp`. |
| `OUTBOX_CRON_SECRET` | seller backend, admin backend | Bearer secret for the internal outbox retry route (EP-07.US01.T02). |
| `UNSUBSCRIBE_SIGNING_SECRET` | seller backend | Signs the unsubscribe link of broadcast emails (EP-07.US04). 16 characters or more. Without it a broadcast cannot be sent (503) and every unsubscribe link answers 404. |
| `CARD_CHECKOUT_ENABLED` | seller backend (listed in the storefront example, never read there) | Sprint 5 COD-only mode (D-107). Card checkout is offered to shoppers only when this is `true` or `1` and the Stripe values are set; unset or any other value keeps card off everywhere. Stripe stays for seller billing. **Changing it takes up to 300 seconds to show on a storefront** (SB-6, D-113): the storefront caches each store's answer for `STORE_REVALIDATE_SECONDS` = 300 (`apps/storefront/lib/api/stores.ts`), so after the switch goes off a shopper can still be offered card until the cache is revalidated or the wait ends. The order route refuses card at once (422 `PAYMENT_METHOD_UNAVAILABLE`), so nothing is charged; restart the seller backend, then wait up to 5 minutes (or revalidate the store). |
| `PLATFORM_DEFAULT_COMMISSION_PERCENT` | seller backend, admin backend | Platform default commission in percent. The placeholder is 5; the owner sets the real value (A-019). |
| `SUBSCRIPTION_STRIPE_ENABLED` | seller backend, admin backend | Sprint 6 (D-118): `true` or `1` turns Stripe subscriptions on; empty or anything else (the default) keeps them off. See [Plans and subscriptions](#plans-and-subscriptions). |
| `COD_COMMISSION_PERCENT` | seller backend | Sprint 6 (D-116): commission percent on cash-on-delivery orders, used only while the platform settings document is not in the seller database. Empty or `0` (the default) means COD carries no commission; a store's own rate never applies to COD. A COD order is still written to the ledger at 0 percent (rate 0, balance effect 0). The admin console setting `codCommissionPercent` wins when present. |
| `SELLER_MAX_STORES` | seller backend, admin backend | Stores per seller when no seller override, plan limit or platform setting applies (default 3). The seller backend enforces it; the admin backend only reads it to show a seller's effective limit in the Store limit dialog, so give both the same value. |
| `APP_BASE_URL_SELLER` | seller backend, admin backend | Seller portal base URL for links in emails. |
| `APP_BASE_URL_ADMIN` | admin backend | Admin console base URL for operator password-reset links (Sprint 4 EP-08). |

**Sprint 3 deploy variables (still required for those features).** `ORDER_ACCESS_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_ORDER_WEBHOOK_SECRET`, `STOREFRONT_URL`, `CLIENT_ADDRESS_SIGNING_SECRET`
(the same value on the storefront and the seller backend), `TRUSTED_PROXY_HOPS` or `TRUSTED_CLIENT_IP_HEADER` (on both),
and `REVALIDATE_SECRET` (the same value on the storefront and the seller backend).

**Required secrets (production)**

| App | Secrets |
| --- | --- |
| Seller backend | `SELLER_MONGODB_URI`, `SELLER_AUTH_SECRET`, `PREVIEW_TOKEN_SECRET`, `REVALIDATE_SECRET`, `ORDER_ACCESS_SECRET`, `CLIENT_ADDRESS_SIGNING_SECRET`, `MODERATION_API_SECRET`, `SYNC_KEY_ID_CURRENT`, `SYNC_SECRET_CURRENT`, `RETENTION_CRON_SECRET`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_ORDER_WEBHOOK_SECRET`, `OUTBOX_CRON_SECRET`, `UNSUBSCRIBE_SIGNING_SECRET`, `RESEND_API_KEY` or `SMTP_PASS` |
| Admin backend | `MONGODB_URI`, `ADMIN_AUTH_SECRET`, `REVALIDATE_SECRET`, `MODERATION_API_SECRET`, `SYNC_KEY_ID_CURRENT`, `SYNC_SECRET_CURRENT`, `SYNC_HMAC_SECRET`, `CRON_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `OUTBOX_CRON_SECRET`, `RESEND_API_KEY` or `SMTP_PASS` |
| Storefront | `CLIENT_ADDRESS_SIGNING_SECRET`, `REVALIDATE_SECRET` |
| Seller frontend, admin frontend | `CLIENT_ADDRESS_SIGNING_SECRET` (and backend URLs) |

The Stripe keys in this table belong to card checkout and Stripe subscriptions, which are off in V1 (Step 1).
Secrets that two apps share must hold the same value on both: see 2.2.

**Removed in Sprint 4.** `SELLER_NEW_STORE_STATUS` is no longer read (CO-26, EP-04.US06): every new store starts `pending` and goes live
through the readiness checklist. Delete it from any environment that still has it.

## Step 3. Database and indexes

### One shared database (D-087, D-098, D-105)

Production uses ONE database. `SELLER_MONGODB_URI` (seller backend) and `MONGODB_URI` (admin backend) must point at the
same database: both URIs must be the same database. Both backends use the same models and collection names (`users`,
`stores`, `globals`, `sync-outbox`), so a seller user and a store written by the seller are the very documents the admin
console reads. Nothing is copied between two databases.

- The seller-to-admin sync groups (`store.operations`, `seller.profile`) are not used: nothing sends them and the admin
  receiver is a stub. Do not rely on them.
- The admin-to-seller groups (`store.governance`, `seller.controls`, `platform.settings`) still run through the outbox
  and the drain cron, but on a shared database they write into the documents the seller already reads.
- Two documents are created by no code and must exist in that database; `bootstrap-admin-data` ([Step 5](#step-5-first-deploy-steps-once-per-database)) creates them. Without them: the admin Commission settings
  answer 404 "not set up", and a per-store rate change stays pending (`OWNER_TRANSLATION_PENDING`):
  1. the platform-settings document (collection `globals`, `globalType: platformSettings`), and
  2. the `sellers` mirror (one row per seller that owns a store; `_id` is the seller's user id, `sellerId` the same id as text).

### Indexes are a deploy step (CO-115)

The seller backend connects with `bufferCommands: false`, so Mongoose builds **no index at runtime** (neither backend does). Without
`ensure-indexes` the unique and TTL indexes do not exist: one review per order and product, one open abandoned cart per store and phone, the 7 day cart expiry,
the return number and blocklist uniques, the plan key, one subscription per seller, one open subscription payment per seller, `storeSyncRevisions`, the team membership
uniques, the storefront counters' TTLs, the referral uniques, the site-content section keys, and the two counter-refund uniques of the returns
(`store_idempotencyKey_unique` and `store_order_posRefundSeq_unique`, Sprint 17). **Run it before sellers get the Refund button at the counter:** without these two a
refund that is sent twice at the same moment can be recorded twice. Deploy the seller backend before the seller portal (the backend asks for the key, the portal sends it).
Sprint 17 also adds a plain index on `contactmessages` (`scope`, newest first) for the All tab of the console's contact inbox; without it the page works, only slower.

`ensure-indexes` calls `createIndexes()` per model and **never** `syncIndexes` or `dropIndexes`: an index nobody declares stays. It prints, per
model, which indexes are missing and which conflict (an index of the same name with another definition: reported and left alone, that model is
skipped), then, with `--apply`, creates the missing ones. A unique index can fail when the data already breaks it: that model is reported with
the error name and the other models are still done (the script then exits with 1). It prints names and counts only. A second run finds nothing missing.

The **dry run only reads** (SB-6): the script switches Mongoose `autoCreate` and `autoIndex` off before the models load, so nothing is created on connect; only `--apply` creates.

Two index conditions on an older database:

- **SKUs (CO-24).** A database made before D-060 needs a one-time backfill of `skus` and a clean-up of duplicate SKUs, or a wipe (D-023), before the unique
  index `store_1_skus_1` can build. `ensure-indexes` reports that model with the error and does the others.
- **Custom domains (S7-B5).** Drop the old non-unique index on `stores.domain` (it is named `domain_1`) before the run: the store model now declares a UNIQUE
  index on `domain` that only applies to stores that have one, so two stores can never hold one host. The plan reports a conflict until the old index is dropped; it never drops it itself.

The run itself is part of the ordered data steps in Step 5 (it must come after `migrate-commission-index`).

## Step 4. Deploy the apps, in this order

1. **Admin backend**: first, or together with the seller backend. The sync and moderation contract between the two
   backends must match on both sides.
2. **Storefront**: before the seller backend, so the storefront already reads any new field the backend starts sending,
   and its `/api/revalidate` route is live when the backend purges.
3. **Seller backend**.
4. **Seller frontend** and **admin frontend**: last; they only call the backends.

Deploy the seller backend and the admin backend together when sessions change: a token carries `tv` (tokenVersion), and both check
the account on every request. Tokens issued before Sprint 4 have no `tv` and keep working (read as 0).

After a deploy that adds variables, set them on the platform first, then redeploy.

## Step 5. First-deploy steps (once per database)

### The carry-over P0 list for the first deploy

| Row | What | Where it is done |
| --- | --- | --- |
| CO-24 | SKU backfill or a wiped database before `store_1_skus_1` can build | [Step 3](#indexes-are-a-deploy-step-co-115) |
| CO-25 | The daily retention cron (`POST /api/internal/retention`, repeat while the answer says `more: true`) | [Step 7](#step-7-scheduled-jobs) |
| CO-26 | Remove `SELLER_NEW_STORE_STATUS` | [Step 2](#23-what-the-variables-mean) (no longer read) |
| CO-27 | `STOREFRONT_DATA_SOURCE=remote` | [Step 2](#21-what-each-app-needs) |
| CO-28 | `MODERATION_API_SECRET` (32+ characters) identical on both backends; `PREVIEW_TOKEN_SECRET` and `RETENTION_CRON_SECRET` set | [Step 2](#22-values-that-must-match-across-apps) |
| CO-115 | Indexes are not created at runtime: run `ensure-indexes` | below, step 2 |
| CO-210 | The real domain, support and sender e-mail addresses (placeholders today) | Owner, [Name and brand](#the-platforms-name-and-brand-sprint-15-phase-7b) |
| CO-211 | Legal texts, logo, testimonials, film approval | Owner, in the admin console (Site content) |

### The data steps, in this order

Every script is idempotent and prints counts only. Run each one as a **dry run first** (no `--apply`), read the counts, then with `--apply`.
A database whose name does not contain `throwaway` also needs `--i-know-this-is-real`, for the dry run too.

The scripts run from the repository root through the contracts package (which has `tsx`), reading the seller backend's environment file. The
general form, with `<script>` from the table:

```bash
pnpm --filter @markaz/contracts exec node --env-file=../../apps/seller/backend/.env --import tsx ../../scripts/<script>.mjs --i-know-this-is-real
pnpm --filter @markaz/contracts exec node --env-file=../../apps/seller/backend/.env --import tsx ../../scripts/<script>.mjs --i-know-this-is-real --apply
```

With `SELLER_MONGODB_URI` exported in the shell instead of an env file, the root script does the same (`pnpm <root script> -- --apply`).

| # | Script | Root script | What it does |
| --- | --- | --- | --- |
| 1 | `migrate-commission-index` | `pnpm migrate:commission-index` | Moves the ledger's unique index to include `returnId` (creates the new one before it drops the old one). Must come before step 2. |
| 2 | `ensure-indexes` | `pnpm ensure:indexes` | Builds every declared index ([Step 3](#indexes-are-a-deploy-step-co-115)). |
| 3 | `migrate-admin-levels` | `pnpm migrate:admin-levels` | Writes `adminLevel: owner` on admin accounts with no level ([Admin levels](#admin-levels-sprint-6-s6-b6-d-118)). |
| 4 | `backfill-order-phone-key` | `pnpm backfill:phone-key` | Gives orders from before Sprint 5 their `phoneKey` ([Customers](#customers-and-the-phone-key-sprint-5)). |
| 5 | `bootstrap-admin-data` | `pnpm bootstrap:admin` | Creates the platform settings, the `sellers` mirror and the Free and Growth plans (below). |
| 6 | `mark-sellers-verified` (in `apps/seller/backend/scripts`) | (none; command below) | Marks the existing sellers verified, once, right after the first seller backend deploy of Sprint 4. |
| 7 | `migrate-product-channels` | `pnpm migrate:product-channels` | Sprint 10 (D-121): sets `channels: 'online'` on products saved before Sprint 10. Nothing a shopper sees changes. |
| 8 | `migrate-old-themes` | `pnpm migrate:old-themes` | Sprint 11: moves stores on a removed theme to Stiletto (below). |
| 9 | `report-reserved-slugs` | `pnpm report:reserved-slugs` | Sprint 11: read only, lists stores on a reserved address (below). |
| 10 | `seed-site-content` | `pnpm seed:site-content` | Sprint 15: writes the marketing site's verified copy as Site content sections; never overwrites a section that has a draft or an edit. Needs step 2 first. |

`migrate-product-channels` does not need `tsx`; `--import tsx` does no harm. `ensure-indexes` and the others read `SELLER_MONGODB_URI`, or
`MONGODB_URI` when that is not set. Two scripts take another form:

**bootstrap-admin-data** reads the admin backend's file (it is plain JavaScript):

```bash
node --env-file=apps/admin/backend/.env scripts/bootstrap-admin-data.mjs --i-know-this-is-real
node --env-file=apps/admin/backend/.env scripts/bootstrap-admin-data.mjs --i-know-this-is-real --apply
```

(`pnpm bootstrap:admin -- --apply` runs the same script.) The first line is the dry run: it prints what it would create.
The second writes it. A database whose name contains `throwaway` or `test` does not need `--i-know-this-is-real`. The
script stops if `SELLER_MONGODB_URI` is set and names a different database than `MONGODB_URI`. It creates what is missing and never updates or deletes anything.
No code creates the mirror row for a seller who signs up later, so re-run the script (it is safe) whenever a per-store rate change shows
`OWNER_TRANSLATION_PENDING`. It also seeds `codCommissionPercent` 0, `graceDays` 7 and `trialDays` 0, and the two plans (see [Plans and subscriptions](#plans-and-subscriptions)).

**mark-sellers-verified** runs inside the seller backend (EP-08.US02.T03), so nobody is locked out of go-live or payouts:

```bash
cd apps/seller/backend && node --env-file=.env --import tsx scripts/mark-sellers-verified.mjs
```

```bash
cd apps/seller/backend && node --env-file=.env --import tsx scripts/mark-sellers-verified.mjs --apply
```

The first command is a dry run that prints how many accounts would change. The script prints counts only, and has the same guard as the other deploy scripts: a database whose name does not contain `throwaway` needs `--i-know-this-is-real`, the dry run included.
After `--apply`, a running seller backend can still see the old "not verified" value for up to 30 seconds: it
keeps each session's account in a short cache (`SESSION_USER_CACHE_MAX_MS`, 30 s). Go-live and payouts may keep
saying "verify your email" for that long. Nothing is wrong; wait half a minute or redeploy. The same 30 seconds
apply to suspending a seller: the instance that applies it refuses the seller at once, every other running
instance within 30 seconds.

### Customers and the phone key (Sprint 5)

The seller's Customers pages group orders by `Order.phoneKey` (the normalized phone, `+923xxxxxxxxx`). New orders get it at
checkout. Orders placed before Sprint 5 have none, and until they are backfilled their phone-only customers are not listed.
The backfill (step 4) writes nothing unless `--apply`, never changes `phone`, and is safe to repeat.

### Old themes to Stiletto, and reserved addresses (Sprint 11)

**Old themes** (step 8; after the storefront and the seller backend are deployed). It moves every store
whose theme is one of the removed themes to Stiletto, keeps its content and settings, keeps each theme config value that still passes its
rule and resets the others to the Stiletto defaults. It prints counts only, sets nothing but the theme fields, never touches `updatedAt`
and is safe to repeat (a second run finds nothing). Until it runs nothing breaks: such a store already renders with Stiletto. Then, in the admin console under Subscriptions, edit the Free and Growth plans once so their
feature lists say "All themes" instead of the old theme lines (the bootstrap never changes a plan that exists).

**Reserved addresses** (step 9, read only). A new store can no longer take a reserved word (a theme name such
as `noor`, or `shop`, `admin` ...) as its address, but an older one may hold one, and a shopper cannot open it. This lists those stores and changes
nothing; decide each one with its owner.

### The first admin account (CO-05)

```bash
cd apps/admin/backend && node --env-file=.env --import tsx scripts/create-admin.mjs
```

It reads `MONGODB_URI`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` (and `ADMIN_NAME`, optional), and asks for the email and a
hidden password when they are not set. It refuses when an admin already exists; add `--force` to create another one.
The password follows the shared rule (8 to 128 characters, not one of the most common passwords, not the account's own email address; the list is `packages/contracts/src/common-passwords.ts`). Neither the password nor its hash is ever printed.
It writes `adminLevel: owner`.
`pnpm --filter @markaz/admin-backend-next create-admin` runs the same script; pass the variables in the environment.

### In the admin console, once

- **Settings** ([Platform settings](#platform-settings-admin-console-settings-no-environment-variable)): `paymentInstructions`, `supportEmail`, `supportPhone`, `graceDays`, `codCommissionPercent`, the platform name.
- **Subscriptions**: check the Free and Growth plans (prices, limits, the "All themes" line).
- **Site content**: the legal texts, logo, support details (CO-210, CO-211).
  Drafts of the four legal texts are in `docs/legal/`. They are not legal advice: a lawyer reviews them and the owner approves them first. A one-off script can put them
  into Site content as **unpublished** drafts (it never publishes, and leaves any section alone that already holds something); dry run first, then with `--apply`:
  `pnpm --filter @markaz/contracts exec node --import tsx ../../scripts/site-content/import-legal-drafts.mjs` (reads `SELLER_MONGODB_URI`; `--i-know-this-is-real` for the
  live database). Before publishing, fill in every [PLACEHOLDER], delete the first line ("DRAFT written by ..."), and set the effective date and the version.
- **Theme pictures** on /themes: each theme has a shipped picture (`apps/storefront/public/themes/`); one uploaded in Site content, Themes showcase, replaces it.

## Step 6. Domains, STOREFRONT_URL and REVALIDATE_SECRET

### Domains

| Address | Points at | Set |
| --- | --- | --- |
| The root domain and `*.<root domain>` (every store is `<slug>.<root domain>`) | the storefront project | `ROOT_DOMAIN` on the storefront and the seller backend; `PLATFORM_HOSTNAMES` lists the hosts that serve the marketing website |
| The seller portal | the seller frontend project | `SELLER_PORTAL_URL` (storefront, seller frontend), `APP_BASE_URL_SELLER` (both backends), `NEXT_PUBLIC_ROOT_DOMAIN_URL` (seller frontend, the storefront root) |
| The admin console | the admin frontend project | `APP_BASE_URL_ADMIN` (admin backend) |
| The two backends | their projects | `SELLER_BACKEND_API_URL` (storefront, seller frontend, admin backend, admin frontend), `ADMIN_BACKEND_API_URL` (admin frontend, seller backend) |
| A seller's own domain | the storefront project | [Custom domains](#custom-domains-sprint-7-s7-b5-all-optional) |

**`ROOT_DOMAIN` is required for the launch.** It is the domain the stores live under, without `https://` (for example `yourdomain.pk`). The code has no domain of its own to fall
back to: without the setting it uses `localhost:3000`, which is right on a developer's computer and wrong on a server (the website, every store address and the links for search
engines). Set the same value on the storefront and the seller backend **before the build**, then start. When it is missing in production, both servers write
"ROOT_DOMAIN is required" to their log at start-up, and `pnpm check:env --production` fails with the same words. The real value is chosen when the domain is bought (owner TODO, CO-210).

### Settings that make the cache work (carry-over CO-53)

Without these three the storefront still works, but every "purge" is silently skipped and a change shows only when its time runs out (60 seconds, see [Caching](#caching-what-is-kept-for-how-long-sprint-12-s12-b6)). Set them in every deployed environment and check them after a deploy.

| Setting | Where | What it does |
| --- | --- | --- |
| `STOREFRONT_URL` | seller backend **and admin backend** | The storefront's own address (for example `https://shop.example.com`, no path). The backends send `POST {STOREFRONT_URL}/api/revalidate` after every save that shoppers can see. **Unset: no purge is sent, and nothing is logged as an error.** On the seller backend it is also where shoppers return from Stripe and a host no seller may claim. |
| `REVALIDATE_SECRET` | storefront, seller backend **and admin backend**, the SAME value | Sent as the header `x-revalidate-secret`. The storefront refuses a purge without it (401). Unset on the storefront: every purge is refused. A secret, never put in a page or a log. |
| `TRUSTED_PROXY_HOPS` | storefront, seller frontend, admin frontend (`1` on Vercel) | How many proxies sit in front of the app, so the shopper's real address is read for the per-IP limits (and the signed client address). Not a cache setting, but without it all shoppers share one address and one rate-limit bucket (see [Per-IP limits](#per-ip-limits-the-client-address-sprint-4-d-097)). Use `TRUSTED_CLIENT_IP_HEADER` instead only behind a proxy that always sets that header itself. |

How to check a deploy: change a product's price in the seller portal, then open the storefront product page. It must show the new price at once. If it takes up to a minute, `STOREFRONT_URL` or `REVALIDATE_SECRET` is missing or different on one side (the time window is what is saving you).

### Headers and a CDN

- **Store pages (HTML, RSC):** `private, no-store`. Do not add a CDN rule that caches them.
- **`sitemap.xml` and `robots.txt` of a store:** `public, s-maxage=60, stale-while-revalidate=30` (they list products, so they follow the catalogue closely). A CDN that keeps them **must vary by `Host`**: a store's own domain is another store, and a cache keyed only on the path would serve one store's sitemap on another's host.
- **Pictures:** product and store pictures come from the image host (Cloudinary) on versioned addresses, so they keep long caching (a replaced picture gets a new address; confirm the image host's own `Cache-Control` before putting a CDN in front). The platform's fonts are in a versioned folder (`immutable`, one year); the product film keeps its name when replaced, so it is kept one day.
- **Any CDN note:** vary by `Host` for everything it keeps; never keep a response that has a `Set-Cookie`, an `Authorization` header or a preview cookie; never keep `/api/*`.

### Custom domains (Sprint 7, S7-B5): all optional

Seller backend. A custom domain is a Growth plan feature (D-118). None of these is required to start; with none set, a seller can still
connect a domain and pass the check with the TXT record alone, and no domain is added to Vercel.

| Name | What it does |
| --- | --- |
| `CUSTOM_DOMAIN_CNAME_TARGET` | The host a subdomain's CNAME must point to (for example `cname.yourdomain.pk`). |
| `CUSTOM_DOMAIN_A_TARGET` | The IPv4 address a bare domain's A record must point to. |
| `VERCEL_API_TOKEN` and `VERCEL_PROJECT_ID` | Both set: a verified domain is added to the Vercel project, a disconnected one is removed. Either missing: a stub is used. Never log the token. |
| `ROOT_DOMAIN`, `PLATFORM_HOSTNAMES` | The platform's own hosts, refused as a seller's domain (same values as the storefront). The host of `STOREFRONT_URL` is always refused too. |

The owner's steps for custom domains are in the [Custom domain runbook](#custom-domain-runbook-sprint-7-s7-b6).

## Step 7. Scheduled jobs

| Job | Call | Secret | How often |
| --- | --- | --- | --- |
| Email outbox retry (EP-07.US01.T02) | `POST` or `GET https://<seller backend>/api/internal/notifications/flush` | `OUTBOX_CRON_SECRET`, sent as `x-cron-secret: <secret>` or `Authorization: Bearer <secret>` | every 5 minutes |
| Commission ledger retry (EP-05.US01) | `POST` or `GET https://<seller backend>/api/internal/commission/backfill` | `OUTBOX_CRON_SECRET`, sent like the outbox flush | every 15 minutes |
| Trash retention (CO-25) | `POST https://<seller backend>/api/internal/retention` (repeat while the answer says `more: true`) | `RETENTION_CRON_SECRET` in `x-retention-secret` | daily |
| Sync drain (admin) | `GET https://<admin backend>/api/internal/sync/drain` | `CRON_SECRET` as a bearer token (`apps/admin/backend/vercel.json`) | every minute |
| Plan expiry (Sprint 6) | `POST https://<seller backend>/api/internal/subscriptions/expire` with `{"apply": true}` (without it: dry run) | `OUTBOX_CRON_SECRET` (`x-cron-secret` or bearer) | daily |
| **Retention run** (Sprint 6) | `POST https://<seller backend>/api/internal/retention/run` with `{"apply": true}` (without it: dry run) | `RETENTION_CRON_SECRET` in `x-retention-secret` | daily, after the trash retention |
| **Media orphan sweep** (Sprint 7, CO-10), **called by hand, not scheduled** | `POST https://<seller backend>/api/internal/media/orphans` with `{"olderThanDays": 30}` (without `apply` it is a dry run that only lists); then with `{"apply": true}` to remove. At most 500 records per call: when the answer says `more`, call again with `{"after": "<nextAfter>"}` | `OUTBOX_CRON_SECRET` (`x-cron-secret` or bearer) | by hand, for example monthly. Removes media records that no product, store setting or other feature uses, older than N days (default 30, 1 to 365), and their Cloudinary files |
| Email outbox flush (admin) | `POST` or `GET https://<admin backend>/api/internal/notifications/flush` | `OUTBOX_CRON_SECRET` | every 5 minutes |

The media orphan sweep is in the table for completeness: it is a job somebody calls by hand (dry run first, read the list, then apply). It is not
on any schedule in the repository.

That is every route in the repository protected by a cron secret (`OUTBOX_CRON_SECRET`, `CRON_SECRET`, `RETENTION_CRON_SECRET`). By hand, from the admin console:
**Sync** (retry dead events, retry failed emails), **Retention** (dry run, then apply, owner only) and **Subscription payments**. The signed internal
sync routes `receive`, `digest` and `repair` on the admin backend are called by the sellers' sender (HMAC), not by a scheduler.

The outbox flush sends queued and failed emails that are due: at most 50 per call, at most 5 tries per email, with a
wait of 2, 4, 8 and then 16 minutes between tries. Each email is claimed with a compare-and-set, so two calls at the
same moment never send it twice. The route answers `401` when `OUTBOX_CRON_SECRET` is not set (or is shorter than 16
characters) or does not match. The JSON answer counts what happened:
`{ picked, sent, skipped, retry, failed, notClaimed, errors }`.

Broadcasts (EP-07.US04): a seller's broadcast writes one outbox row per recipient (at most 500) and sends none of them at
once. The flush sends 50 per call, so 500 recipients take at least ten flush runs; with the 5-minute schedule above that is
about 50 minutes. The broadcast history in the seller dashboard shows how many are queued, sent, failed and skipped.

Example (any scheduler: cron-job.org, GitHub Actions schedule, a server cron):

```bash
curl -fsS -X POST -H "x-cron-secret: $OUTBOX_CRON_SECRET" https://<seller backend>/api/internal/notifications/flush
```

Vercel Cron sends `Authorization: Bearer $CRON_SECRET` with the project's `CRON_SECRET`. To use it, set `CRON_SECRET`
to the same value as `OUTBOX_CRON_SECRET` on the seller backend, and add `{ "path": "/api/internal/notifications/flush",
"schedule": "*/5 * * * *" }` to `apps/seller/backend/vercel.json` (today its `crons` list is empty). Neither change is made in the repo: the owner
chooses the scheduler.

Email in development: leave `EMAIL_PROVIDER` empty or set it to `log`. Every message is still written to the
`notificationoutbox` collection with status `skipped`, so you can read it there. Nothing is sent.

**Tests only: `EMAIL_TRANSPORT=outbox`** (seller backend, admin backend; Sprint 16). It wins over `EMAIL_PROVIDER` and every mail key: each email becomes an
`.html` and a `.json` file in `EMAIL_OUTBOX_DIR` (default `verify/outbox`, not in git) and nothing is sent. Any other value makes every email fail. **Leave both unset
in production.** They are not in the `.env.example` files on purpose. `node scripts/test/throwaway.mjs <app> <build|start>` sets them ([`scripts/test`](../../scripts/test/README.md)).

The admin backend has the same flush route (`/api/internal/notifications/flush`, same `OUTBOX_CRON_SECRET`) for
the emails it queues (operator password reset). Schedule both.

**Two secrets are required for broadcasts and the flush route.** Without them the feature does not work, and nothing in
the build tells you:

| Secret | App | Without it |
| --- | --- | --- |
| `UNSUBSCRIBE_SIGNING_SECRET` | seller backend | Every broadcast answers `503 BROADCAST_NOT_CONFIGURED`. The same signed link is the unsubscribe link in each mail, so no broadcast is sent without it. |
| `OUTBOX_CRON_SECRET` (16 characters or more) | seller backend, admin backend | The flush route answers `401` to everyone, so queued, failed and broadcast emails are never sent (they stay queued) and the commission ledger retry route is refused too. |

Both are in the production secrets table ([Step 2](#23-what-the-variables-mean)) and in each `.env.example`; set them before the first broadcast.

## Step 8. Check the deploy

1. **Purge:** change a product's price in the seller portal; the storefront product page shows it at once ([Step 6](#settings-that-make-the-cache-work-carry-over-co-53)).
2. **Per-IP limits:** open `/forgot-password` of the seller portal from two different networks; both must work, and one must not use up the other's five ([Per-IP limits](#per-ip-limits-the-client-address-sprint-4-d-097)).
3. **Indexes:** a second `ensure-indexes` dry run reports nothing missing.
4. **Admin:** sign in to the console as the first owner; Settings and Subscriptions load (the bootstrap ran).
5. **E-mail:** a password reset e-mail arrives; the outbox flush answers with counts, not 401.
6. **V1 switches:** card checkout is not offered at checkout (`CARD_CHECKOUT_ENABLED` unset); `/api/mobile/v1/...` answers 404 (`MOBILE_API_ENABLED` unset).
7. **Custom domain** (if used): a test domain passes "Check now" and serves the store.

---

# Part B. Local development

## Install

- Node 22 or newer (the root and the seller backend require `>=22`), pnpm 9 (`packageManager: pnpm@9.12.0`; `corepack enable` gives the right one).
- `pnpm install` in the repo root.

## Environment files

Each app reads its own `.env` (git-ignored). Copy the example next to it and fill it in. Never commit real values.

| App | Copy | Must be set to start |
| --- | --- | --- |
| Storefront | `apps/storefront/.env.example` -> `.env` | `SELLER_BACKEND_API_URL`, `STOREFRONT_DATA_SOURCE=remote` |
| Seller frontend | `apps/seller/frontend/.env.example` -> `.env` | `SELLER_BACKEND_API_URL` |
| Seller backend | `apps/seller/backend/.env.example` -> `.env` | `SELLER_MONGODB_URI`, `SELLER_AUTH_SECRET` (32+ characters) |
| Admin backend | `apps/admin/backend/.env.example` -> `.env` | `MONGODB_URI`, `ADMIN_AUTH_SECRET` (32+ characters) |
| Admin frontend | `apps/admin/frontend/.env.example` -> `.env` | `ADMIN_BACKEND_API_URL` |

Every other variable is optional for local work. The feature it belongs to stays off until you set it: card payment,
preview links, cache purge, sync, Cloudinary uploads, email. Each example has a one-line comment for every variable.

## A throwaway database

- Unit tests never touch a database: every model is stubbed in the test file.
- To run the apps, use a local `mongod` (for example `mongodb://127.0.0.1:27017/markaz_throwaway_dev`) or a
  throwaway Atlas database. Put the SAME database in `SELLER_MONGODB_URI` and `MONGODB_URI`, as production does (see
  [One shared database](#one-shared-database-d-087-d-098-d-105)). Never point a local app at a production database.
- Name every throwaway database with `throwaway` in it (for example `markaz_throwaway_seller`). The smoke script
  (`scripts/smoke`, EP-06.US06) and `bootstrap-admin-data` also accept `test`, but `ensure-indexes` and the other Step 5 scripts accept only
  `throwaway` without `--i-know-this-is-real`. They all look at the database name only.
- On a new database run `ensure-indexes` and `bootstrap-admin-data` (Step 5 commands; with `throwaway` in the name no `--i-know-this-is-real` is needed), then create an admin with `create-admin`.
- Drop the database when you are done.

On the owner's PC the apps are started through `scripts/dev/dev-throwaway.mjs`, which reads the database from `verify/env.txt` and
overrides each app's `.env` (see the root README). Both folders are kept out of git, so a fresh clone uses the commands below.

## Run

| What | Command |
| --- | --- |
| Everything (turbo) | `pnpm dev` |
| Storefront | `pnpm dev:storefront` |
| Seller frontend | `pnpm dev:seller-portal` |
| Seller backend | `pnpm dev:seller-backend` |
| Admin backend | `pnpm dev:admin` |
| Admin frontend | `pnpm dev:admin-frontend` |
| Theme Lab | `pnpm dev:theme-lab` |
| Type-check every workspace | `pnpm typecheck` (turbo `type-check`, `tsc --noEmit` per workspace, `--continue` so every failure is listed) |
| Type-check, without turbo | `pnpm type-check:all` |
| Lint (boundaries, route exports, file size, then each app's lint) | `pnpm lint` |
| All tests | `pnpm test` |
| One workspace's tests | `pnpm --filter @markaz/seller-backend test` (same for `@markaz/admin-backend-next`, `@markaz/admin-frontend`, `@markaz/seller-portal`, `@markaz/auth`, `@markaz/contracts`, `@markaz/db-schemas`, `@markaz/billing`, `@markaz/platform-kit`, `@markaz/storefront-data`, `@markaz/sync-core`, `@markaz/api-compat`, `@markaz/notifications`, `@markaz/web-query`, `@markaz/design-tokens`) |
| Guards | `pnpm check:env`, `pnpm check:claims`, `pnpm check:brand`, `pnpm check:tokens`, `pnpm check:contrast`, `pnpm check:page-wrappers`, `pnpm check:motion` |
| Builds | `pnpm build` (every app but the Theme Lab), or `pnpm --filter <package> build` |

Tests use Node's built-in runner through tsx (`node --import tsx --test "test/**/*.test.ts"`). The storefront-data
package, the themes and the Theme Lab run `node test/run-checks.mjs`; the mobile workspaces (V2) use jest.

A storefront build without a running backend: `STOREFRONT_DATA_SOURCE=remote` with `SELLER_BACKEND_API_URL` set to a
dummy URL. To build without calling the backend at all, also set `STOREFRONT_REMOTE_MODE=stub`.

`pnpm dev` starts six Next.js dev servers at once (the five apps and the Theme Lab). On a small machine start only the apps you need, one per terminal.

### The first local run, in order

1. Start the **seller backend** first (`pnpm dev:seller-backend`, port 4001): the storefront and the seller frontend read everything from it.
2. Then the app you want: the **seller frontend** (`pnpm dev:seller-portal`, http://localhost:3002), the **storefront** (`pnpm dev:storefront`,
   http://localhost:3000), or the **admin backend** and then the **admin frontend** (`pnpm dev:admin`, `pnpm dev:admin-frontend`, http://localhost:4020).
3. Make a seller: open http://localhost:3002/signup. With `EMAIL_PROVIDER=log` no e-mail is sent: the whole message (with the verification link)
   stays in the `notificationoutbox` collection, and the terminal shows only its subject. Going live needs a verified e-mail: open that link, or run
   `mark-sellers-verified --apply` ([Step 5](#the-data-steps-in-this-order)) on the throwaway database.
4. Open a store: with `ROOT_DOMAIN` empty the storefront uses `localhost:3000`, so the marketing website is http://localhost:3000 and a store is
   `http://<store address>.localhost:3000` (for example http://demo-store.localhost:3000). A store that is not live yet shows "store unavailable"; use the
   preview link from the seller frontend, or go live there.
5. Sign in to the admin console with the account `create-admin` made ([The first admin account](#the-first-admin-account-co-05)).
6. With the apps running, the smoke script checks them in a few seconds: [`scripts/smoke`](../../scripts/smoke/README.md).

The first request to each page of a dev server compiles it, so a page can answer "Temporarily unavailable" once; load it again.

## package.json scripts that pointed to missing files (EP-06.US04)

| Script | Pointed to | Decision |
| --- | --- | --- |
| root `check:no-payload` | `tools/check-no-payload.js` (the `tools/` folder does not exist) | Removed. Payload was removed in Phase 2 and no code imports it. |
| root `prelaunch` | `tools/prelaunch/check.js` | Removed. There is no source to restore; the CI workflow (EP-06.US03) and the env coverage script take over the launch checks. |
| root `check:no-shopify` | `tools/check-no-shopify.js` | Removed. There is no source to restore. |
| root `stiletto:verify` | `tools/stiletto-patch/verify.mjs` | Removed. A one-off patch check; the Stiletto patch was applied long ago. |
| root `check:tokens` | admin frontend `check:tokens` | Removed together with the target below; the root `check:tokens` now runs the storefront's. |
| admin frontend `check:tokens` | `scripts/check-tokens.ts` (missing) | Removed. The storefront keeps its own `check:tokens` (`scripts/check-tokens.mjs`, exists). |
| admin backend `create-admin` | `scripts/create-admin.ts` (missing) | Kept. EP-08.US05.T02 (CO-05) wrote the script in Sprint 4 SB-3 as `scripts/create-admin.mjs`. |
| root `typecheck` | turbo `type-check` | Added (EP-06.US01.T02). |

Every other script points to a file that exists.

---

# Part C. How the features work

## Platform settings (admin console, Settings; no environment variable)

Added in Sprint 6. Each change needs a reason, is audited, advances the settings revision and is sent to the seller backend. The bootstrap script
(`scripts/bootstrap-admin-data.mjs`) seeds `codCommissionPercent` 0, `graceDays` 7 and `trialDays` 0 on a new database.

| Setting | Range | Default | Meaning |
| --- | --- | --- | --- |
| `codCommissionPercent` | 0 to 100 | 0 | Commission on cash-on-delivery orders (D-116). The default rate and a store's own rate apply to gateway (card) orders only. The percent is fixed on an order when it is placed (see below the table), so a change applies to orders placed after it. |
| `paymentInstructions` | text, at most 1000 characters | none | How a seller pays a subscription by hand (bank, JazzCash, Easypaisa). Plain text, escaped wherever it is shown. |
| `graceDays` | 0 to 30 | 7 | Days a lapsed subscription keeps its plan limits before it falls back to Free. |
| `trialDays` | 0 to 60 | 0 | Days of a free trial on a paid plan. |
| `supportEmail`, `supportPhone` | email, phone (at most 30 characters) | none | Where sellers can reach the platform about a subscription payment. |

**Commission percent fixed at order time (Sprint 17, decision 26).** `placeOrder` stores the percent in force on the order (`commissionPercentAtOrder`) and
where it came from (`commissionPercentSource`: `store` or `platform`). Every ledger entry of the order uses it: at collection, in the retry job, for returns
and reversals. An order without the field (every order from before) uses the percent in force when its money is collected, so there is **no data migration
and no new index**. A counter sale has no percent. If the settings cannot be read at checkout the order is placed without the field and an error is logged.
Deploy the seller backend, the admin backend and the console together: an older console refuses an order detail that carries the new `commission` field.

The seller's store limit is resolved in this order: the seller's own override (admin, with a reason) first, then the plan limit
(EP-14, once built), then the platform setting `maxStoresPerSeller`, then `SELLER_MAX_STORES`, then 3.

## Plans and subscriptions

Plans are **data**, not code (D-118). They live in the `subscriptionPlans` collection of the shared database and are edited in the admin
console under Subscriptions. Money is whole rupees; a limit left empty is unlimited (`null`).

**Seed.** `pnpm bootstrap:admin -- --apply` ([Step 5](#the-data-steps-in-this-order)) creates two plans (`scripts/lib/bootstrap-admin-plan.mjs`), each only when no plan has its key, and never
touches a plan that exists, so an edit made in the console survives every later run:

| Key | Price | Stores | Products | Staff seats | API keys | Custom domain |
| --- | --- | --- | --- | --- | --- | --- |
| `free` | Rs. 0 | 1 | 10 | 0 | 0 | no |
| `growth` | Rs. 2,500 / month | 3 | unlimited | 3 | 3 | yes |

Every plan has all themes (Sprint 11, owner decision 2026-11-28): the D-118 "premium themes" limit was removed and both plans list "All themes".
The marketing pricing page reads the active plans from the seller backend (`GET /api/storefront/v1/plans`, kept under the `public-plans` cache tag and
purged by every plan write), and `apps/storefront/lib/plan-view.ts` turns them into the cards and the comparison table; so the page always shows what the console holds.

**Index.** The plan key is unique (index `plan_key_unique`, partial: plans from before Sprint 6 have no key), built by `ensure-indexes`.

**Edit plans in the console.** Subscriptions, New plan / Edit / Archive. Every change needs a reason, is audited (`plan.create`,
`plan.update`, `plan.archive`), and is conditional on the revision you loaded: if someone else saved first the console says so and nothing is
overwritten. The key cannot change. Archiving takes a plan off sale and is the only removal: nothing is ever deleted, and sellers already on
the plan keep it. The Free plan cannot be archived: it is what every seller falls back to when a subscription expires. A plan from before
Sprint 6 (name, Stripe price and tier only) is listed as "Old plan"; edit it to give it a price and limits.

**What sellers see.** `GET /api/plans` on the seller backend (and `/api/dashboard/plans` in the seller dashboard) lists the active plans with
their public fields only: key, name, price, interval, limits, features, sort order. Never the Stripe price id or the revision.

**Subscriptions and limits (Sprint 6).** A seller has at most one subscription (`subscriptions`, unique on `seller`, built by `ensure-indexes`).
The limits that are enforced are those of the plan the seller is *effectively* on, worked out from the dates on every request:
trial, active and grace give the subscribed plan's limits; expired, cancelled past its period, no subscription, or a plan that no longer exists give the
Free plan's (1 store, 10 products per store, 0 staff seats, 0 API keys). If the Free plan document is missing the same limits are built in and one
line is logged. A seller's own store limit (set by an admin in Sellers, Store limit) wins over the plan for stores. Only an ADD is refused, with
`403 PLAN_LIMIT_REACHED` (product create, import rows that create, duplicate, restore from trash, new store); editing, publishing and deleting never are,
and a seller already over a limit keeps everything.

**Expiry job.** `POST /api/internal/subscriptions/expire` on the seller backend, with the `OUTBOX_CRON_SECRET` (`x-cron-secret` or `Authorization: Bearer`),
moves the stored status along the calendar: trial to expired, active to grace at the period end (`graceDays`, default 7), grace to expired at
`graceUntil`, cancelled to expired. It is a **dry run unless the body is `{"apply": true}`** (a GET never applies); it answers counts only, one audit line
per applied change. Run it daily, first as a dry run. The limits do not wait for it.

**Payment is manual first.** A seller pays a plan by bank transfer, JazzCash or Easypaisa (the instructions are the `paymentInstructions`
platform setting) and an admin marks it paid. Nothing in this section charges a card.

**Stripe subscriptions are off.** The Stripe subscription code stays in the repository behind `SUBSCRIPTION_STRIPE_ENABLED` (default off; only
`true` or `1` turns it on). While it is off:

- `POST /api/billing/checkout` on the seller backend and `POST /api/internal/stripe/checkout-session` on the admin backend answer
  `404` with the code `SUBSCRIPTION_STRIPE_OFF`;
- the admin Stripe webhook acknowledges `customer.subscription.created`, `customer.subscription.updated` and subscription checkout sessions
  with `200` and ignores them (CO-62: a subscription session used to answer `500` and Stripe retried it for days). A storefront card order
  checkout is handled exactly as before.

Set the same value on both backends. Leave it empty until the owner decides to take subscriptions by card.

### Manual subscription payments: runbook (Sprint 6, S6-B4)

Payment is by hand (bank, JazzCash, Easypaisa); no gateway is involved.

1. **Set up once.** In Settings fill `paymentInstructions` (plain text, shown to sellers), `supportEmail` (the address that is emailed when a seller says "I paid"),
   `graceDays` (default 7). `ensure-indexes` builds the unique partial index `seller_open_unique` on
   `subscriptionPayments` (one open payment per seller).
2. **Seller flow.** Billing page: Upgrade (the server writes the amount = the plan's price) -> pay outside the platform -> "I have paid" (method, reference, optional https receipt link).
3. **Who confirms.** Owner and finance admins, in the console under Subscription payments (the admin levels of S6-B6); only the owner voids a confirmed payment.
   Check the money is in the account, tick the box, give a note, Confirm. The plan is active for one month (a renewal while active extends from the current period end).
   A double confirm has one effect; the second click is a 409. Reject needs a reason (5+ characters) and the seller is emailed it. Void takes a confirmed payment back only while nothing else changed the subscription.
4. **Grace and expiry.** The expiry job ([Step 7](#step-7-scheduled-jobs)) runs daily with `{"apply": true}`. It emails "ending in 7 days" once per period, moves an unpaid period to grace for `graceDays`,
   then to expired (Free limits, nothing deleted) and emails "expired" once. A downgrade the seller asked for (pending plan) is applied at the period end: Free at once,
   a cheaper paid plan as grace until its price is paid. Cancel at period end skips grace. Cancel wins over a pending downgrade.
5. **Carry-over.** Automatic charging of subscriptions comes with the payment-gateways epic; Stripe subscription code stays behind its flag.

## Accounts (Sprint 4 EP-08)

### Deploy notes

1. Deploy the seller backend and the admin backend together ([Step 4](#step-4-deploy-the-apps-in-this-order)): a token now carries `tv` (tokenVersion), and both check
   the account on every request. Tokens issued before have no `tv` and keep working (read as 0).
2. Right after the seller backend deploy, mark the existing sellers verified once with `mark-sellers-verified` ([Step 5](#the-data-steps-in-this-order), step 6).
3. Set `APP_BASE_URL_SELLER` (seller backend) and `APP_BASE_URL_ADMIN` (admin backend), so the reset and
   verification links point to the right site.

### Admin levels (Sprint 6, S6-B6, D-118)

Every admin account has a level; the admin backend checks a capability on every route (one matrix: `packages/auth/src/admin-levels.ts`; the server
enforces it, the console only hides what a level cannot use). Where the matrix is silent the answer is deny. The full matrix: [docs/architecture/CAPABILITY_MAP.md](../architecture/CAPABILITY_MAP.md).

| Level | May |
| --- | --- |
| `owner` | everything, including admin users (invite, change level, disable) and the audit export |
| `finance` | subscription payments (list, confirm, reject), payouts, commission and reports, plans (read) |
| `operations` | sellers and stores (read, status, store limit), sync and outbox retry, plans (read), settings (read) |
| `customer_support` | orders (read only, safe fields), sellers (read), tickets and the contact inbox (Sprint 7) |

- **The first owner** is created by `create-admin` ([Step 5](#the-first-admin-account-co-05)). An admin with no level is read as an owner, so nothing locks out on upgrade.
- **One-time migration** for existing admins: `migrate-admin-levels` ([Step 5](#the-data-steps-in-this-order), step 3; dry run by default; `--apply` writes `adminLevel: owner` on accounts with
  no level; a database whose name does not contain `throwaway` needs `--i-know-this-is-real`). Safe to run twice. Root script: `pnpm migrate:admin-levels`.
- **Invite** (Admin users page, owner only): the person gets an email with a link that works once for 7 days (needs `APP_BASE_URL_ADMIN`); they set the password on
  `/accept-invite`. **Forgot / reset password** are at `/forgot-password` and `/reset-password`.
- **Protections:** the last active owner cannot be disabled or demoted; nobody changes their own level or disables themselves; every change is in the audit log.
  A level change or a disable applies on the next request (the account is read on every request, there is no cache).
- **Audit export** (owner only): Audit log, Export CSV (UTF-8 with BOM, at most 5000 rows; cells starting with = + - @ are guarded). Each export is itself audited.

### Limits (shared MongoDB counters, D-081)

| Route | Limit |
| --- | --- |
| Login (seller and admin) | 10 failures per account and 30 per IP in 15 minutes; then 429 with `Retry-After`. A success clears the account counter, not the IP counter. |
| Forgot password | 5 per hour per IP, 3 per hour per email |
| Reset password, verify email | 10 per hour per IP |
| Resend verification | 3 per hour per account |

### Per-IP limits: the client address (Sprint 4, D-097)

The seller portal and the admin console call their backend server to server, so the backend sees the frontend's
address, not the browser's. The frontend therefore resolves the browser's address and signs it
(`x-markaz-client-address`, scope `account-portal`, valid 60 seconds). The backend believes it only with a valid
signature. Deploy settings:

| App | Set |
| --- | --- |
| Seller frontend | `CLIENT_ADDRESS_SIGNING_SECRET` (the same value as the seller backend's) and `TRUSTED_PROXY_HOPS=1` on Vercel |
| Seller backend | `CLIENT_ADDRESS_SIGNING_SECRET` (already set for the storefront; one value serves both) |
| Admin frontend | `CLIENT_ADDRESS_SIGNING_SECRET` (the same value as the admin backend's) and `TRUSTED_PROXY_HOPS=1` on Vercel |
| Admin backend | `CLIENT_ADDRESS_SIGNING_SECRET` |

Use `TRUSTED_CLIENT_IP_HEADER` instead of `TRUSTED_PROXY_HOPS` only behind a proxy that always sets that header itself.
When no address can be known (no secret, or no setting), the per-IP bucket is skipped and only the per-account or
per-email bucket applies. There is never one shared bucket for unknown callers.

**Set `TRUSTED_PROXY_HOPS` on both portals. Do not leave it out.** With neither `TRUSTED_PROXY_HOPS` nor
`TRUSTED_CLIENT_IP_HEADER`, the portal reads "the address of the connection itself", and behind a proxy or Vercel that is
the proxy's address, not the shopper's. It signs that one address for every visitor, so **all portal users share one
per-IP bucket**: a handful of forgot-password requests (5 per hour) or failed logins (30 per 15 minutes) from anyone
locks every seller out of those pages with "Too many attempts". The Sprint 4 verification hit exactly this. After a deploy
check it: open `/forgot-password` from two different networks; both must work, and one must not use up the other's five.

## Content: articles and pages (Sprint 7)

A store has a **blog** and **static pages**. Sellers write both in the dashboard (Blog, Pages); shoppers read them on the store's own host.

- **Articles** (`/blog`, `/blog/<slug>`): blog articles only. A draft is private. Publishing sets the publish date once and keeps it. Written through
  `api/storeArticles`; the storefront reads only published blog articles (`GET /api/storefront/v1/stores/:id/articles`, `.../articles/:slug`).
- **Pages** (`/pages/<slug>`): about, contact, shipping, returns, privacy, or any page the seller writes. Written through `api/storePages`. A page can be
  linked in the footer (`showInFooter`, ordered by `sortOrder`). The words `products`, `cart`, `checkout`, `track`, `favourites`, `search`, `collections`, `blog`,
  `pages`, `account`, `api`, `orders` and `feedback` cannot be a page address.
- **Default pages are never created for a seller.** Opening the Pages screen creates nothing; each of the five templates is made only when the seller chooses
  "Create from template", as a draft. The templates live in `packages/platform-kit/src/page-templates.ts`. The legal ones (returns, privacy) carry visible
  `[[EDIT: ...]]` placeholders: the editor warns while one is in the text and asks for confirmation before publishing it.
- **About and contact without a page** (S11-B9d2): a store with no page at `/pages/about` shows the About text of its own settings (else a 404); `/pages/contact`
  shows the contact form and the store's own contacts. Never platform copy (`settingsPageOf`, `packages/storefront-data/src/domain/store-pages.ts`). A store that has a
  page there, even a draft, never falls back (a draft is a 404).
- **The text format** is plain text with a small Markdown subset: `#`, `##`, `###` headings (shown as h2 to h4), `**bold**`, `*italic*`, `-` and `1.` lists,
  `[text](https://link)` links (http, https, mailto, tel only) and `![alt](https://image)` pictures (https only; in the dashboard they must be files of the
  store's own media library). Everything else is plain text: raw HTML is never rendered, it is shown as the letters it is made of. Up to 50,000 characters. The
  parser is `packages/platform-kit/src/content-markdown.ts`; the seller backend, the dashboard preview and the storefront all use it.
- **Caching**: the storefront reads the blog and the pages under the store's `static` cache tag. Every publish, unpublish, edit and delete of an article or page
  makes the seller backend purge that tag (`revalidateStore`), so a change shows at once. Needs `STOREFRONT_URL` and `REVALIDATE_SECRET` on the seller backend.
- **Sitemap and robots**: every live store serves `/sitemap.xml` (home, products, blog, each published article and page) and `/robots.txt` on its own host. A
  store that is not live, and any preview, is closed.
- **Indexes** (`ensure-indexes`): a unique `{store, slug}` on `storepages` (and `storearticles` already had one), plus
  `{store, mediaRefs}` on both, so a media file used by an article or a page can never be deleted.

## Store tax (Sprint 8, S8-B1, D-118)

A store can charge **one** tax on its orders. It is deliberately simple. AoaKhareedLou only calculates what the seller enters; it does not know the seller's tax
rules, and the settings screen says so ("Check your own tax rules; AoaKhareedLou only calculates what you enter").

- **PKR only, whole rupees.** There is no other currency and no paisa.
- **Off by default.** A store that never saved tax, and every store that existed before Sprint 8, charges none. The settings group is `tax` of
  `PATCH /api/stores/:id` (Store settings, Tax tab), kept in `store.storefront.tax`: `enabled` (default false), `ratePercent` (0 to 100, at most 2 decimals),
  `mode` (`exclusive` or `inclusive`) and `label` (plain text, 1 to 20 characters, no `<` or `>`, default `Tax`). The group is strict: a rate with 3 decimals,
  a negative rate, a rate over 100, an unknown key, or turning tax on with no rate is a 400 that names the field and writes nothing. The owner and a manager may
  change it (it is not an owner-only setting); a save is a compare-and-set on the store revision, is audited, and purges the storefront cache once.
- **One rate for the whole store.** No per-product or per-city rates, no tax classes, no tax ID on the invoice.
- **Exclusive** (default): the prices are before tax and the tax is **added**: `total = subtotal - discount + tax + delivery`.
  **Inclusive**: the prices already contain the tax, so it is **extracted and shown** and the total is unchanged: `tax = round(taxable x rate / (100 + rate))`.
  Exclusive is `tax = round(taxable x rate / 100)`.
- **What is taxed.** `taxable = subtotal - discount` (the discount comes off first; a discount equal to the subtotal leaves no tax). **Delivery is never taxed.**
- **The one rounding rule.** Round half up, applied **once** to the whole tax amount of the order, never per line (`packages/contracts/src/tax.ts`, integer
  arithmetic on hundredths of a percent). The server calculation (`lib/storefront/pricing.ts`, shared by the cart quote and the order) is the only source:
  a total or a tax sent by the browser is ignored, and a card payment is charged the order total, which holds an exclusive tax.
- **Commission.** The commission base is `subtotal - discount` and **never includes tax** (D-089). The CommissionEntry code is not touched: a refund or a
  return changes nothing about that.
- **Old orders keep tax 0.** An order stores its own snapshot (`taxAmount`, `taxMode`, `taxRatePercent`, `taxLabel`); an order from before Sprint 8 has none of
  these fields and reads as tax 0 everywhere. Changing the store's tax later never rewrites an order. No data migration and no new index.
- **Where it shows.** Cart drawer and checkout (the line is the store's label, "Tax (included)" for an inclusive tax, hidden at 0), the order confirmation
  and the customer order lookup, the seller's order detail and slips, and the order emails (the line is left out when the tax is 0). The customer tracking
  answer shows no money by design and is unchanged.
- **Returns.** The refund cap of a return is its tax-free base plus its **proportional share of an exclusive tax** (an inclusive price already contains
  it, so nothing is added). Shares are the difference of two running amounts, so the shares of all the returns of an order add up to exactly the tax paid. The
  commission reversal keeps reading the tax-free base.

## Store team: staff roles and invites (Sprint 8, S8-B2, D-118)

- **Roles.** `owner` (the account that owns the store) and the staff roles: `manager` (everything except the owner-only list), `staff` (orders, products with their
  categories and media, inventory), `support` (orders view and customer notes, returns, customers, review replies, contact inbox and tickets) and `cashier` (the point of sale). **Owner-only:** the
  settings groups payments, fraud, domain and payout, go-live, billing and plan, API keys, team, earnings, payouts and commission data. The tax group is writable by the
  owner and a manager. The one matrix is `packages/auth/src/seller-capabilities.ts` (`sellerCan(role, capability)`): a missing or unknown role, and an unknown capability, are denied.
  The full matrix and every route's capability: [docs/architecture/CAPABILITY_MAP.md](../architecture/CAPABILITY_MAP.md).
- **Membership** is the `storemembers` collection (`packages/db-schemas/src/models/store-member.ts`). `ensure-indexes` builds three unique PARTIAL indexes
  ({store,user} for rows with a user, {store,email} for status invited, {tokenHash} for rows with a hash) and {user,status}.
- **Every request reads the member row from the database** (no cache), so disabling or removing a member takes effect on their very next request.
  `resolveStoreAccess` (`lib/data-plane.ts`) answers `{ storeId, role, isOwner }`; `resolveOwnedStoreId` keeps answering the store id. Every store route passes the
  capability it needs (`apps/seller/backend/src/lib/route-capabilities.ts`, swept in S8-B3): a member whose role lacks it gets 403 `CAPABILITY_DENIED`. A route that
  passes no capability is owner-only on purpose, and an active member is refused there with 403 `NOT_OWNER_YET`.
- **Invites.** Owner-only, 7 days, one open invite per email per store, the owner's own email is refused, seats come from the plan (`limits.staffSeats`: Free 0, Growth 3; invited and
  active members count, a disabled one does not; 403 `PLAN_LIMIT_REACHED`). The token is 32 random bytes: only its SHA-256 hash is stored, the raw value is in the emailed
  link `<APP_BASE_URL_SELLER>/accept-invite?token=...` alone. An unknown, expired, used or other-account token is one neutral 400 `INVITE_INVALID`.
- **Routes:** `GET|POST /api/stores/:id/team[/invite]`, `PATCH .../team/:memberId`, `POST .../team/:memberId/{resend,disable,enable,remove}`, `GET /api/team/invite?token=`, `POST /api/team/accept`.

## Referrals and storefront counters (Sprint 8, S8-B5 and S8-B6, D-118)

### Referrals
- Platform settings (admin console, Settings): `referralRewardMonths` (default 1; **0 turns referrals off**: no new referral rows, and no reward is given) and
  `referralMonthlyCap` (default 5).
- **`referralMonthlyCap` is read in two places.** At signup it is the most NEW referral rows one referrer can get in a Pakistan day (from midnight, Asia/Karachi). At reward time it is the most REWARDS one
  referrer can receive in a Pakistan calendar month. A referral past the monthly cap is `capped` and is never rewarded later.
- **The reward** is given when the referred seller's FIRST subscription payment with an amount above 0 is confirmed. It is a `subscriptioncredits` row: added at once to the
  referrer's running paid period, else at the referrer's next confirmed payment. It never grants a plan. Whole calendar months (31 January + 1 month = end of February).
- A reward-time self-referral (accounts' and stores' emails and phones) or a suspended or blocked referrer makes the row `refused`.
- **Voiding the payment that earned a reward does not take the reward back.** The audit entry `referral.payment_voided_after_reward` and the note on the admin Referrals page
  say so; the owner decides by hand. An audit entry `referral.credit_failed` means a row is `rewarded` but no months were stored: add them by hand.
- A reward that lengthens a referrer's period changes their subscription, so the referrer's own last payment can then no longer be voided in the console (`SUBSCRIPTION_CHANGED`).
- Admin console: **Referrals** (owner and finance), with a CSV of rewards.

### Storefront counters
- Anonymous and first-party: no cookie, no visitor id, no IP, no personal data. `dailystats` (store, Pakistan day: visits, productViews, addToCart, checkoutStarts, orders) and
  `productdailystats` (store, product slug, day: views; at most 500 slugs per store and day). MongoDB removes rows 400 days after their day (TTL index).
  Days are Pakistan days (Asia/Karachi) since Sprint 13 (CO-165); rows written before keep their UTC day label until they expire.
- **A visit** is one `page_view` per browser session of one store: a `sessionStorage` flag remembers it was sent (a new tab, or a closed and reopened one, is a new visit).
  With `sessionStorage` blocked, no visit is counted. Nothing is counted on demo hosts, in a seller's preview, or when the browser sends Do Not Track.
- `orders` is counted by the server when a NEW order is created, whatever the browser allows, so it can exceed what the other counters suggest.
- Flow: browser -> `POST /api/storefront/events` (storefront) -> `POST /api/storefront/v1/events` (seller backend, 60 a minute per client address and store).

**Deploy:** `ensure-indexes` builds the TTLs, the one-row-per-day indexes, the referral reward slot, the one-credit-per-referral rule
and `users.referralCode_unique` (S8-B5). Without it they do not exist.

## Analytics and reports (Sprint 8, S8-B7, D-118)

### What is counted
- **A visit** is one `page_view` per browser session of one store (a `sessionStorage` flag; a new tab is a new visit). Product views, add to cart and started checkouts are
  counted as they happen; **orders** are counted by the server when a new order is created.
- These are **counters, not people**. One visitor can view many products or order twice, and an order from a browser with Do Not Track has no counted visit, so a funnel
  step can be larger than the one before; its percentage is then shown as 100.
- **Not counted or stored:** no IP address, no cookie, no visitor id, no personal data; nothing from a seller's preview, a demo store, or a browser that sends Do Not Track.
- **Retention:** `dailystats` and `productdailystats` rows are removed by MongoDB 400 days after their day (TTL index).

### The analytics page (owner and managers)
- 7, 30 or 90 days (Pakistan days since Sprint 13, CO-165): the funnel, visits per day, top products by views and by orders, revenue, order status and cities.
- Orders counted: every status but `cancelled`. Revenue: every status but `cancelled` and `returned`, the order total in whole rupees (`lib/analytics-rules.ts`).

### The sales report (owner and managers; analytics and orders pages)
- `GET /api/stores/:id/reports/sales?from&to&status&method`. Dates are **Pakistan days**, at most **366** (without dates: the last 366). `method`: `cod` (also an order with no
  recorded method) or `card`.
- Columns: Order number, Date (ISO, UTC), Status, Payment method, Subtotal, Discount, Delivery, Tax, Total, Commission. Commission is the ledger's entries for the order net of
  reversals (0 for cash on delivery at 0%; empty when no entry exists yet). **No customer name, phone, email or address.**
- At most **10000** rows, newest first. A cut file has the header `X-Report-Truncated: 1` and a first line saying so.
- CSV in UTF-8 with a BOM; text cells starting `= + - @`, tab or CR are guarded. Each download is audited (`report.sales_exported`: who, role, filters, row count, truncated).

### Admin overview
- Visits and orders per day for the last 14 days (Pakistan days), summed over every store.

**Deploy:** `ensure-indexes` builds the `{day}` index on `dailystats`.

## Themes (Sprint 7, S7-B7)

**What a seller sees.** Stiletto, Milli, Rang and Noor. The Online store page lists the themes in `listSellerThemes()` (installed, available, not hidden), with a preview of the saved
look and an Appearance section for colours, fonts and the words on the home page. farooq is "coming soon" (its page answers 404, CO-171). Sprint 11 (D-127) removed the three old themes completely; a store that still holds one of
their slugs is an unknown theme: the storefront and the theme API render it with Stiletto (never a 500 or a blank page) until the migration in [Step 5](#old-themes-to-stiletto-and-reserved-addresses-sprint-11) moves it.

**What a seller may change in Stiletto** (store settings group `themeConfig`, stored in `store.storefront.themeConfig`, one live version, saved with one PATCH):

| Field | Rule |
| --- | --- |
| `primaryColor`, `accentColor` | A hex colour, `#rgb` or `#rrggbb` in any case, stored as lower-case `#rrggbb`. Nothing else (no names, `rgb()`, `url()`). |
| `fontFamily` | A NAME from the whitelist `theme` (Stiletto's own fonts), `system`, `serif`, `rounded`, `mono`. The theme maps it to a fixed font stack (`THEME_FONT_STACKS` in `packages/contracts/src/theme-config.ts`). The seller never sends a CSS string. |
| `heroTitle` (80), `heroSubtitle` (160), `heroCtaLabel` (30), `announcementText` (120) | Plain text, no `<` or `>`. Rendered as React text nodes. |
| `heroCtaLink` | A path on the store (starts with `/`, never `//`) or an `https://` address. Never `javascript:`, `data:`, `http:`. |
| `heroImage` | A media id of the SELLER'S OWN store (an image, not a video). Another store's file or an unknown id is a 422 `THEME_CONFIG_IMAGE_INVALID`. A picture in use cannot be deleted (media registry feature `themeConfig`). |
| `announcementEnabled`, `showFeatured`, `showCategories`, `showReviews`, `showBlog` | Switches (all on by default). `showBlog` hides the footer Blog link. |

The group is strict: an unknown key is a 400 naming it. `themeConfig: null` resets everything to the defaults. The storefront validates the config AGAIN and fills the
defaults, and colours and the font reach the page only as CSS custom properties built from validated values (`themeStyleVars`), never as a style string.

**Draft and preview.** The store settings have one live version of the config (there is no saved draft), so the editor has a small "preview before saving" drawing of the
Stiletto header and hero that updates as you type, and after saving the existing preview button shows the real store through the preview token (D-019).

**Plans.** Every theme is on every plan (owner decision 2026-11-28, Sprint 11 S11-B1). The D-118 "premium themes" plan feature no longer applies: there is no
`limits.premiumThemes`, no plan check when a theme is chosen, and `GET /api/themes` reports no `premium` or `locked` flag. A Free seller can pick any theme. A plan
document written before Sprint 11 may still carry `limits.premiumThemes`; it keeps loading and the field is ignored. No other plan limit changed.

**Adding a theme later: checklist.**
1. Manifest entry in `packages/platform-kit/src/themes/manifest.ts` (slug, label, `tier: "free"`, `status`, `installed: true`, `supportsCardCheckout`, `previewImage`). The tier is not a plan gate.
2. The theme package `themes/<slug>` (contract `@markaz/storefront-theme-kit`), registered in the six storefront places (root README, "How a theme is registered"). Give the package a
   `test` script (see `themes/stiletto/test/run-checks.mjs`) so its checks run in `pnpm test` (CO-101).
3. Its config schema: add the fields it lets sellers change to `packages/contracts/src/theme-config.ts` (or a sibling file) with the same rules: hex colours, font NAMES from a whitelist,
   plain text, safe links, media ids of the store; keep the update schema strict; add the group to `SETTINGS_GROUPS` (`apps/seller/frontend/lib/settings-groups.ts`) and the writer
   in `apps/seller/backend/src/lib/store-settings.ts`. Register any image the config holds in `lib/media-usage.ts`.
4. A preview image in `apps/storefront/public/theme-previews/` and the gallery data; check the theme in the [Theme Lab](#theme-lab-sprint-11-d-126-local-only-never-deployed) with the DEFAULT config; the public `/demo/<slug>` pages were removed (S11-B9d1).
5. Tests: contracts (valid, invalid, injection), the theme's `*.check.ts` and the seller route test.

## Custom domain runbook (Sprint 7, S7-B6)

How a seller's own domain (for example `shop.zara.pk`) reaches the storefront, and what the platform owner does. The variables: [Custom domains](#custom-domains-sprint-7-s7-b5-all-optional).

**How it works.** The seller connects a domain on the Domain page and sets two DNS records: a CNAME (or an A record for a bare domain) that points to us, and a
TXT record `_akl-verify.<domain>` that proves they own it. "Check now" reads the live DNS; when both are right the backend adds the domain to the Vercel
project (S7-B5) and the domain is `verified`. From then on the storefront serves the domain EXACTLY like `<slug>.<root>`: the middleware sends the host to the
same `/tenant/<key>` routes (home, product, cart, checkout, track, pages, blog, `sitemap.xml`, `robots.txt`) and the store is looked up by the host through the
seller backend (`GET /api/storefront/v1/stores/by-key/<host>?by=domain`). Only a VERIFIED domain resolves: an unknown, pending, failed or disconnected host gets the
same "store unavailable" page. The platform subdomain keeps working; the verified domain is the canonical address (canonical links, sitemap, robots.txt), and the
seller can switch on "send visitors to my own domain" to redirect the platform address to it with a 308.

**The record name before Sprint 17** started with the platform's previous name. "Check now" still accepts a record under that name, so a domain that was connected or
half connected before the change keeps working and nobody has to edit their DNS; the Domain page shows only `_akl-verify`.

**What the owner does, once.**
1. Set `CUSTOM_DOMAIN_CNAME_TARGET` (for example `cname.vercel-dns.com`, the value Vercel shows for the project) and, for bare domains, `CUSTOM_DOMAIN_A_TARGET`
   (Vercel's A record address) on the seller backend. Set `VERCEL_API_TOKEN` and `VERCEL_PROJECT_ID` (the STOREFRONT project) so verified domains are added to Vercel
   by the backend. Without them a stub is used: the check passes on the TXT record alone and nothing is added to Vercel, so the domain would not serve.
2. On the storefront set `ROOT_DOMAIN` and `PLATFORM_HOSTNAMES` as before. Behind Vercel nothing else is needed. Behind your own proxy set `TRUSTED_PROXY_HOPS` or
   `TRUSTED_CLIENT_IP_HEADER` too: without them `x-forwarded-host` is ignored and the `Host` header is the host (a forged forwarded header cannot pick a store).
3. Make sure the storefront project accepts any host (Vercel: the domains the backend adds are attached to the project; no wildcard is needed for custom domains).
4. SSL: the host issues the certificate (Vercel does it automatically once the domain's DNS points at it). Nothing to do here; a domain whose DNS is wrong has no
   certificate and the browser warns, which the Domain page's "Check now" explains in plain words.

**What the seller does.** Buys the domain, opens the DNS settings of the company they bought it from, adds the two records the Domain page shows, waits a few
minutes (sometimes hours), presses "Check now". A plan without a custom domain (Free) is refused with an upgrade message. A seller whose plan LAPSES keeps a
domain that is already verified (a live shop is never switched off silently); they lose only the ability to connect another, and can disconnect any time.

**Testing without a real domain.**
- Hosts-file names: add `127.0.0.1 shop1.localtest.me` (and `shop2.localtest.me` for a second store) to your hosts file (`C:\Windows\System32\drivers\etc\hosts`,
  `/etc/hosts`). `*.localtest.me` already resolves to 127.0.0.1 without a hosts entry. Open `http://shop1.localtest.me:3000`.
- The storefront treats any host that is not `ROOT_DOMAIN` or one of its subdomains as a custom domain candidate. With `ROOT_DOMAIN=localhost:3000`, `shop1.localtest.me`
  is one. A store resolves only after its domain is `verified`: in a development database connect `shop1.localtest.me` on the Domain page (the DNS check needs
  a real resolver, so for local work set the store's `customDomainStatus` to `verified` in the database by hand, or run the seller backend with a test resolver).
- Two stores on two hosts must show their own data, carts and orders: open both in one browser and check. Cookies are host-only (no `Domain` attribute) and the cart is
  stored per origin.
- `*.localhost` names (for example `zara.localhost:3000`) are store subdomains, not custom domains. The preview cookie works there only; a custom host never takes a preview.
- The redirect (308) is meant for production: it keeps no port, so in local development leave "send visitors to my own domain" off.

## Caching: what is kept, for how long (Sprint 12, S12-B6)

The settings to set and check are in [Step 6](#settings-that-make-the-cache-work-carry-over-co-53); the architecture in [docs/architecture/ARCHITECTURE.md](../architecture/ARCHITECTURE.md).

### The design in one page

- **The shopper's page is never cached as a page.** Store pages read the shopper's cookies and headers (preview, colour mode, the banner closed) and differ per host, so they are `private, no-store`. The cart quote, the checkout, the order, tracking, returns and every preview carry `Cache-Control: no-store` and no cache tag; they are always read fresh.
- **What the storefront server keeps is the backend's catalogue reads**, in Next.js's data cache, each under tags: the store record (300 s), the product list, a product, the categories (600 s; a search 60 s), the blog and pages, the store's settings and theme, and the platform banner, plans and theme. The seller backend (and, for the platform's own content, the admin backend) purges those tags on every save: a price, a stock figure, a theme, a page. Tags drop the copy **at once**.
- **A time window is in the key of every kept read.** The storefront adds `x-mz-window: floor(now / 60 s)` to each cached backend request, so a copy from an older minute is never used: it is read again before the page renders. This is the worst case if a purge never arrives (a wrong secret, a down storefront, a failed network call): **a change shows within 60 seconds**. Cost: at most one extra backend read per kept URL per minute. Previews, quotes, favourites and orders carry no window because they are never kept.
- **The platform banner** is an in-process copy in each storefront server (it cannot be reached by tags): fresh for 30 seconds and never used after 60 seconds (it was 6 hours). The admin's banner save purges the `platform-banner` tag, which clears that copy at once.
- **The public plans** (pricing pages) are kept under the tag `public-plans`; creating, editing or archiving a plan in the admin console purges it.
- **Money and stock are safe from the cache.** The order is always priced on the server from the live catalogue, and the stock is taken with a conditional write (`stockQuantity >= quantity`), so a sold-out product cannot be bought from an old page. The order may also carry `expectedTotal`, the total the shopper was shown (cash on delivery, sent by the storefront checkout): if the server's total is another number it answers `409 PRICE_CHANGED` with the new `total` and creates nothing; the checkout says "The price changed, please check your order." with the new total and needs a fresh press of Place order. Without the field (API v1, the POS, older pages) nothing changes.

### Reading the cache's state

- A purge that cannot be sent is logged by the backend as a failure **without the address or the secret**; the page changes anyway within 60 seconds.
- `.next/cache/fetch-cache` on a self-hosted storefront gets one small file per kept URL for each minute it is visited (about 4.4 KB; the numbers are in `docs/project/sprints/sprint-12/reports/S12-B6_REPORT.md`), and Next never removes them. The storefront therefore cleans the folder itself (S12-B7): **every 10 minutes it deletes the entries last written more than 30 minutes ago** (their minute is over, so nothing can read them). It starts with the server, does nothing when `VERCEL` is set, never stops the server (one failure is logged once, then it tries again quietly) and touches only regular files of that folder. **`FETCH_CACHE_CLEANUP=off`** switches it off (optional; in the storefront's `.env.example`).
- The web apps' own (browser-side) query cache is memory only: it is cleared on sign-out, on a sign-in as another account (in every open tab), on a store switch and on a role change, and nothing of it is written to the browser's storage.

## Backup and retention policy (Sprint 6, EP-29)

- **Backups are the owner's step**, not the code's: turn on Atlas continuous or scheduled snapshots for the shared database, and a Cloudinary backup of
  the media account. Neither is configured in the repository.
- **Restore runbook, on a THROWAWAY database only, never on production:** (1) restore the Atlas snapshot into a NEW cluster or database whose name contains
  `throwaway`; (2) point a copy of the env files at it; (3) run `ensure-indexes` dry run, then check counts of `users`, `stores`, `orders`, `commissionEntries`
  and `subscriptionPayments` against the source; (4) open the consoles against it and read the audit log; (5) delete it. A real recovery is a
  decision of the owner and Atlas support, made from the snapshot, not by running these scripts on production.

| Data | Kept | Purged by |
| --- | --- | --- |
| Commission ledger (`commissionEntries`) | forever, append-only | never |
| Audit log (`audit-log`) | forever | never |
| Subscription payments | forever | never |
| Sent emails (notification outbox) | 90 days | `retention/run` |
| Sent sync events (sync outbox) | 30 days | `retention/run` |
| Stock history | 365 days | `retention/run` |
| Products in seller trash | 365 days (never one an admin took down or deleted) | `retention` and `retention/run` |
| Closed tickets (Sprint 7) | 730 days after they were closed | `retention/run` |
| Closed contact messages (Sprint 7) | 365 days after they were closed (open, new and read messages are kept) | `retention/run` |
| Handled platform contact messages (Sprint 17) | 90 days after an admin marked them handled in the console (open ones, also very old ones and re-opened ones, are kept) | `retention/run` |

Every period lives in `apps/seller/backend/src/lib/retention-policy.ts`. A run is a dry run unless it is told to apply, removes at most 500 rows per kind,
and writes one audit line (`retention.run`) with the counts.

## The platform's name and brand (Sprint 15 phase 7B)

The platform is called **AoaKhareedLou** (one word, capital A, K and L). The built-in default lives in ONE place, `packages/contracts/src/brand.ts` (`PLATFORM_NAME_DEFAULT`); the logo mark path lives there too, and `brand/` holds the source files (`brand/README.md` says how to replace the logo).

- **Rename from the admin console:** Settings, Appearance, **Platform name** (owner level only, 2 to 40 characters of plain text). It changes the website footer, page titles, share cards and structured data, the seller portal and admin console lockups and titles, and the e-mails sent from now on. Legal pages, e-mail templates that were already saved and printed documents keep the name they were made with. The change is audited (`platform_name.update`).
- **What is NOT the brand and is kept on purpose** (`pnpm check:brand --list` shows the guard's allow-list): the npm scope `@markaz/*`, package and folder names, the cookie names `mz-*`, database and collection names, environment variable names, internal route names, the repository name.
- **Guard:** `pnpm check:brand` fails when the previous name (in any capitalisation of the brand, or the bare previous word) appears in user-facing source.
- **Owner TODO (never invented here, CO-210):** the real domain (`ROOT_DOMAIN` on the storefront and the seller backend, and the CNAME target), the support and sender e-mail addresses (and the old name in the comments of the four `.env.example` files), the mobile bundle ids `com.markazify.admin` / `com.markazify.seller` and the app slugs `markazify-admin` / `markazify-seller` (Play Store and EAS), and the reserved-slug list entry `markazify`. The source has no address and no DNS record name with the previous name; the one exception is the old TXT record name that "Check now" still accepts. A database that was seeded before this change keeps its old site-content and legal text until it is edited in the admin console.

## Theme Lab (Sprint 11, D-126): local only, never deployed

`apps/theme-lab` (`@markaz/theme-lab`) is where storefront themes are designed and tested on seeded fake data before they touch AoaKhareedLou. It needs
no database, no `.env`, no secret and no network: its pictures are generated SVG data URIs and `next/image` allows no remote host.

- Start: `pnpm --filter @markaz/theme-lab dev` (or `pnpm dev:theme-lab`), then open http://localhost:3100/lab. Every other path of the lab
  (`/`, `/products`, `/cart`, ...) is a store page drawn by the chosen theme, so the theme's own links and cart work inside the frames.
- One theme full screen at its own address: http://localhost:3100/preview/<slug> (for example `/preview/stiletto` or `/preview/milli`;
  `/preview/<slug>/products` opens that page). A small floating toggle (bottom right) changes theme, mode and accent; it
  is hidden inside the /lab frames and in screenshots. A theme's own static files (`/theme-assets/<slug>/...`, for example Stiletto's logos)
  are read from `apps/storefront/public/theme-assets`, so nothing is copied.
- The shell: theme, light/dark/system (only the modes the theme has), accent preset (only the ones the theme declares in `THEME_APPEARANCE`),
  data state (normal, empty, error, slow, sold out), theme config (font, hero title, announcement), 360/768/1280 px frames and a page list
  with the catalogue's edge cases (long name, Urdu, sold out, no picture, ten pictures, many variants).
- Data: `apps/theme-lab/lab.config.ts` holds the ONE switch, `LAB_DATA_SOURCE`: `"mock"` (the default) is the storefront-data mock transport over
  seeded MockFixtures (seed `LAB_SEED`, the same catalogue on every run); `"remote"` is the real remote transport (switched on in S11-B9).
  Pages load through the same `@markaz/storefront-data/server` loaders as the storefront and render inside the same `StorefrontProvider`.
- Themes stay in `themes/<slug>` workspace packages that both the lab and the storefront import; register a new theme in `apps/theme-lab/lib/themes.ts`
  and `lib/theme-slugs.ts` too (see `docs/themes/THEME_STANDARD.md` for the storefront places).
- Screenshots: with the lab running, `pnpm --filter @markaz/theme-lab screenshots` saves every page for every theme, mode and width into
  `apps/theme-lab/screenshots/` (git-ignored). Playwright is a dev dependency; download its browser once locally with
  `pnpm --filter @markaz/theme-lab exec playwright install chromium`. CI never downloads it.
- Never deployed: the root `pnpm build` filters it out (`--filter=!@markaz/theme-lab`), the CI build matrix does not list it, and
  `apps/theme-lab/vercel.json` turns Vercel deployments off (`git.deploymentEnabled: false`, `ignoreCommand: exit 0`). Do not create a Vercel
  project for it. No other app may import it (a check fails if one does). Its type check and checks still run in CI with every workspace.

## Mobile apps (V2) (Sprint 9, D-123, D-124)

**V2: not part of the V1 launch.** The mobile API stays off (`MOBILE_API_ENABLED` unset) until Mobile v2 has passed on a phone (CO-195).

Two Android apps built with React Native and Expo SDK 58 (TypeScript, Hermes, New Architecture): `apps/seller/mobile` and `apps/admin/mobile`.
What they share lives in `packages/mobile-kit` (API client, sign-in session, cache, offline queue, design tokens). The API is described in
`docs/api/mobile-api-v1.md`.

- Node 22.13 or newer on the 22 line, or 24.3 or newer on the 24 line (Expo's tooling needs it).
- `pnpm install` at the root installs them too. **No pnpm setting was changed** (no `node-linker`, no `.npmrc`): Expo's Metro config resolves the workspace
  packages with pnpm's normal isolated layout. Do not switch to `node-linker=hoisted`: it would change how the web apps resolve their packages as well.
- The apps use React Native's React version; the web apps keep their own React. pnpm keeps them apart.

### Run an app on a real phone (Expo Go)

No Android Studio and no emulator are needed.

1. Install Expo Go for **SDK 58** on the phone from https://expo.dev/go (the Play Store build can lag behind a new SDK).
2. Put the phone and the computer on the same Wi-Fi. If Windows asks, allow Node on private networks.
3. Start the backend the app talks to: `pnpm dev:seller-backend` (port 4001), or `pnpm dev:admin` (port 4010) for the admin app, with `MOBILE_API_ENABLED=true`.
4. In another terminal: `pnpm --filter @markaz/seller-mobile start` (or `@markaz/admin-mobile`), then scan the QR code with Expo Go.

With no address set, the app talks to the computer Expo Go loaded it from. To point it elsewhere, copy the app's `.env.example` to `.env` in the app's folder
and set `EXPO_PUBLIC_API_URL` (seller) or `EXPO_PUBLIC_ADMIN_API_URL` (admin). `EXPO_PUBLIC_SELLER_PORTAL_URL` is the website the seller app's
"Contact support" button opens. These values are built into the app and readable by anyone: never a secret.

### Admin app sign-in

An admin signs in with their password and then a code from an authenticator app (Google Authenticator, Aegis, or similar). The first sign-in on a phone
sets it up and shows ten recovery codes once. For a lost authenticator with no codes an owner calls `POST /api/admin/users/:id/reset-second-factor` with
a `reason` (the console has no button for this yet).

### What Expo Go cannot do

- **Remote push notifications.** They need an installed build, made in Expo's cloud with EAS (`npx eas-cli build --profile preview --platform android`
  from the app's folder; `eas.json` is there). Owner steps first: an Expo account and `npx eas-cli init`, which adds the project id push needs. Everything
  else works in Expo Go.
- **Android push also needs Firebase (FCM).** Add each package id to a Firebase project, put its `google-services.json` in the app's folder and name it in
  `app.json` (`expo.android.googleServicesFile`), then upload the service account key with `npx eas-cli credentials` (Android, FCM V1). The service account key
  is a secret: never put it in the repository. Steps: `docs/project/sprints/sprint-9/reports/S9-DEVICE-CHECKLIST.txt`, items 30 to 33.
- The app's own icon, name and package id appear only in a build, not in Expo Go.

### Checks

```
pnpm --filter @markaz/mobile-kit --filter @markaz/seller-mobile --filter @markaz/admin-mobile run type-check
```

The same filters take `lint` and `test` (jest). `pnpm --filter @markaz/seller-mobile run export:android` builds the Hermes bundle into the app's `dist/`
(not in git). CI runs all of these in the "Mobile apps" job.

### Offline (seller app, D-124)

Screens opened before can be read without a network. Three changes can be made offline and wait on the phone: an order status, an order note and a stock
count (Settings, "Pending changes"). They are sent once, in order, when the network returns; if the record changed meanwhile the seller chooses which value
wins. Everything else says it needs the network. Speed and release checks: `docs/api/mobile-performance.md`.

### Release builds and the signing key (owner steps)

- Build the Play Store bundle with EAS (`eas build --platform android --profile production`). A release build refuses a server address that is not `https`.
- The **app signing key** is the owner's: let EAS keep it or upload your own, keep a backup outside the repository, and never commit a keystore.
- Package ids: `com.markazify.seller` and `com.markazify.admin` (the "update the app" screen links to these Play Store pages). Raise `version` and
  `android.versionCode` in `app.json` for every release. Set the minimum app version in the console settings only after the new build is in the store.
- On the phone: the refresh token is kept in Android's encrypted storage; cached screens and queued changes are in the app's private storage, are removed on
  sign-out or when the device is revoked, and are excluded from Android backups (`allowBackup: false`).
