# Route map

Every page and every API route of the five deployed web apps, read from the `app/` folders on 2026-12-23 (branch `sprint-13-refactor`) and compared with them again on 2026-12-26 (Sprint 16) and 2026-12-27 (Sprint 17).
Route groups such as `(dashboard)` do not appear in a URL and are left out; `[id]` is a path parameter, `[[...path]]` an optional catch-all.
Who may call each route: [CAPABILITY_MAP.md](CAPABILITY_MAP.md). The architecture: [ARCHITECTURE.md](ARCHITECTURE.md).

| App | Folder | Port | Pages | API routes |
| --- | --- | --- | ---: | ---: |
| Storefront | `apps/storefront/app` | 3000 | 35 | 20 |
| Seller portal | `apps/seller/frontend/app` | 3002 | 51 | 121 |
| Seller backend | `apps/seller/backend/src/app` | 4001 | 0 | 226 |
| Admin backend | `apps/admin/backend/src/app` | 4010 | 1 | 86 |
| Admin console | `apps/admin/frontend/app` | 4020 | 27 | 64 |

How to read it:

- **Storefront.** The marketing website lives at the root (`/`, `/pricing`, `/themes` ...). A store's pages are under `/tenant/[tenantKey]/...`, but no shopper types that: `apps/storefront/middleware.ts` rewrites `<slug>.<root domain>/products` (or a verified custom domain) to `/tenant/<key>/products`. `/api/storefront/*` is the storefront's own server side for the browser (cart quote, orders, tracking, returns, reviews, events, contact); it calls the seller backend's `/api/storefront/v1/*`. `/api/revalidate` receives cache purges.
- **Seller portal.** Dashboard pages are under `/s/[storeId]/...`. `/api/proxy/*` and `/api/dashboard/*` forward to the seller backend with the session; the portal holds no data of its own.
- **Seller backend.** `/api/storefront/v1/*` serves the storefront (public, rate limited); `/api/stores/[id]/*` and the other store routes serve the portal (session + capability); `/api/internal/*` is machine to machine (admin backend signature or cron secret); `/api/v1/*` is the public read-only API ([api-v1.md](../api/api-v1.md)); `/api/mobile/v1/*` is the V2 seller app API (404 unless `MOBILE_API_ENABLED=true`).
- **Admin backend.** `/api/admin/*` serves the console (admin session + capability); `/api/admin/mobile/v1/*` is the V2 admin app API; `/api/internal/*` is called by the seller backend and the scheduler; `/api/webhooks/stripe` by Stripe.
- **Admin console.** Its `/api/*` routes forward to the admin backend's `/api/admin/*` with the session.

To refresh this list after adding a route, list the `page.tsx` and `route.ts` files of each `app/` folder again (the method column is the `GET`, `POST` ... functions a route file exports).

## Storefront (`apps/storefront/app`, port 3000)

### Pages (35)

| Path |
| --- |
| `/` |
| `/about` |
| `/concepts/a` |
| `/concepts/b` |
| `/concepts/c` |
| `/contact` |
| `/features` |
| `/legal/cookies` |
| `/legal/privacy` |
| `/legal/refunds` |
| `/legal/terms` |
| `/page-not-found` |
| `/pricing` |
| `/site-preview/[[...path]]` |
| `/store-not-found` |
| `/store-unavailable` |
| `/tenant/[tenantKey]` |
| `/tenant/[tenantKey]/[...missing]` |
| `/tenant/[tenantKey]/blog` |
| `/tenant/[tenantKey]/blog/[slug]` |
| `/tenant/[tenantKey]/cart` |
| `/tenant/[tenantKey]/checkout` |
| `/tenant/[tenantKey]/collections` |
| `/tenant/[tenantKey]/collections/[handle]` |
| `/tenant/[tenantKey]/favourites` |
| `/tenant/[tenantKey]/feedback` |
| `/tenant/[tenantKey]/orders/[orderId]` |
| `/tenant/[tenantKey]/pages/[slug]` |
| `/tenant/[tenantKey]/products` |
| `/tenant/[tenantKey]/products/[slug]` |
| `/tenant/[tenantKey]/search` |
| `/tenant/[tenantKey]/track` |
| `/theme-preview/[theme]` |
| `/themes` |
| `/themes/[slug]` |

### API routes (20)

| Path | Methods |
| --- | --- |
| `/api/contact` | POST |
| `/api/revalidate` | POST |
| `/api/storefront/abandoned-cart` | POST |
| `/api/storefront/cart/quote` | POST |
| `/api/storefront/contact` | POST |
| `/api/storefront/events` | POST |
| `/api/storefront/orders` | POST |
| `/api/storefront/orders/confirmation` | POST |
| `/api/storefront/orders/lookup` | POST |
| `/api/storefront/orders/return-eligibility` | POST |
| `/api/storefront/orders/returns` | POST |
| `/api/storefront/orders/review-eligibility` | POST |
| `/api/storefront/orders/reviews` | POST |
| `/api/storefront/orders/track` | POST |
| `/api/storefront/preview/exit` | POST |
| `/api/storefront/products` | GET |
| `/api/storefront/reviews` | POST |
| `/store-temporarily-unavailable` | GET |
| `/tenant/[tenantKey]/robots.txt` | GET |
| `/tenant/[tenantKey]/sitemap.xml` | GET |

## Seller portal (`apps/seller/frontend/app`, port 3002)

### Pages (51)

| Path |
| --- |
| `/` |
| `/accept-invite` |
| `/forgot-password` |
| `/login` |
| `/reset-password` |
| `/s/[storeId]` |
| `/s/[storeId]/abandoned-carts` |
| `/s/[storeId]/account` |
| `/s/[storeId]/analytics` |
| `/s/[storeId]/api-keys` |
| `/s/[storeId]/billing` |
| `/s/[storeId]/blocklist` |
| `/s/[storeId]/blog` |
| `/s/[storeId]/blog/[id]` |
| `/s/[storeId]/blog/new` |
| `/s/[storeId]/broadcast` |
| `/s/[storeId]/categories` |
| `/s/[storeId]/customers` |
| `/s/[storeId]/customers/[key]` |
| `/s/[storeId]/discounts` |
| `/s/[storeId]/domain` |
| `/s/[storeId]/earnings` |
| `/s/[storeId]/inbox` |
| `/s/[storeId]/inventory` |
| `/s/[storeId]/media` |
| `/s/[storeId]/online-store` |
| `/s/[storeId]/orders` |
| `/s/[storeId]/orders/[id]` |
| `/s/[storeId]/orders/print` |
| `/s/[storeId]/pages` |
| `/s/[storeId]/pages/[id]` |
| `/s/[storeId]/pages/new` |
| `/s/[storeId]/pos` |
| `/s/[storeId]/pos/receipts/[saleId]` |
| `/s/[storeId]/products` |
| `/s/[storeId]/products/[id]` |
| `/s/[storeId]/products/import` |
| `/s/[storeId]/products/new` |
| `/s/[storeId]/referrals` |
| `/s/[storeId]/returns` |
| `/s/[storeId]/reviews` |
| `/s/[storeId]/store` |
| `/s/[storeId]/support` |
| `/s/[storeId]/support/[id]` |
| `/s/[storeId]/support/new` |
| `/s/[storeId]/team` |
| `/signup` |
| `/stores` |
| `/stores/new` |
| `/unsubscribe` |
| `/verify-email` |

### API routes (121)

| Path | Methods |
| --- | --- |
| `/api/account/email` | POST |
| `/api/account/me` | GET, PATCH |
| `/api/account/notification-prefs` | GET, PATCH |
| `/api/account/password` | POST |
| `/api/account/sessions/revoke-others` | POST |
| `/api/auth/forgot-password` | POST |
| `/api/auth/login` | POST |
| `/api/auth/logout` | GET, POST |
| `/api/auth/resend-verification` | POST |
| `/api/auth/reset-password` | POST |
| `/api/auth/signup` | POST |
| `/api/auth/verify-email` | POST |
| `/api/dashboard/alerts` | GET |
| `/api/dashboard/alerts/[id]/read` | POST |
| `/api/dashboard/alerts/read-all` | POST |
| `/api/dashboard/alerts/unread-count` | GET |
| `/api/dashboard/analytics` | GET |
| `/api/dashboard/commission` | GET |
| `/api/dashboard/contactMessages` | GET |
| `/api/dashboard/contactMessages/[id]` | GET, PATCH |
| `/api/dashboard/contactMessages/[id]/reply` | POST |
| `/api/dashboard/discounts` | GET, POST |
| `/api/dashboard/discounts/[id]` | PATCH |
| `/api/dashboard/earnings` | GET |
| `/api/dashboard/home` | GET |
| `/api/dashboard/inventory` | GET |
| `/api/dashboard/inventory/adjust` | POST |
| `/api/dashboard/inventory/history` | GET |
| `/api/dashboard/orders` | GET |
| `/api/dashboard/orders/[id]` | GET |
| `/api/dashboard/orders/[id]/cancel` | POST |
| `/api/dashboard/orders/[id]/label` | GET |
| `/api/dashboard/orders/[id]/notes` | POST |
| `/api/dashboard/orders/[id]/payment` | POST |
| `/api/dashboard/orders/[id]/status` | POST |
| `/api/dashboard/orders/[id]/tracking` | POST |
| `/api/dashboard/orders/print` | GET |
| `/api/dashboard/plan-usage` | GET |
| `/api/dashboard/plans` | GET |
| `/api/dashboard/preview-token` | POST |
| `/api/dashboard/products` | GET, POST |
| `/api/dashboard/products/[id]` | GET, PATCH, DELETE |
| `/api/dashboard/products/[id]/duplicate` | POST |
| `/api/dashboard/products/[id]/publish` | POST |
| `/api/dashboard/products/[id]/restore` | POST |
| `/api/dashboard/products/[id]/unpublish` | POST |
| `/api/dashboard/products/export` | GET |
| `/api/dashboard/products/import` | POST |
| `/api/dashboard/referrals` | GET |
| `/api/dashboard/returns` | GET |
| `/api/dashboard/returns/[id]` | PATCH |
| `/api/dashboard/reviews` | GET |
| `/api/dashboard/reviews/[id]` | PATCH |
| `/api/dashboard/reviews/[id]/reply` | POST |
| `/api/dashboard/storeArticles` | GET, POST |
| `/api/dashboard/storeArticles/[id]` | GET, PATCH, DELETE |
| `/api/dashboard/storePages` | GET, POST |
| `/api/dashboard/storePages/[id]` | GET, PATCH, DELETE |
| `/api/dashboard/storePages/from-template` | POST |
| `/api/dashboard/subscription` | GET |
| `/api/dashboard/subscription/cancel` | POST |
| `/api/dashboard/subscription/downgrade` | POST |
| `/api/dashboard/subscription/instructions` | GET |
| `/api/dashboard/subscription/payments` | POST |
| `/api/dashboard/subscription/payments/[id]/proof` | GET |
| `/api/dashboard/subscription/payments/claim` | POST |
| `/api/dashboard/tickets` | GET, POST |
| `/api/dashboard/tickets/[id]` | GET |
| `/api/dashboard/tickets/[id]/[action]` | POST |
| `/api/proxy/categories` | GET, POST |
| `/api/proxy/categories/[id]` | PATCH, DELETE |
| `/api/proxy/domain` | GET |
| `/api/proxy/domain/connect` | POST |
| `/api/proxy/domain/disconnect` | POST |
| `/api/proxy/domain/verify` | POST |
| `/api/proxy/media` | GET, POST |
| `/api/proxy/media/[id]` | PATCH, DELETE |
| `/api/proxy/media/[id]/usage` | GET |
| `/api/proxy/stores/[id]` | PATCH |
| `/api/proxy/stores/[id]/abandoned-carts` | GET |
| `/api/proxy/stores/[id]/abandoned-carts/[cartId]` | PATCH, DELETE |
| `/api/proxy/stores/[id]/api-keys` | GET, POST |
| `/api/proxy/stores/[id]/api-keys/[keyId]/revoke` | POST |
| `/api/proxy/stores/[id]/blocklist` | GET, POST |
| `/api/proxy/stores/[id]/blocklist/[contactId]` | DELETE |
| `/api/proxy/stores/[id]/broadcast` | GET, POST |
| `/api/proxy/stores/[id]/broadcast/preview` | POST |
| `/api/proxy/stores/[id]/customers` | GET |
| `/api/proxy/stores/[id]/customers/[key]` | GET |
| `/api/proxy/stores/[id]/customers/[key]/addresses` | GET |
| `/api/proxy/stores/[id]/customers/[key]/note` | PATCH |
| `/api/proxy/stores/[id]/customers/export` | GET |
| `/api/proxy/stores/[id]/go-live` | POST |
| `/api/proxy/stores/[id]/orders/[orderId]/confirmation` | POST |
| `/api/proxy/stores/[id]/pos/context` | GET |
| `/api/proxy/stores/[id]/pos/pin` | PUT |
| `/api/proxy/stores/[id]/pos/products` | GET |
| `/api/proxy/stores/[id]/pos/sales` | GET, POST |
| `/api/proxy/stores/[id]/pos/sales/[saleId]` | GET |
| `/api/proxy/stores/[id]/pos/sales/[saleId]/refunds` | POST |
| `/api/proxy/stores/[id]/pos/sales/[saleId]/void` | POST |
| `/api/proxy/stores/[id]/pos/shifts` | GET, POST |
| `/api/proxy/stores/[id]/pos/shifts/[shiftId]/close` | POST |
| `/api/proxy/stores/[id]/readiness` | GET |
| `/api/proxy/stores/[id]/reports/sales` | GET |
| `/api/proxy/stores/[id]/returns` | GET |
| `/api/proxy/stores/[id]/returns/[returnId]` | GET |
| `/api/proxy/stores/[id]/returns/[returnId]/approve` | POST |
| `/api/proxy/stores/[id]/returns/[returnId]/receive` | POST |
| `/api/proxy/stores/[id]/returns/[returnId]/refund` | POST |
| `/api/proxy/stores/[id]/returns/[returnId]/reject` | POST |
| `/api/proxy/stores/[id]/settings` | GET |
| `/api/proxy/stores/[id]/team` | GET |
| `/api/proxy/stores/[id]/team/[memberId]` | PATCH |
| `/api/proxy/stores/[id]/team/[memberId]/[action]` | POST |
| `/api/proxy/stores/[id]/team/invite` | POST |
| `/api/proxy/themes` | GET |
| `/api/team/accept` | POST |
| `/api/team/invite` | GET |
| `/api/unsubscribe` | POST |
| `/api/workspace/stores` | POST |

## Seller backend (`apps/seller/backend/src/app`, port 4001)

### API routes (226)

| Path | Methods |
| --- | --- |
| `/api/alerts` | GET |
| `/api/alerts/[id]/read` | POST |
| `/api/alerts/read-all` | POST |
| `/api/alerts/unread-count` | GET |
| `/api/analytics` | GET |
| `/api/auth/forgot-password` | POST |
| `/api/auth/resend-verification` | POST |
| `/api/auth/reset-password` | POST |
| `/api/auth/verify-email` | POST |
| `/api/billing/checkout` | POST |
| `/api/categories` | GET, POST |
| `/api/categories/[id]` | GET, PATCH, DELETE |
| `/api/contactMessages` | GET |
| `/api/contactMessages/[id]` | GET, PATCH |
| `/api/contactMessages/[id]/reply` | POST |
| `/api/discounts` | GET, POST |
| `/api/discounts/[id]` | GET, PATCH |
| `/api/health` | GET |
| `/api/internal/accounts/status` | POST |
| `/api/internal/accounts/store-limit` | POST |
| `/api/internal/commission/backfill` | GET, POST |
| `/api/internal/commission/report` | GET |
| `/api/internal/kpi` | POST |
| `/api/internal/media/orphans` | POST |
| `/api/internal/moderation/delete` | POST |
| `/api/internal/moderation/permanent-delete` | POST |
| `/api/internal/moderation/products` | GET |
| `/api/internal/moderation/restore` | POST |
| `/api/internal/moderation/reviews` | GET |
| `/api/internal/moderation/reviews/hide` | POST |
| `/api/internal/moderation/reviews/unhide` | POST |
| `/api/internal/moderation/takedown` | POST |
| `/api/internal/notifications/flush` | GET, POST |
| `/api/internal/orders` | POST |
| `/api/internal/orders/detail` | POST |
| `/api/internal/payouts` | GET, POST |
| `/api/internal/payouts/balances` | GET |
| `/api/internal/payouts/details` | POST |
| `/api/internal/payouts/finish` | POST |
| `/api/internal/payouts/void` | POST |
| `/api/internal/plans/sellers` | POST |
| `/api/internal/referrals` | POST |
| `/api/internal/referrals/export` | POST |
| `/api/internal/retention` | POST |
| `/api/internal/retention/admin` | POST |
| `/api/internal/retention/run` | POST |
| `/api/internal/subscription-payments` | GET |
| `/api/internal/subscription-payments/confirm` | POST |
| `/api/internal/subscription-payments/proof` | GET |
| `/api/internal/subscription-payments/reject` | POST |
| `/api/internal/subscription-payments/void` | POST |
| `/api/internal/subscriptions/expire` | GET, POST |
| `/api/internal/support/contact/detail` | POST |
| `/api/internal/support/contact/list` | POST |
| `/api/internal/support/contact/status` | POST |
| `/api/internal/support/tickets/detail` | POST |
| `/api/internal/support/tickets/list` | POST |
| `/api/internal/support/tickets/reply` | POST |
| `/api/internal/support/tickets/status` | POST |
| `/api/internal/sync/digest` | POST |
| `/api/internal/sync/receive` | POST |
| `/api/internal/traffic` | POST |
| `/api/inventory` | GET |
| `/api/inventory/adjust` | POST |
| `/api/inventory/history` | GET |
| `/api/media` | GET, POST |
| `/api/media/[id]` | PATCH, DELETE |
| `/api/media/[id]/usage` | GET |
| `/api/mobile/v1/alerts` | GET |
| `/api/mobile/v1/alerts/[id]/read` | POST |
| `/api/mobile/v1/alerts/read-all` | POST |
| `/api/mobile/v1/auth/login` | POST |
| `/api/mobile/v1/auth/logout` | POST |
| `/api/mobile/v1/auth/refresh` | POST |
| `/api/mobile/v1/customers` | GET |
| `/api/mobile/v1/customers/[key]` | GET |
| `/api/mobile/v1/dashboard` | GET |
| `/api/mobile/v1/devices` | GET |
| `/api/mobile/v1/devices/[id]/revoke` | POST |
| `/api/mobile/v1/devices/push-token` | POST |
| `/api/mobile/v1/orders` | GET |
| `/api/mobile/v1/orders/[id]` | GET |
| `/api/mobile/v1/orders/[id]/notes` | POST |
| `/api/mobile/v1/orders/[id]/status` | POST |
| `/api/mobile/v1/products` | GET |
| `/api/mobile/v1/products/[id]` | GET |
| `/api/mobile/v1/products/[id]/price` | POST |
| `/api/mobile/v1/products/[id]/stock` | POST |
| `/api/mobile/v1/push-settings` | GET, PATCH |
| `/api/mobile/v1/stores` | GET |
| `/api/orders` | GET |
| `/api/orders/[id]` | GET |
| `/api/orders/[id]/cancel` | POST |
| `/api/orders/[id]/notes` | POST |
| `/api/orders/[id]/payment` | POST |
| `/api/orders/[id]/tracking` | POST |
| `/api/orders/[id]/transition` | POST |
| `/api/orders/print` | GET |
| `/api/plans` | GET |
| `/api/preview-token` | POST |
| `/api/products` | GET, POST |
| `/api/products/[id]` | GET, PATCH, DELETE |
| `/api/products/[id]/duplicate` | POST |
| `/api/products/[id]/publish` | POST |
| `/api/products/[id]/restore` | POST |
| `/api/products/[id]/unpublish` | POST |
| `/api/products/export` | GET |
| `/api/products/import` | POST |
| `/api/referrals` | GET |
| `/api/returns` | GET |
| `/api/returns/[id]` | GET, PATCH |
| `/api/reviews` | GET |
| `/api/reviews/[id]` | GET, PATCH |
| `/api/reviews/[id]/reply` | POST |
| `/api/signup` | POST |
| `/api/storeArticles` | GET, POST |
| `/api/storeArticles/[id]` | GET, PATCH, DELETE |
| `/api/storefront/v1/contact` | POST |
| `/api/storefront/v1/events` | POST |
| `/api/storefront/v1/plans` | GET |
| `/api/storefront/v1/platform-payments` | GET |
| `/api/storefront/v1/platform-theme` | GET |
| `/api/storefront/v1/site-content` | GET |
| `/api/storefront/v1/site-content/preview` | GET |
| `/api/storefront/v1/stores/[id]/abandoned-cart` | PUT |
| `/api/storefront/v1/stores/[id]/articles` | GET |
| `/api/storefront/v1/stores/[id]/articles/[slug]` | GET |
| `/api/storefront/v1/stores/[id]/cart/quote` | POST |
| `/api/storefront/v1/stores/[id]/categories` | GET |
| `/api/storefront/v1/stores/[id]/contact` | POST |
| `/api/storefront/v1/stores/[id]/orders` | POST |
| `/api/storefront/v1/stores/[id]/orders/[number]/return-eligibility` | GET |
| `/api/storefront/v1/stores/[id]/orders/[number]/returns` | POST |
| `/api/storefront/v1/stores/[id]/orders/[number]/review-eligibility` | GET |
| `/api/storefront/v1/stores/[id]/orders/[number]/reviews` | POST |
| `/api/storefront/v1/stores/[id]/orders/confirmation` | POST |
| `/api/storefront/v1/stores/[id]/orders/lookup` | POST |
| `/api/storefront/v1/stores/[id]/orders/track` | POST |
| `/api/storefront/v1/stores/[id]/pages` | GET |
| `/api/storefront/v1/stores/[id]/pages/[slug]` | GET |
| `/api/storefront/v1/stores/[id]/platform-banner` | GET |
| `/api/storefront/v1/stores/[id]/products` | GET |
| `/api/storefront/v1/stores/[id]/products/[slug]` | GET |
| `/api/storefront/v1/stores/[id]/products/[slug]/reviews` | GET |
| `/api/storefront/v1/stores/by-key/[key]` | GET |
| `/api/storePages` | GET, POST |
| `/api/storePages/[id]` | GET, PATCH, DELETE |
| `/api/storePages/from-template` | POST |
| `/api/stores` | GET, POST |
| `/api/stores/[id]` | GET, PATCH |
| `/api/stores/[id]/abandoned-carts` | GET |
| `/api/stores/[id]/abandoned-carts/[cartId]` | PATCH, DELETE |
| `/api/stores/[id]/api-keys` | GET, POST |
| `/api/stores/[id]/api-keys/[keyId]/revoke` | POST |
| `/api/stores/[id]/blocklist` | GET, POST |
| `/api/stores/[id]/blocklist/[contactId]` | DELETE |
| `/api/stores/[id]/branding/[kind]` | POST |
| `/api/stores/[id]/broadcast` | GET, POST |
| `/api/stores/[id]/broadcast/preview` | POST |
| `/api/stores/[id]/commission` | GET |
| `/api/stores/[id]/customers` | GET |
| `/api/stores/[id]/customers/[key]` | GET |
| `/api/stores/[id]/customers/[key]/addresses` | GET |
| `/api/stores/[id]/customers/[key]/note` | PATCH |
| `/api/stores/[id]/customers/export` | GET |
| `/api/stores/[id]/domain` | GET |
| `/api/stores/[id]/domain/connect` | POST |
| `/api/stores/[id]/domain/disconnect` | POST |
| `/api/stores/[id]/domain/verify` | POST |
| `/api/stores/[id]/earnings` | GET |
| `/api/stores/[id]/go-live` | POST |
| `/api/stores/[id]/orders/[orderId]/confirmation` | POST |
| `/api/stores/[id]/plan-usage` | GET |
| `/api/stores/[id]/pos/context` | GET |
| `/api/stores/[id]/pos/pin` | PUT |
| `/api/stores/[id]/pos/products` | GET |
| `/api/stores/[id]/pos/sales` | GET, POST |
| `/api/stores/[id]/pos/sales/[saleId]` | GET |
| `/api/stores/[id]/pos/sales/[saleId]/refunds` | POST |
| `/api/stores/[id]/pos/sales/[saleId]/void` | POST |
| `/api/stores/[id]/pos/shifts` | GET, POST |
| `/api/stores/[id]/pos/shifts/[shiftId]/close` | POST |
| `/api/stores/[id]/readiness` | GET |
| `/api/stores/[id]/reports/sales` | GET |
| `/api/stores/[id]/returns` | GET |
| `/api/stores/[id]/returns/[returnId]` | GET |
| `/api/stores/[id]/returns/[returnId]/approve` | POST |
| `/api/stores/[id]/returns/[returnId]/receive` | POST |
| `/api/stores/[id]/returns/[returnId]/refund` | POST |
| `/api/stores/[id]/returns/[returnId]/reject` | POST |
| `/api/stores/[id]/settings` | GET |
| `/api/stores/[id]/team` | GET |
| `/api/stores/[id]/team/[memberId]` | PATCH |
| `/api/stores/[id]/team/[memberId]/disable` | POST |
| `/api/stores/[id]/team/[memberId]/enable` | POST |
| `/api/stores/[id]/team/[memberId]/remove` | POST |
| `/api/stores/[id]/team/[memberId]/resend` | POST |
| `/api/stores/[id]/team/invite` | POST |
| `/api/subscription` | GET |
| `/api/subscription/cancel` | POST |
| `/api/subscription/downgrade` | POST |
| `/api/subscription/instructions` | GET |
| `/api/subscription/payments` | POST |
| `/api/subscription/payments/[id]/proof` | GET |
| `/api/subscription/payments/claim` | POST |
| `/api/team/accept` | POST |
| `/api/team/invite` | GET |
| `/api/themes` | GET |
| `/api/tickets` | GET, POST |
| `/api/tickets/[id]` | GET |
| `/api/tickets/[id]/close` | POST |
| `/api/tickets/[id]/reply` | POST |
| `/api/unsubscribe` | POST |
| `/api/users/login` | POST |
| `/api/users/me` | GET, PATCH |
| `/api/users/me/email` | POST |
| `/api/users/me/notification-prefs` | GET, PATCH |
| `/api/users/me/password` | POST |
| `/api/users/me/sessions/revoke-others` | POST |
| `/api/v1/orders` | GET |
| `/api/v1/orders/[id]` | GET |
| `/api/v1/products` | GET |
| `/api/v1/products/[id]` | GET |
| `/api/webhooks/stripe-orders` | POST |
| `/api/workspace` | GET |
| `/api/workspace/stores` | GET, POST |

## Admin backend (`apps/admin/backend/src/app`, port 4010)

### Pages (1)

| Path |
| --- |
| `/` |

### API routes (86)

| Path | Methods |
| --- | --- |
| `/api/admin/audit` | GET |
| `/api/admin/audit/export` | GET |
| `/api/admin/commission/default` | GET, PUT |
| `/api/admin/commission/history` | GET |
| `/api/admin/commission/ledger` | GET |
| `/api/admin/commission/rates` | GET |
| `/api/admin/commission/report` | GET |
| `/api/admin/commission/stores/[id]` | GET, PUT, DELETE |
| `/api/admin/contact-messages` | GET |
| `/api/admin/contact-messages/[id]` | GET |
| `/api/admin/contact-messages/[id]/status` | POST |
| `/api/admin/invite/accept` | POST |
| `/api/admin/me` | GET |
| `/api/admin/mobile/v1/auth/login` | POST |
| `/api/admin/mobile/v1/auth/logout` | POST |
| `/api/admin/mobile/v1/auth/refresh` | POST |
| `/api/admin/mobile/v1/devices` | GET |
| `/api/admin/mobile/v1/devices/[id]/revoke` | POST |
| `/api/admin/mobile/v1/devices/push-token` | POST |
| `/api/admin/mobile/v1/push-settings` | GET, PATCH |
| `/api/admin/notifications/failed` | GET |
| `/api/admin/notifications/retry` | POST |
| `/api/admin/orders` | GET |
| `/api/admin/orders/[id]` | GET |
| `/api/admin/overview` | GET |
| `/api/admin/overview/traffic` | GET |
| `/api/admin/password/forgot` | POST |
| `/api/admin/password/reset` | POST |
| `/api/admin/payouts` | GET, POST |
| `/api/admin/payouts/[id]/finish` | POST |
| `/api/admin/payouts/[id]/void` | POST |
| `/api/admin/payouts/balances` | GET |
| `/api/admin/payouts/details` | POST |
| `/api/admin/platform-appearance` | GET, PUT |
| `/api/admin/products` | GET |
| `/api/admin/products/[action]` | POST |
| `/api/admin/referrals` | GET |
| `/api/admin/referrals/export` | GET |
| `/api/admin/retention` | POST |
| `/api/admin/reviews` | GET |
| `/api/admin/reviews/[action]` | POST |
| `/api/admin/sellers` | GET |
| `/api/admin/sellers/[id]/status` | POST |
| `/api/admin/sellers/[id]/store-limit` | GET, POST |
| `/api/admin/sellers/plans` | GET |
| `/api/admin/session` | POST |
| `/api/admin/settings` | GET, PATCH |
| `/api/admin/site-content` | GET |
| `/api/admin/site-content/[key]` | GET, PUT |
| `/api/admin/site-content/[key]/preview` | POST |
| `/api/admin/site-content/[key]/publish` | POST |
| `/api/admin/site-content/[key]/restore` | POST |
| `/api/admin/site-content/[key]/unpublish` | POST |
| `/api/admin/site-content/media` | POST |
| `/api/admin/storefront-banner` | GET, PUT |
| `/api/admin/stores` | GET |
| `/api/admin/stores/[id]` | GET |
| `/api/admin/stores/[id]/status` | POST |
| `/api/admin/subscription-payments` | GET |
| `/api/admin/subscription-payments/[id]/confirm` | POST |
| `/api/admin/subscription-payments/[id]/proof` | GET |
| `/api/admin/subscription-payments/[id]/reject` | POST |
| `/api/admin/subscription-payments/[id]/void` | POST |
| `/api/admin/subscription-plans` | GET, POST |
| `/api/admin/subscription-plans/[id]` | PATCH |
| `/api/admin/subscription-plans/[id]/archive` | POST |
| `/api/admin/sync/outbox` | GET |
| `/api/admin/sync/retry` | POST |
| `/api/admin/tickets` | GET |
| `/api/admin/tickets/[id]` | GET |
| `/api/admin/tickets/[id]/reply` | POST |
| `/api/admin/tickets/[id]/status` | POST |
| `/api/admin/users` | GET, POST |
| `/api/admin/users/[id]/disable` | POST |
| `/api/admin/users/[id]/enable` | POST |
| `/api/admin/users/[id]/level` | POST |
| `/api/admin/users/[id]/reset-second-factor` | POST |
| `/api/internal/governance/update` | POST |
| `/api/internal/notifications/flush` | GET, POST |
| `/api/internal/stores/go-live` | POST |
| `/api/internal/stripe/checkout-session` | POST |
| `/api/internal/sync/digest` | POST |
| `/api/internal/sync/drain` | GET, POST |
| `/api/internal/sync/receive` | POST |
| `/api/internal/sync/repair` | POST |
| `/api/webhooks/stripe` | POST |

## Admin console (`apps/admin/frontend/app`, port 4020)

### Pages (27)

| Path |
| --- |
| `/` |
| `/accept-invite` |
| `/account` |
| `/audit` |
| `/commission` |
| `/contact` |
| `/forgot-password` |
| `/login` |
| `/orders` |
| `/platform-banner` |
| `/products` |
| `/referrals` |
| `/reset-password` |
| `/retention` |
| `/reviews` |
| `/sellers` |
| `/settings` |
| `/settings/appearance` |
| `/site-content` |
| `/site-content/[key]` |
| `/stores` |
| `/stores/[id]` |
| `/subscription-payments` |
| `/subscriptions` |
| `/support` |
| `/sync` |
| `/users` |

### API routes (64)

| Path | Methods |
| --- | --- |
| `/api/audit` | GET |
| `/api/audit/export` | GET |
| `/api/commission/default` | GET, PUT |
| `/api/commission/history` | GET |
| `/api/commission/ledger` | GET |
| `/api/commission/rates` | GET |
| `/api/commission/report` | GET |
| `/api/commission/stores/[id]` | GET, PUT, DELETE |
| `/api/contact-messages` | GET |
| `/api/contact-messages/[id]` | GET |
| `/api/contact-messages/[id]/status` | POST |
| `/api/invite/accept` | POST |
| `/api/me` | GET |
| `/api/notifications/failed` | GET |
| `/api/notifications/retry` | POST |
| `/api/orders` | GET |
| `/api/orders/[id]` | GET |
| `/api/overview` | GET |
| `/api/overview/traffic` | GET |
| `/api/password/forgot` | POST |
| `/api/password/reset` | POST |
| `/api/payouts` | GET, POST |
| `/api/payouts/[id]/finish` | POST |
| `/api/payouts/[id]/void` | POST |
| `/api/payouts/balances` | GET |
| `/api/payouts/details` | POST |
| `/api/platform-appearance` | GET, PUT |
| `/api/products` | GET |
| `/api/products/[action]` | POST |
| `/api/referrals` | GET |
| `/api/referrals/export` | GET |
| `/api/retention` | POST |
| `/api/reviews` | GET |
| `/api/reviews/[action]` | POST |
| `/api/sellers` | GET |
| `/api/sellers/[id]/status` | POST |
| `/api/sellers/[id]/store-limit` | GET, POST |
| `/api/sellers/plans` | GET |
| `/api/session` | POST, DELETE |
| `/api/settings` | GET, PATCH |
| `/api/site-content` | GET |
| `/api/site-content/[key]` | GET, PUT |
| `/api/site-content/[key]/preview` | POST |
| `/api/site-content/[key]/publish` | POST |
| `/api/site-content/[key]/restore` | POST |
| `/api/site-content/[key]/unpublish` | POST |
| `/api/site-content/media` | POST |
| `/api/storefront-banner` | GET, PUT |
| `/api/stores` | GET |
| `/api/stores/[id]` | GET |
| `/api/stores/[id]/status` | POST |
| `/api/subscription-payments` | GET |
| `/api/subscription-payments/[id]/[action]` | POST |
| `/api/subscription-payments/[id]/proof` | GET |
| `/api/subscription-plans` | GET, POST |
| `/api/subscription-plans/[id]` | PATCH |
| `/api/subscription-plans/[id]/archive` | POST |
| `/api/sync/outbox` | GET |
| `/api/sync/retry` | POST |
| `/api/tickets` | GET |
| `/api/tickets/[id]` | GET |
| `/api/tickets/[id]/[action]` | POST |
| `/api/users` | GET, POST |
| `/api/users/[id]/[action]` | POST |
