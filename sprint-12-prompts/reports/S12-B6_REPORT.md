# S12-B6: storefront

Date 2026-12-22. Branch `sprint-12-caching`, on top of `2047911` (B5). Four local commits, nothing pushed. Docker and `mongo-verify` were already running and were not touched; the `ara-*` containers were not touched.

## Commits

| # | Commit | What |
|---|---|---|
| 1 | `e6289a1` | Purge gaps closed |
| 2 | `cf501c3` | A time window in the key of every cached storefront read |
| 3 | `7292fbb` | D4: the order refuses a total the shopper was not shown |
| 4 | `36faf2b` | Feed lifetimes and the caching section of SETUP.md |

## 1. Purge gaps

- The 4 platform routes of the B1 list now purge: `PUT storefront-banner` (tag `platform-banner`), `POST subscription-plans`, `PATCH subscription-plans/[id]`, `POST subscription-plans/[id]/archive` (tag `public-plans`). One helper, `apps/admin/backend/src/lib/admin-storefront-purge.ts`: 3 s timeout, never throws, logs a failure without the address or the secret, called after the write and the audit entry.
- `public-plans` and `platform-banner` are now allowed tags (`packages/platform-kit/src/revalidate/tags.ts`). Lookalikes (`public-plans:x`, `platform-banners`) are refused.
- The platform banner is a copy inside the storefront process, which tags cannot reach. A `platform-banner` purge now clears that copy (`forgetPlatformBanners`), and a load that began before the clear can no longer put an old answer back.
- **Test that walks every write route** (`apps/admin/backend/test/storefront-purge.test.ts`): it lists all 54 admin write routes, and each is either in the "purges" list (the call is asserted, and placed after the write) or in an explicit "shows nothing public" list. A new route fails the test until someone classifies it. It also tests the helper: the secret goes in a header, the tags in the body, nothing is sent when unset, and a refused or unreachable storefront gives `false`, not a throw.
- `platform-payments` still has no write route (card availability is an environment switch), so nothing to purge.

## 2. The 60 s worst case

- `x-mz-window = floor(now / 60 s)` is now a header on every cached backend read (`packages/storefront-data/src/transport/remote.ts` for catalogue, categories and product; `apps/storefront/lib/api/client.ts` for the store record, which carries the theme). Next.js puts the headers in the cache key, so a copy from an older minute is a miss and is read again before the page renders. Previews, quotes, favourites and orders carry no window (they are `no-store`).
- Platform banner: fresh 30 s, hard maximum 60 s (was 60 s and 6 h).
- **Test** (`cache-window.check.ts`): a model of Next's fetch cache (including its habit of serving an expired copy once) shows a price, a stock figure and a theme changed with no purge appearing after the minute turns, and the same change with the old key still showing the old price after 5 minutes and after 601 s.
- **Production build, purge failing on purpose.** The three values were changed straight in the throwaway database, so no purge is ever sent. The storefront (production build, `next start`) was read every 5 s.

  | Run | Changed at | Price, stock and theme all visible at |
  |---|---|---|
  | 1 | 13:56:32 (28 s before the minute turn) | 31 s later (13:57:03) |
  | 2, worst case | 13:59:01 (1 s after the turn) | 62 s later (first 5 s poll after 14:00:00) |

  So a change shows at the next minute turn: at most 60 s, measured 62 s with 5 s polling. Before the change the same page, read twice, was a cache hit.
- **Purge working**, through the seller backend's own API (what the portal calls): price, stock and theme each showed on the storefront 450 to 740 ms after the save was sent. The first read right after the response can still see the old page, because the purge is sent just after the response; the next read has the new one.
- **Disk growth of the cache** (`.next/cache/fetch-cache`, 11 store URLs read once in each of 4 consecutive minutes): **+22 files and +48 KB per minute window** (about 2 files and 4.4 KB per URL per minute it is visited). Next does **not** remove the old ones, so the folder only grows: 86 files / 203 KB at the start, 174 files / 394 KB after 4 windows. Rule of thumb: 4.4 KB for every URL that is read in a minute (not for every URL that exists). 10,000 page views a day over a few hundred URLs is a few tens of MB a day; a very busy store (many distinct URLs read in every minute of the day) could reach hundreds of MB a day. On Vercel there is no local disk, so this applies to a self-hosted `next start`. See Decision 1.

## 3. D4: the order refuses a total the shopper was not shown

- `POST .../orders` takes an optional `expectedTotal` (whole rupees). Present and different from the server's total: `409 PRICE_CHANGED`, body `{ error: { code, message }, total, expectedTotal }`, `Cache-Control: no-store`. Checked right after pricing and before the risk check, the discount use and the stock, so **nothing is created or moved**. A retry of an order already placed (same Idempotency-Key) is still returned first, whatever the price is now. Missing field (API v1, POS, older pages): exactly as before. The field is not part of the order's fingerprint. A value that is not whole rupees is a 400 naming `expectedTotal`.
- The storefront checkout sends the total from the server's quote, for Cash on Delivery only, and only when the cart is priced for the typed city. On a 409 it prices the cart again at once, shows **"The price changed, please check your order. The new total is Rs. N."**, keeps Place order off until the new prices are in, and the next press of Place order is the fresh confirmation (it carries the new total). All four themes show this through their existing order error line, so no theme changed.
- **Tests** (10 in `apps/seller/backend/test/order-expected-total.test.ts`, 5 checks in `order-price-changed.check.ts`): equal total, higher and lower changed total, missing and null field, retry returns the first order, 409 body and header, request parsing, no order, no stock write, no stock movement on a 409; a sold-out product is refused by the conditional write (`OUT_OF_STOCK`, stock never below 0), with and without the field; two shoppers on the last unit leave one order. The storefront side covers the wire mapping, the BFF in both directions, the failure text with the formatted total, and that the key of a retry does not change with the total.
- **Browser, production build, Cash on Delivery:** cart of 2 × Rs. 2,999, button "Place order · Rs. 5,998". The price was raised to Rs. 3,333 in the database after the page showed the total. Click: `POST orders` answered 409, the notice read "The price changed, please check your order. The new total is Rs. 6,666.", the button now read Rs. 6,666, and the database had **the same 48 orders and the same stock**. Second click: order `ORD-W6…` placed, total Rs. 6,666, stock down by 2. Sold out: stock set to 0 after the page was shown; click gave "Sock Basket Gift Set is out of stock. Please remove it and try again." and no order (49 before, 49 after). The throwaway price and stock were restored (one throwaway order was left in the throwaway database).

## 4. Headers

- Store pages: `private, no-cache, no-store, max-age=0, must-revalidate` (confirmed live on home, product, cart and checkout). Unchanged.
- `sitemap.xml` and `robots.txt`: `s-maxage=300, stale-while-revalidate=600` became `public, s-maxage=60, stale-while-revalidate=30` (one constant, `apps/storefront/lib/feed-cache.ts`, confirmed live). An unreachable backend still answers `no-store`.
- Images: unchanged (versioned addresses on the image host; fonts `immutable` one year; product film one day). Not re-measured: the throwaway store's pictures point at `https://localhost:4100`, which is not running here.
- **CDN: the feeds' `Vary` header has no Host** (it lists the RSC headers). A shared cache keyed on the URL alone would mix stores, so any CDN rule must key on Host (custom domains too). Written in SETUP.md. I did not add `Vary: Host` myself because a CDN already includes the host in the key by default and the header would change nothing for the platform's own proxy; say so if you want it.
- **SETUP.md section 16**: `STOREFRONT_URL`, `REVALIDATE_SECRET` (now also on the admin backend), `TRUSTED_PROXY_HOPS` (CO-53), how to check a deploy, the design, the time window, `expectedTotal`, headers, CDN notes. Secrets table updated.

## Test counts (after the last source edit, commit 4)

| | Count |
|---|---|
| seller-backend (`node:test`) | 2,441 / 2,441 |
| All other workspaces (`node:test`) | 2,639 / 2,639 (the auth manager-PIN test failed once and passed on re-run: the known flaky one) |
| Jest (3 workspaces) | 162 / 162 |
| **Total** | **5,242 / 5,242** (B5: 5,227; +15 new: 1 platform-kit, 4 admin backend, 10 seller backend) |
| storefront-data check files | 41 / 41 (3 new: `cache-window`, `order-price-changed`, `purge-wiring`) |

Type check: 27 / 27 workspaces clean. Guards: claims, tokens, contrast, page-wrappers, env, motion and brand all pass. Builds, one at a time, all pass: seller backend, storefront, seller portal, admin backend, admin frontend. Seller portal lint was not run (no portal source changed).

## Console (production build, hydration check CO-222)

Home, product, collection, cart and checkout: no error or warning of the app on any of them. The only console lines are the example store's pictures failing to load from `https://localhost:4100` (not running in this setup: 13, 8, 5, 9 and 3 messages). The only other line was the browser's own note of the 409 during the price-change test.

## Decisions needed

1. **The fetch cache folder is never cleaned** by Next on a self-hosted server and the time window makes it grow by about 4.4 KB per URL per minute visited (numbers above). Recommended: a small clean-up in the storefront's `instrumentation.ts` that, every 10 minutes, deletes `.next/cache/fetch-cache` files older than 30 minutes (their window is over, so nothing can read them). About 25 lines, a no-op on Vercel. I did not add it because it was not in the batch. Add it in B7?
2. **D4 for card orders:** the server checks `expectedTotal` for any payment method when it is sent, but the storefront sends it for Cash on Delivery only, as asked. Say if card should send it too (the card page is the one that charges the total).

## Found, not touched

- The example store's pictures point at `https://localhost:4100` in the throwaway data (not a code issue).
- The seller backend's public storefront answers carry `public, s-maxage=30, stale-while-revalidate=120`; only the storefront server calls them, so no CDN sits in front, but it is another place a time lives (documented in B1).
- `Vary` of the feeds lacks Host (above).

## Left running or left behind

Nothing running: servers stopped with `stop-servers.sh`, the Edge I started stopped. The throwaway database holds one extra throwaway order from the browser proof. Files in my scratch folder only (no repo files besides the commits).
