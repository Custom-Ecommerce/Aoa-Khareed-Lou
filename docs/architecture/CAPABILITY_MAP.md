# Capability map

Who may do what, generated from the code on 2026-12-23 (branch `sprint-13-refactor`) and compared with it again on 2026-12-26 (Sprint 16) and 2026-12-27 (Sprint 17). The code is the source: when this page and the code disagree, the code wins.
The routes themselves: [ROUTE_MAP.md](ROUTE_MAP.md).

There are two separate permission systems:

| | Admin levels (platform staff) | Seller roles (a store's team) |
| --- | --- | --- |
| The one matrix | `packages/auth/src/admin-levels.ts` (`ADMIN_CAPABILITY_MATRIX`, `adminCan`) | `packages/auth/src/seller-capabilities.ts` (`SELLER_CAPABILITY_MATRIX`, `sellerCan`) |
| Checked by | the admin backend on every route (`authorizeAdmin(request, capability)` in `apps/admin/backend/src/lib/admin-session.ts`) | the seller backend on every store route (`resolveStoreAccess` / `resolveOwnedStoreId` in `apps/seller/backend/src/lib/data-plane.ts` and `lib/owned-store.ts`) |
| Route list | below: the capability each route file passes to `authorizeAdmin` | `apps/seller/backend/src/lib/route-capabilities.ts` (`ROUTE_CAPABILITIES`); `test/route-capabilities.test.ts` fails when a route is missing from it or does not pass its capability |
| Unknown level, role or capability | denied (an admin account with **no** level is read as `owner`, so nobody is locked out after the Sprint 6 upgrade) | denied |
| The screens | the admin console hides what a level cannot use; the server still checks | the seller portal hides menu items by role (`apps/seller/frontend/lib/role-access.ts`); the server still checks |
| Read on | every request (no cache: a level change applies on the next request) | every request (the member row is read each time) |

In the tables "yes" means allowed and "·" means denied. "owner-only" marks seller capabilities no staff role can ever hold.

The admin routes without an admin session are: the sign-in, sign-out, password and invite flows (`/api/admin/session`, `/api/admin/password/*`, `/api/admin/invite/accept`, `/api/admin/mobile/v1/auth/*`: public, rate limited), the internal routes called by the seller backend or a scheduler (`/api/internal/*`: an internal signature, the sync signature or a cron secret) and the Stripe webhook (Stripe's signature).

In the seller route list, `account` means any signed-in user (not tied to a store), `public` needs no session (storefront API, sign in, health, unsubscribe, signed webhooks), `system` is machine to machine (internal signature or cron secret), and `owner-only` reads the store by its owner on purpose.

## Admin levels (`packages/auth/src/admin-levels.ts`)

| Capability | owner | finance | operations | customer_support |
| --- | --- | --- | --- | --- |
| `overview.read` | yes | yes | yes | · |
| `orders.read` | yes | · | · | yes |
| `sellers.read` | yes | · | yes | yes |
| `sellers.status` | yes | · | yes | · |
| `sellers.store_limit` | yes | · | yes | · |
| `stores.read` | yes | · | yes | · |
| `stores.status` | yes | · | yes | · |
| `products.moderate` | yes | · | · | · |
| `reviews.moderate` | yes | · | · | · |
| `plans.read` | yes | yes | yes | · |
| `plans.write` | yes | · | · | · |
| `settings.read` | yes | · | yes | · |
| `settings.write` | yes | · | · | · |
| `payments.read` | yes | yes | · | · |
| `payments.decide` | yes | yes | · | · |
| `payments.void` | yes | · | · | · |
| `payouts.manage` | yes | yes | · | · |
| `commission.read` | yes | yes | · | · |
| `commission.write` | yes | yes | · | · |
| `sync.read` | yes | · | yes | · |
| `sync.manage` | yes | · | yes | · |
| `audit.read` | yes | · | · | · |
| `audit.export` | yes | · | · | · |
| `users.manage` | yes | · | · | · |
| `tickets.read` | yes | · | · | yes |
| `tickets.reply` | yes | · | · | yes |
| `contact.read` | yes | · | · | yes |
| `referrals.read` | yes | yes | · | · |
| `platform_banner.write` | yes | · | · | · |
| `settings.appearance.write` | yes | · | · | · |
| `content.read` | yes | yes | yes | yes |
| `content.write` | yes | · | yes | yes |
| `content.publish` | yes | · | yes | · |
| `legal.publish` | yes | · | · | · |

## Seller roles (`packages/auth/src/seller-capabilities.ts`)

| Capability | owner | manager | staff | support | cashier | owner-only |
| --- | --- | --- | --- | --- | --- | --- |
| `alerts.read` | yes | yes | yes | yes | yes |  |
| `store.view` | yes | yes | yes | yes | yes |  |
| `orders.read` | yes | yes | yes | yes | · |  |
| `orders.write` | yes | yes | yes | · | · |  |
| `orders.notes` | yes | yes | yes | yes | · |  |
| `products.read` | yes | yes | yes | · | yes |  |
| `products.write` | yes | yes | yes | · | · |  |
| `products.export` | yes | yes | yes | · | · |  |
| `categories.read` | yes | yes | yes | · | · |  |
| `categories.write` | yes | yes | yes | · | · |  |
| `media.read` | yes | yes | yes | · | · |  |
| `media.write` | yes | yes | yes | · | · |  |
| `inventory.read` | yes | yes | yes | · | yes |  |
| `inventory.write` | yes | yes | yes | · | · |  |
| `returns.read` | yes | yes | · | yes | · |  |
| `returns.write` | yes | yes | · | yes | · |  |
| `returns.refund` | yes | yes | · | · | · |  |
| `customers.read` | yes | yes | · | yes | · |  |
| `customers.write` | yes | yes | · | yes | · |  |
| `customers.export` | yes | yes | · | · | · |  |
| `reviews.read` | yes | yes | · | yes | · |  |
| `reviews.reply` | yes | yes | · | yes | · |  |
| `contact.read` | yes | yes | · | yes | · |  |
| `contact.write` | yes | yes | · | yes | · |  |
| `tickets.read` | yes | yes | · | yes | · |  |
| `tickets.write` | yes | yes | · | yes | · |  |
| `discounts.read` | yes | yes | · | · | · |  |
| `discounts.write` | yes | yes | · | · | · |  |
| `analytics.read` | yes | yes | · | · | · |  |
| `content.read` | yes | yes | · | · | · |  |
| `content.write` | yes | yes | · | · | · |  |
| `broadcast.manage` | yes | yes | · | · | · |  |
| `abandoned_carts.manage` | yes | yes | · | · | · |  |
| `blocklist.manage` | yes | yes | · | · | · |  |
| `settings.read` | yes | yes | · | · | · |  |
| `settings.write` | yes | yes | · | · | · |  |
| `settings.tax` | yes | yes | · | · | · |  |
| `settings.payments` | yes | · | · | · | · | yes |
| `settings.fraud` | yes | · | · | · | · | yes |
| `settings.domain` | yes | · | · | · | · | yes |
| `settings.payout` | yes | · | · | · | · | yes |
| `go_live` | yes | · | · | · | · | yes |
| `billing.manage` | yes | · | · | · | · | yes |
| `api_keys.manage` | yes | · | · | · | · | yes |
| `team.manage` | yes | · | · | · | · | yes |
| `earnings.read` | yes | · | · | · | · | yes |
| `payouts.manage` | yes | · | · | · | · | yes |
| `commission.read` | yes | · | · | · | · | yes |
| `referrals.read` | yes | · | · | · | · | yes |
| `pos.sell` | yes | yes | · | · | yes |  |
| `pos.shift` | yes | yes | · | · | yes |  |
| `pos.receipts` | yes | yes | · | · | yes |  |
| `pos.approve` | yes | yes | · | · | · |  |
| `pos.shifts.manage` | yes | yes | · | · | · |  |

### Store settings groups (`SETTINGS_GROUP_CAPABILITY`)

| Settings group | Capability |
| --- | --- |
| `payments` | `settings.payments` |
| `fraud` | `settings.fraud` |
| `domain` | `settings.domain` |
| `payout` | `settings.payout` |
| `tax` | `settings.tax` |
| `content` | `settings.write` |
| `pos` | `settings.write` |

## Seller backend routes and what they need (`apps/seller/backend/src/lib/route-capabilities.ts`, 259 entries)

| Route (below `/api`) | Method | Needs |
| --- | --- | --- |
| `/api/alerts` | GET | `alerts.read` |
| `/api/alerts/[id]/read` | POST | `alerts.read` |
| `/api/alerts/read-all` | POST | `alerts.read` |
| `/api/alerts/unread-count` | GET | `alerts.read` |
| `/api/analytics` | GET | `analytics.read` |
| `/api/auth/forgot-password` | POST | `public` |
| `/api/auth/resend-verification` | POST | `account` |
| `/api/auth/reset-password` | POST | `public` |
| `/api/auth/verify-email` | POST | `public` |
| `/api/billing/checkout` | POST | `owner-only` |
| `/api/categories` | GET | `categories.read` |
| `/api/categories` | POST | `categories.write` |
| `/api/categories/[id]` | DELETE | `categories.write` |
| `/api/categories/[id]` | GET | `categories.read` |
| `/api/categories/[id]` | PATCH | `categories.write` |
| `/api/contactMessages` | GET | `contact.read` |
| `/api/contactMessages/[id]` | GET | `contact.read` |
| `/api/contactMessages/[id]` | PATCH | `contact.write` |
| `/api/contactMessages/[id]/reply` | POST | `contact.write` |
| `/api/discounts` | GET | `discounts.read` |
| `/api/discounts` | POST | `discounts.write` |
| `/api/discounts/[id]` | GET | `discounts.read` |
| `/api/discounts/[id]` | PATCH | `discounts.write` |
| `/api/health` | GET | `public` |
| `/api/internal/accounts/status` | POST | `system` |
| `/api/internal/accounts/store-limit` | POST | `system` |
| `/api/internal/commission/backfill` | GET | `system` |
| `/api/internal/commission/backfill` | POST | `system` |
| `/api/internal/commission/report` | GET | `system` |
| `/api/internal/kpi` | POST | `system` |
| `/api/internal/media/orphans` | POST | `system` |
| `/api/internal/moderation/delete` | POST | `system` |
| `/api/internal/moderation/permanent-delete` | POST | `system` |
| `/api/internal/moderation/products` | GET | `system` |
| `/api/internal/moderation/restore` | POST | `system` |
| `/api/internal/moderation/reviews` | GET | `system` |
| `/api/internal/moderation/reviews/hide` | POST | `system` |
| `/api/internal/moderation/reviews/unhide` | POST | `system` |
| `/api/internal/moderation/takedown` | POST | `system` |
| `/api/internal/notifications/flush` | GET | `system` |
| `/api/internal/notifications/flush` | POST | `system` |
| `/api/internal/orders` | POST | `system` |
| `/api/internal/orders/detail` | POST | `system` |
| `/api/internal/payouts` | GET | `system` |
| `/api/internal/payouts` | POST | `system` |
| `/api/internal/payouts/balances` | GET | `system` |
| `/api/internal/payouts/details` | POST | `system` |
| `/api/internal/payouts/finish` | POST | `system` |
| `/api/internal/payouts/void` | POST | `system` |
| `/api/internal/plans/sellers` | POST | `system` |
| `/api/internal/referrals` | POST | `system` |
| `/api/internal/referrals/export` | POST | `system` |
| `/api/internal/retention` | POST | `system` |
| `/api/internal/retention/admin` | POST | `system` |
| `/api/internal/retention/run` | POST | `system` |
| `/api/internal/subscription-payments` | GET | `system` |
| `/api/internal/subscription-payments/confirm` | POST | `system` |
| `/api/internal/subscription-payments/proof` | GET | `system` |
| `/api/internal/subscription-payments/reject` | POST | `system` |
| `/api/internal/subscription-payments/void` | POST | `system` |
| `/api/internal/subscriptions/expire` | GET | `system` |
| `/api/internal/subscriptions/expire` | POST | `system` |
| `/api/internal/support/contact/detail` | POST | `system` |
| `/api/internal/support/contact/list` | POST | `system` |
| `/api/internal/support/contact/status` | POST | `system` |
| `/api/internal/support/tickets/detail` | POST | `system` |
| `/api/internal/support/tickets/list` | POST | `system` |
| `/api/internal/support/tickets/reply` | POST | `system` |
| `/api/internal/support/tickets/status` | POST | `system` |
| `/api/internal/sync/digest` | POST | `system` |
| `/api/internal/traffic` | POST | `system` |
| `/api/internal/sync/receive` | POST | `system` |
| `/api/inventory` | GET | `inventory.read` |
| `/api/inventory/adjust` | POST | `inventory.write` |
| `/api/inventory/history` | GET | `inventory.read` |
| `/api/media` | GET | `media.read` |
| `/api/media` | POST | `media.write` |
| `/api/media/[id]` | DELETE | `media.write` |
| `/api/media/[id]` | PATCH | `media.write` |
| `/api/media/[id]/usage` | GET | `media.read` |
| `/api/mobile/v1/auth/login` | POST | `public` |
| `/api/mobile/v1/auth/logout` | POST | `public` |
| `/api/mobile/v1/auth/refresh` | POST | `public` |
| `/api/mobile/v1/devices` | GET | `account` |
| `/api/mobile/v1/devices/[id]/revoke` | POST | `account` |
| `/api/mobile/v1/devices/push-token` | POST | `account` |
| `/api/mobile/v1/push-settings` | GET | `account` |
| `/api/mobile/v1/push-settings` | PATCH | `account` |
| `/api/mobile/v1/alerts` | GET | `alerts.read` |
| `/api/mobile/v1/alerts/[id]/read` | POST | `alerts.read` |
| `/api/mobile/v1/alerts/read-all` | POST | `alerts.read` |
| `/api/mobile/v1/customers` | GET | `customers.read` |
| `/api/mobile/v1/customers/[key]` | GET | `customers.read` |
| `/api/mobile/v1/dashboard` | GET | `orders.read` |
| `/api/mobile/v1/orders` | GET | `orders.read` |
| `/api/mobile/v1/orders/[id]` | GET | `orders.read` |
| `/api/mobile/v1/orders/[id]/notes` | POST | `orders.notes` |
| `/api/mobile/v1/orders/[id]/status` | POST | `orders.write` |
| `/api/mobile/v1/products` | GET | `products.read` |
| `/api/mobile/v1/products/[id]` | GET | `products.read` |
| `/api/mobile/v1/products/[id]/price` | POST | `products.write` |
| `/api/mobile/v1/products/[id]/stock` | POST | `inventory.write` |
| `/api/mobile/v1/stores` | GET | `account` |
| `/api/orders` | GET | `orders.read` |
| `/api/orders/[id]` | GET | `orders.read` |
| `/api/orders/[id]/cancel` | POST | `orders.write` |
| `/api/orders/[id]/notes` | POST | `orders.notes` |
| `/api/orders/[id]/payment` | POST | `orders.write` |
| `/api/orders/[id]/tracking` | POST | `orders.write` |
| `/api/orders/[id]/transition` | POST | `orders.write` |
| `/api/orders/print` | GET | `orders.read` |
| `/api/plans` | GET | `account` |
| `/api/preview-token` | POST | `products.write` |
| `/api/products` | GET | `products.read` |
| `/api/products` | POST | `products.write` |
| `/api/products/[id]` | DELETE | `products.write` |
| `/api/products/[id]` | GET | `products.read` |
| `/api/products/[id]` | PATCH | `products.write` |
| `/api/products/[id]/duplicate` | POST | `products.write` |
| `/api/products/[id]/publish` | POST | `products.write` |
| `/api/products/[id]/restore` | POST | `products.write` |
| `/api/products/[id]/unpublish` | POST | `products.write` |
| `/api/products/export` | GET | `products.export` |
| `/api/products/import` | POST | `products.write` |
| `/api/referrals` | GET | `referrals.read` |
| `/api/returns` | GET | `returns.read` |
| `/api/returns/[id]` | GET | `returns.read` |
| `/api/returns/[id]` | PATCH | `returns.write` |
| `/api/reviews` | GET | `reviews.read` |
| `/api/reviews/[id]` | GET | `reviews.read` |
| `/api/reviews/[id]` | PATCH | `reviews.reply` |
| `/api/reviews/[id]/reply` | POST | `reviews.reply` |
| `/api/signup` | POST | `public` |
| `/api/storeArticles` | GET | `content.read` |
| `/api/storeArticles` | POST | `content.write` |
| `/api/storeArticles/[id]` | DELETE | `content.write` |
| `/api/storeArticles/[id]` | GET | `content.read` |
| `/api/storeArticles/[id]` | PATCH | `content.write` |
| `/api/storePages` | GET | `content.read` |
| `/api/storePages` | POST | `content.write` |
| `/api/storePages/[id]` | DELETE | `content.write` |
| `/api/storePages/[id]` | GET | `content.read` |
| `/api/storePages/[id]` | PATCH | `content.write` |
| `/api/storePages/from-template` | POST | `content.write` |
| `/api/storefront/v1/contact` | POST | `public` |
| `/api/storefront/v1/events` | POST | `public` |
| `/api/storefront/v1/plans` | GET | `public` |
| `/api/storefront/v1/site-content` | GET | `public` |
| `/api/storefront/v1/site-content/preview` | GET | `public` |
| `/api/storefront/v1/platform-payments` | GET | `public` |
| `/api/storefront/v1/platform-theme` | GET | `public` |
| `/api/storefront/v1/stores/[id]/abandoned-cart` | PUT | `public` |
| `/api/storefront/v1/stores/[id]/articles` | GET | `public` |
| `/api/storefront/v1/stores/[id]/articles/[slug]` | GET | `public` |
| `/api/storefront/v1/stores/[id]/cart/quote` | POST | `public` |
| `/api/storefront/v1/stores/[id]/categories` | GET | `public` |
| `/api/storefront/v1/stores/[id]/contact` | POST | `public` |
| `/api/storefront/v1/stores/[id]/orders` | POST | `public` |
| `/api/storefront/v1/stores/[id]/orders/[number]/return-eligibility` | GET | `public` |
| `/api/storefront/v1/stores/[id]/orders/[number]/returns` | POST | `public` |
| `/api/storefront/v1/stores/[id]/orders/[number]/review-eligibility` | GET | `public` |
| `/api/storefront/v1/stores/[id]/orders/[number]/reviews` | POST | `public` |
| `/api/storefront/v1/stores/[id]/orders/confirmation` | POST | `public` |
| `/api/storefront/v1/stores/[id]/orders/lookup` | POST | `public` |
| `/api/storefront/v1/stores/[id]/orders/track` | POST | `public` |
| `/api/storefront/v1/stores/[id]/pages` | GET | `public` |
| `/api/storefront/v1/stores/[id]/pages/[slug]` | GET | `public` |
| `/api/storefront/v1/stores/[id]/platform-banner` | GET | `public` |
| `/api/storefront/v1/stores/[id]/products` | GET | `public` |
| `/api/storefront/v1/stores/[id]/products/[slug]` | GET | `public` |
| `/api/storefront/v1/stores/[id]/products/[slug]/reviews` | GET | `public` |
| `/api/storefront/v1/stores/by-key/[key]` | GET | `public` |
| `/api/stores` | GET | `account` |
| `/api/stores` | POST | `account` |
| `/api/stores/[id]` | GET | `store.view` |
| `/api/stores/[id]` | PATCH | `settings.write` |
| `/api/stores/[id]/abandoned-carts` | GET | `abandoned_carts.manage` |
| `/api/stores/[id]/api-keys` | GET | `api_keys.manage` |
| `/api/stores/[id]/api-keys` | POST | `api_keys.manage` |
| `/api/stores/[id]/api-keys/[keyId]/revoke` | POST | `api_keys.manage` |
| `/api/stores/[id]/abandoned-carts/[cartId]` | DELETE | `abandoned_carts.manage` |
| `/api/stores/[id]/abandoned-carts/[cartId]` | PATCH | `abandoned_carts.manage` |
| `/api/stores/[id]/blocklist` | GET | `blocklist.manage` |
| `/api/stores/[id]/blocklist` | POST | `blocklist.manage` |
| `/api/stores/[id]/blocklist/[contactId]` | DELETE | `blocklist.manage` |
| `/api/stores/[id]/branding/[kind]` | POST | `settings.write` |
| `/api/stores/[id]/broadcast` | GET | `broadcast.manage` |
| `/api/stores/[id]/broadcast` | POST | `broadcast.manage` |
| `/api/stores/[id]/broadcast/preview` | POST | `broadcast.manage` |
| `/api/stores/[id]/commission` | GET | `commission.read` |
| `/api/stores/[id]/customers` | GET | `customers.read` |
| `/api/stores/[id]/customers/[key]` | GET | `customers.read` |
| `/api/stores/[id]/customers/[key]/addresses` | GET | `customers.read` |
| `/api/stores/[id]/customers/[key]/note` | PATCH | `customers.write` |
| `/api/stores/[id]/customers/export` | GET | `customers.export` |
| `/api/stores/[id]/domain` | GET | `settings.domain` |
| `/api/stores/[id]/domain/connect` | POST | `settings.domain` |
| `/api/stores/[id]/domain/disconnect` | POST | `settings.domain` |
| `/api/stores/[id]/domain/verify` | POST | `settings.domain` |
| `/api/stores/[id]/earnings` | GET | `earnings.read` |
| `/api/stores/[id]/go-live` | POST | `go_live` |
| `/api/stores/[id]/orders/[orderId]/confirmation` | POST | `orders.write` |
| `/api/stores/[id]/plan-usage` | GET | `billing.manage` |
| `/api/stores/[id]/pos/context` | GET | `pos.sell` |
| `/api/stores/[id]/pos/pin` | PUT | `pos.approve` |
| `/api/stores/[id]/pos/products` | GET | `pos.sell` |
| `/api/stores/[id]/pos/sales` | GET | `pos.receipts` |
| `/api/stores/[id]/pos/sales` | POST | `pos.sell` |
| `/api/stores/[id]/pos/sales/[saleId]` | GET | `pos.receipts` |
| `/api/stores/[id]/pos/sales/[saleId]/refunds` | POST | `pos.sell` |
| `/api/stores/[id]/pos/sales/[saleId]/void` | POST | `pos.sell` |
| `/api/stores/[id]/pos/shifts` | GET | `pos.shift` |
| `/api/stores/[id]/pos/shifts` | POST | `pos.shift` |
| `/api/stores/[id]/pos/shifts/[shiftId]/close` | POST | `pos.shift` |
| `/api/stores/[id]/readiness` | GET | `settings.read` |
| `/api/stores/[id]/reports/sales` | GET | `analytics.read` |
| `/api/stores/[id]/returns` | GET | `returns.read` |
| `/api/stores/[id]/returns/[returnId]` | GET | `returns.read` |
| `/api/stores/[id]/returns/[returnId]/approve` | POST | `returns.write` |
| `/api/stores/[id]/returns/[returnId]/receive` | POST | `returns.write` |
| `/api/stores/[id]/returns/[returnId]/refund` | POST | `returns.refund` |
| `/api/stores/[id]/returns/[returnId]/reject` | POST | `returns.write` |
| `/api/stores/[id]/settings` | GET | `store.view` |
| `/api/stores/[id]/team` | GET | `team.manage` |
| `/api/stores/[id]/team/[memberId]` | PATCH | `team.manage` |
| `/api/stores/[id]/team/[memberId]/disable` | POST | `team.manage` |
| `/api/stores/[id]/team/[memberId]/enable` | POST | `team.manage` |
| `/api/stores/[id]/team/[memberId]/remove` | POST | `team.manage` |
| `/api/stores/[id]/team/[memberId]/resend` | POST | `team.manage` |
| `/api/stores/[id]/team/invite` | POST | `team.manage` |
| `/api/subscription` | GET | `account` |
| `/api/subscription/cancel` | POST | `account` |
| `/api/subscription/downgrade` | POST | `account` |
| `/api/subscription/instructions` | GET | `account` |
| `/api/subscription/payments` | POST | `account` |
| `/api/subscription/payments/[id]/proof` | GET | `account` |
| `/api/subscription/payments/claim` | POST | `account` |
| `/api/team/accept` | POST | `account` |
| `/api/team/invite` | GET | `public` |
| `/api/themes` | GET | `account` |
| `/api/tickets` | GET | `account` |
| `/api/tickets` | POST | `account` |
| `/api/tickets/[id]` | GET | `account` |
| `/api/tickets/[id]/close` | POST | `account` |
| `/api/tickets/[id]/reply` | POST | `account` |
| `/api/unsubscribe` | POST | `public` |
| `/api/users/login` | POST | `public` |
| `/api/users/me` | GET | `account` |
| `/api/users/me` | PATCH | `account` |
| `/api/users/me/email` | POST | `account` |
| `/api/users/me/notification-prefs` | GET | `account` |
| `/api/users/me/notification-prefs` | PATCH | `account` |
| `/api/users/me/password` | POST | `account` |
| `/api/users/me/sessions/revoke-others` | POST | `account` |
| `/api/v1/orders` | GET | `public` |
| `/api/v1/orders/[id]` | GET | `public` |
| `/api/v1/products` | GET | `public` |
| `/api/v1/products/[id]` | GET | `public` |
| `/api/webhooks/stripe-orders` | POST | `public` |
| `/api/workspace` | GET | `account` |
| `/api/workspace/stores` | GET | `account` |
| `/api/workspace/stores` | POST | `account` |

## Admin backend routes and the capability they check (84 route files)

| Route | Capability passed to `authorizeAdmin` |
| --- | --- |
| `/api/admin/audit` | `audit.read` |
| `/api/admin/audit/export` | `audit.export` |
| `/api/admin/commission/default` | `commission.read`, `commission.write` |
| `/api/admin/commission/history` | `commission.read` |
| `/api/admin/commission/ledger` | `commission.read` |
| `/api/admin/commission/rates` | `commission.read` |
| `/api/admin/commission/report` | `commission.read` |
| `/api/admin/commission/stores/[id]` | `commission.read`, `commission.write` |
| `/api/admin/contact-messages` | `contact.read` |
| `/api/admin/contact-messages/[id]` | `contact.read` |
| `/api/admin/contact-messages/[id]/status` | `contact.read` |
| `/api/admin/invite/accept` | no admin session (see the note above) |
| `/api/admin/me` | `any-admin` |
| `/api/admin/mobile/v1/auth/login` | no admin session (see the note above) |
| `/api/admin/mobile/v1/auth/logout` | no admin session (see the note above) |
| `/api/admin/mobile/v1/auth/refresh` | no admin session (see the note above) |
| `/api/admin/mobile/v1/devices` | `any-admin` |
| `/api/admin/mobile/v1/devices/[id]/revoke` | `any-admin` |
| `/api/admin/mobile/v1/devices/push-token` | `any-admin` |
| `/api/admin/mobile/v1/push-settings` | `any-admin` |
| `/api/admin/notifications/failed` | `sync.manage` |
| `/api/admin/notifications/retry` | `sync.manage` |
| `/api/admin/orders` | `orders.read` |
| `/api/admin/orders/[id]` | `orders.read` |
| `/api/admin/overview` | `overview.read` |
| `/api/admin/overview/traffic` | `overview.read` |
| `/api/admin/password/forgot` | no admin session (see the note above) |
| `/api/admin/password/reset` | no admin session (see the note above) |
| `/api/admin/payouts` | `payouts.manage` |
| `/api/admin/payouts/[id]/finish` | `payouts.manage` |
| `/api/admin/payouts/[id]/void` | `payouts.manage` |
| `/api/admin/payouts/balances` | `payouts.manage` |
| `/api/admin/payouts/details` | `payouts.manage` |
| `/api/admin/platform-appearance` | `settings.read`, `settings.appearance.write` |
| `/api/admin/products` | `products.moderate` |
| `/api/admin/products/[action]` | `products.moderate` |
| `/api/admin/referrals` | `referrals.read` |
| `/api/admin/referrals/export` | `referrals.read` |
| `/api/admin/retention` | `settings.write` |
| `/api/admin/reviews` | `reviews.moderate` |
| `/api/admin/reviews/[action]` | `reviews.moderate` |
| `/api/admin/sellers` | `sellers.read` |
| `/api/admin/sellers/[id]/status` | `sellers.status` |
| `/api/admin/sellers/[id]/store-limit` | `sellers.read`, `sellers.store_limit` |
| `/api/admin/sellers/plans` | `sellers.read` |
| `/api/admin/session` | no admin session (see the note above) |
| `/api/admin/settings` | `settings.read`, `settings.write` |
| `/api/admin/site-content` | `content.read` |
| `/api/admin/site-content/[key]` | `content.read`, `content.write` |
| `/api/admin/site-content/[key]/preview` | `content.read` |
| `/api/admin/site-content/[key]/publish` | `content.publish` |
| `/api/admin/site-content/[key]/restore` | `content.write` |
| `/api/admin/site-content/[key]/unpublish` | `content.publish` |
| `/api/admin/site-content/media` | `content.write` |
| `/api/admin/storefront-banner` | `settings.read`, `platform_banner.write` |
| `/api/admin/stores` | `stores.read` |
| `/api/admin/stores/[id]` | `stores.read` |
| `/api/admin/stores/[id]/status` | `stores.status` |
| `/api/admin/subscription-payments` | `payments.read` |
| `/api/admin/subscription-payments/[id]/confirm` | `payments.decide` |
| `/api/admin/subscription-payments/[id]/proof` | `payments.decide` |
| `/api/admin/subscription-payments/[id]/reject` | `payments.decide` |
| `/api/admin/subscription-payments/[id]/void` | `payments.void` |
| `/api/admin/subscription-plans` | `plans.read`, `plans.write` |
| `/api/admin/subscription-plans/[id]` | `plans.write` |
| `/api/admin/subscription-plans/[id]/archive` | `plans.write` |
| `/api/admin/sync/outbox` | `sync.read` |
| `/api/admin/sync/retry` | `sync.manage` |
| `/api/admin/tickets` | `tickets.read` |
| `/api/admin/tickets/[id]` | `tickets.read` |
| `/api/admin/tickets/[id]/reply` | `tickets.reply` |
| `/api/admin/tickets/[id]/status` | `tickets.reply` |
| `/api/admin/users` | `users.manage` |
| `/api/admin/users/[id]/disable` | `users.manage` |
| `/api/admin/users/[id]/enable` | `users.manage` |
| `/api/admin/users/[id]/level` | `users.manage` |
| `/api/admin/users/[id]/reset-second-factor` | `users.manage` |
| `/api/internal/governance/update` | no admin session (see the note above) |
| `/api/internal/notifications/flush` | no admin session (see the note above) |
| `/api/internal/stores/go-live` | no admin session (see the note above) |
| `/api/internal/stripe/checkout-session` | no admin session (see the note above) |
| `/api/internal/sync/digest` | no admin session (see the note above) |
| `/api/internal/sync/drain` | no admin session (see the note above) |
| `/api/internal/sync/receive` | no admin session (see the note above) |
| `/api/internal/sync/repair` | no admin session (see the note above) |
| `/api/webhooks/stripe` | no admin session (see the note above) |
