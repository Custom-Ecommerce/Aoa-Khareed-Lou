# S12-B7: final check and after-numbers

Date 2026-12-22. Branch `sprint-12-caching`, on top of `b0a15be` (B6). Three code commits and this report, nothing pushed. Docker and `mongo-verify` were already running and were not touched; no `ara-*` container was touched. No `.env` file was touched.

## Commits

| # | Commit | What |
|---|---|---|
| 1 | `11582f7` | Part 1: the storefront cleans its own fetch cache folder |
| 2 | `174fe28` | Part 2: the manager PIN hash test no longer depends on random hex (CO-226) |
| 3 | `d108e42` | Part 4 fix: Home, Orders and Products arrive with their content (server read for the document, handed to the cache) |
| 4 | this report | report and progress line |

## Part 1. Fetch cache clean-up (storefront)

- `packages/platform-kit/src/fetch-cache-cleanup.ts`, started from `apps/storefront/instrumentation.ts` (Node runtime only). Self-hosted only: it does nothing when `VERCEL` is set. It deletes only regular files in `.next/cache/fetch-cache` that were last written more than 30 minutes ago, runs once at start and then every 10 minutes (timer is `unref`ed, runs never overlap), and cannot crash the server: a failure is logged once (no path, no stack) and the rest of the files are still done. Switch off with `FETCH_CACHE_CLEANUP=off` (also `false`, `0`, `no`, `disabled`).
- 9 tests on a temporary folder: old file deleted, young file kept, a sub-folder left alone, missing folder (zero everything, no error), unreadable and undeletable files (the rest is still cleaned), a file that vanishes between the listing and the delete, Vercel and the off switch, start/repeat/stop on a real folder, and the error logged once. A wiring check (`packages/storefront-data/test/purge-wiring.check.ts`) asserts that `instrumentation.ts` starts it inside the Node-runtime guard.
- Documented in `SETUP.md` section 16 and in `apps/storefront/.env.example` (that file already lists storefront settings; `FETCH_CACHE_CLEANUP=` added). `check:env` passes.
- Why 30 min: B6 measured +22 files and +48 KB per minute window for 11 URLs (about 4.4 KB per URL per minute visited). The 60 s window is part of every cache key (B6), so an entry of an older window is never asked for again.

## Part 2. Manager PIN test (CO-226)

`packages/auth/test/manager-pin.test.ts` asserted `doesNotMatch(hash, /4826/)`, which fails by chance whenever the random salt or hash hex contains those four digits. It now asserts what the test always meant, with no chance in it: the stored value has the exact form `scrypt1$<32 hex>$<64 hex>`; the scheme part is `scrypt1`; neither the salt nor the hash equals the PIN, neither contains it as the whole field, and the decoded bytes are not the PIN; the PIN verifies (`4826` true, `4827` false). Nothing was weakened: the old line could only fail by accident, the new ones fail if the PIN were stored in clear. Run three times in a row: 6/6 each. In the final run it passed together with the whole suite.

## Part 4. The after numbers

Method of B1, repeated exactly (`S12-B1_REPORT.md`, "Method"): same PC (8 GB, Node 24.18.0, headless Edge 159, 1366x900, no throttling), same throwaway database and data, production builds, one server set at a time behind the counting proxy, one warm-up and three measured runs per page with the HTTP cache cleared, **median** of the three. First load, and in-app navigation (away and back). The example picture server (`node scripts/serve-example-stores-media.mjs`) was running for the store pages. "Main content" is the same test as B1 for every page. Times less than about 100 ms apart are noise.

**Same-day control.** The machine is not the same speed from hour to hour: the first after-run of the seller pages (before the fix below) was measured in a slow hour and was 2x slower on everything, and the pre-sprint code measured in that hour was just as slow. So I built the pre-sprint commit (`963cdb2`, the B1 code) in a throwaway worktree, with the same backend, and measured it again on the same day, in the same hour as the after-run, for every page (column "same-day control" below). Its numbers match B1's, so the comparison is fair. The worktree is deleted.

### What was worse, and what I did about it

The first after-run confirmed the B3 warning: Home, Orders list and Products list, which B3 moved from server-rendered pages to client components, drew an empty shape and only then asked for their data. First-load main content on a like-for-like basis was 1.8 s, 1.6 s and 1.4 s against 0.4 to 0.5 s (and 0.98 s, 1.0 s, 0.92 s for the pre-sprint code in that same slow hour). That is worse than before the sprint.

Fix (commit `d108e42`): the page now reads its data on the server for the document request, and hands it to the same cache entry the screen reads (`seed` on `useScopedQuery`, `apps/seller/frontend/lib/server-seed.ts`). The page arrives with its content.

- **Only for the document, never for a move between pages.** A move inside the portal (an RSC request) is answered by the cache, which is what keeps the repeated reads away from the backend (Home return visit: 16 backend calls before, 4 now). The browser says which one it is (`Sec-Fetch-Dest: document`); anything that does not say (a script, an old browser) gets no seed and the page reads for itself, as in B3. My first attempt used the `rsc` header; Next does not show that header to page code, so every page move was reading on the server too (found in the return-visit numbers: 14 backend calls instead of 4). Fixed before the final run.
- **No stale data on replay.** The seed counts as fresh from the page's first render (it was read for this document, and a slow phone may take seconds to start). A copy of the page's payload that the browser replays later (the back button) keeps the age the server gave it, and is read again at once (`seedUpdatedAt`; money kinds still hide a too-old figure). Tested.
- A failed server read is null: the page then reads for itself, exactly as before.
- 5 new tests (2 in `web-query`, 3 in the seller frontend); 14 new tests in this batch in all.

### First load (median of 3, after = final code)

| Page | TTFB ms (before → after) | Main content ms (before → after) | Change | Same-day pre-sprint control | LCP ms | Requests | KB | Backend calls |
|---|---|---|---:|---:|---|---|---|---|
| Seller Home | 232 → 206 | 401 → **361** | -10% | 449 | 456 → 448 | 49 → 41 | 450 → 457 | 19 → 17 |
| Seller Orders list | 109 → 113 | 538 → **187** | -65% | 526 | 356 → 340 | 56 → 38 | 507 → 474 | 8 → 8 |
| Seller Order detail | 124 → 124 | 858 → **637** | -26% | 696 | 888 → 676 | 55 → 44 | 500 → 512 | 13 → 13 |
| Seller Products list | 106 → 113 | 531 → **179** | -66% | 581 | 404 → 320 | 62 → 45 | 456 → 423 | 8 → 8 |
| Seller Analytics | 105 → 112 | 705 → **669** | -5% | 620 | 312 → 292 | 53 → 44 | 589 → 565 | 9 → 9 |
| Admin Overview | 61 → 48 | 593 → **518** | -13% | 485 | 644 → 232 | 38 → 30 | 362 → 367 | 4 → 6 |
| Admin Commission | 42 → 41 | 623 → **525** | -16% | 558 | 496 → 432 | 44 → 26 | 375 → 373 | 2 → 2 |
| Store Home | 56 → 72 | 148 → **194** | +31% | 143 | 680 → 636 | 50 → 43 | 3486 → 2274 | 1 → 4 |
| Store Product | 46 → 121 | 159 → **240** | +51% | 145 | 644 → 400 | 48 → 40 | 2180 → 960 | 3 → 7 |
| Store Collection | 42 → 62 | 148 → **170** | +15% | 141 | 544 → 588 | 46 → 44 | 1351 → 1350 | 1 → 4 |

Backend calls are the calls the seller or admin backend sees for the page, counting the portal's own `/api/users/me` check that comes with every browser call.

### Return visit (in-app navigation away and back)

| Page | Main content ms (before → after) | Change | Backend calls (before → after) | Browser API calls | Requests |
|---|---|---:|---|---|---|
| Seller Home | 245 → **89** | -64% | 16 → 4 | 2 → 1 | 3 → 2 |
| Seller Orders list | 415 → **114** | -73% | 5 → 4 | 1 → 1 | 2 → 2 |
| Seller Order detail | 151 → **95** | -37% | 8 → 4 | 4 → 2 | 5 → 3 |
| Seller Products list | 424 → **112** | -74% | 5 → 4 | 1 → 1 | 10 → 8 |
| Seller Analytics | 186 → **109** | -41% | 4 → 2 | 2 → 1 | 3 → 2 |
| Admin Overview | 113 → **59** | -48% | 3 → 4 | 2 → 3 | 3 → 4 |
| Admin Commission | 82 → **46** | -44% | 1 → 0 | 1 → 0 | 2 → 1 |
| Store Home | 72 → **89** | +24% | 0 → 0 | 0 → 0 | 6 → 2 |
| Store Product | 72 → **123** | +71% | 1 → 3 | 1 → 1 | 2 → 2 |
| Store Collection | 58 → **77** | +33% | 0 → 0 | 0 → 0 | 1 → 1 |

### Which pages got faster, which did not, and why

- **Faster, clearly:** Seller Orders list (538 → 187 ms, -65%) and Products list (531 → 179, -66%): the data now arrives in the page. Seller Home (401 → 361, -10%): a bit faster; its 11 backend reads were always the long part, now done on the server in one step. Admin Commission (-16%) and Overview (-13%) are about 0.1 s faster; that is on the edge of the noise.
- **Not different on first load (within noise):** Seller Order detail (858 → 637, same-day control 696), Seller Analytics (705 → 669, control 620). They were client-side pages before the sprint too; first load is the same JS and the same calls. The gain for them is on return visits.
- **Slower:** the three storefront pages, by 22 to 81 ms (Home 148 → 194, Product 159 → 240, Collection 148 → 170; TTFB +16 to +75 ms). All under the 100 ms noise rule, but all three go the same way and the same-day control (143, 145, 141) shows it is not the machine, so I count it as real. Cause: B6's one-minute time window in the key of every cached storefront read (the price of the proven 60 s worst case). A page whose window has turned has to ask the backend once more (1 → 4 calls on Home and Collection, 3 → 7 on Product); my runs are 30 s apart, so about every second run is such a cold minute. For a shop with visitors, one visitor per minute pays this and the others do not. The pages are also lighter in bytes than at B1 (3.5 MB → 2.3 MB on Home, 2.2 MB → 1.0 MB on Product); I did not look into why, it is not part of this batch.
- **Return visits:** faster on every seller and admin page (-37% to -74% in time), and the backend sees far less: Home 16 → 4 calls, Order detail 8 → 4, Analytics 4 → 2, Commission 1 → 0, Orders 5 → 4, Products 5 → 4. The exception is Admin Overview, 3 → 4 backend calls: in this throwaway set the traffic read answers 503 (the seller backend is not part of the admin set, same in B1), and the layer reads a failed read twice more by decision (4xx are final, 5xx retried twice); with the seller backend running it should be one call (not counted). The storefront return visits are a little slower (+17 to +51 ms), same cause as above.
- **Not re-measured:** the two staleness pages of B1 (inventory, categories) are a behaviour test, not part of the ten pages.

## Part 3. Final check (after the last source edit, commit 3)

| | Result |
|---|---|
| `pnpm install --frozen-lockfile` | clean, no tracked file changed |
| Type check, 27 workspaces | all pass, 0 errors |
| Lint (every workspace with a lint script; the three Next apps run ESLint) | all pass, 0 warnings |
| seller-backend (`node:test`) | 2,441 / 2,441 |
| All other workspaces (`node:test`) | 2,653 / 2,653 |
| Jest (3 workspaces) | 162 / 162 |
| **Total** | **5,256 / 5,256** (B6: 5,242; +14 = 9 clean-up, 2 `web-query`, 3 seller frontend) |
| Check files of the storefront-data and other check runners | all passed (41 + 2 + 2 + 3 + 7 + 7) |
| Guards | `check:claims`, `check:tokens`, `check:contrast`, `check:page-wrappers`, `check:env`, `check:motion`, `check:brand`: all 7 pass |
| Production builds, one at a time | seller-backend, admin-backend, seller-portal, admin-frontend, storefront: all 5 exit 0 |

No known-flaky test failed in the final run (auth manager-PIN is now deterministic; totp-version and the marketing-payments rate limit passed first time). No test was weakened or deleted; no existing test was changed except the one named in Part 2.

## Part 5. Console check on the production build

Every page was loaded as a full document and then walked again by in-app navigation, with the browser's console, thrown exceptions and every `/api` answer of 400 or more recorded. Example pictures were served, so there is no picture-host noise at all.

| App | Pages | Console errors or warnings | API answers >= 400 |
|---|---|---|---|
| Seller portal | 42: Home, Orders, Order detail (and 7 more orders), Products, product editor, new product, Customers, customer detail, Inventory, Analytics, Earnings, Returns, Inbox, Carts, Categories, Media, Pages and page editor, Blog and article editor, Discounts, Reviews, Referrals, Broadcast, Billing, Team, API keys, Store settings, Online store, Domain, Account, Support and ticket, POS | 0 (document loads), 0 (in-app walk) | 0 |
| Admin console | 22 (every page in the sidebar, 2 details) | 0 | 0 |
| Storefront | 18: Home, Products, 2 products, Collections, 2 collections, Cart, Checkout, Search, Track, Favourites, Pages (about, size guide, contact), Blog and an article | 0 | 0 |

- No hydration message on any page, including Home, Orders and Products, which now render their data in the document (CO-222 did not appear; it was never reproduced, so this is "not seen", not "fixed").
- The admin pass needed one extra step: 8 admin pages (products, reviews, orders, sellers, support, contact, subscription payments, referrals) read the seller backend. In the admin-only set of B1 they answer 503 (the first pass showed 9 pages with 503: those 8 and Overview, whose traffic read is the 503 noted in B1). With the seller backend also running, all 9 are clean. That is a property of the test set, not of the layer.

### What I could not check

- A phone or a slow network: the check is a desktop Edge at 1366x900 on localhost. The seed's "first render counts as fresh" rule is for slow starts, and is covered by a test, not by a slow-phone run.
- Browsers that do not send `Sec-Fetch-Dest` (Safari before 16.4, old WebViews): they get no server read and behave as in B3 (an empty shape first). Not tested in those browsers.
- A real CDN in front of the storefront (open point of B6: `Vary` has no Host).
- Card payments (D4 is still sent for Cash on Delivery only).
- The admin frontend's final build was measured one build earlier (before the `seed` option was added to the shared `web-query`); the change is additive and the final build was console-checked.

## Decisions I need from you

1. **B6 Decision 2 (still open):** should card orders also send `expectedTotal`? Recommended: yes, in the same way, once card payment is live.
2. **Storefront first load is 22 to 81 ms slower** because of the one-minute window. Recommended: accept it (it is what makes the 60 s worst case true). The other choice is a 2-minute window with a 120 s worst case; I did not try it.

## Files

New: `packages/platform-kit/src/fetch-cache-cleanup.ts` and its test, `apps/seller/frontend/lib/server-seed.ts`. Changed: `apps/storefront/instrumentation.ts`, `apps/storefront/.env.example`, `SETUP.md`, `packages/platform-kit/package.json`, `packages/storefront-data/test/purge-wiring.check.ts`, `packages/auth/test/manager-pin.test.ts`, `packages/web-query/src/{react.tsx,stale.ts,index.ts,web-query.test.ts}` and its README, the seller frontend Home, Orders, Products pages and their views, `lib/hooks/use-dashboard-fetch.ts`, `lib/product-list-url.ts`, `test/layer-pages.test.ts`.

## Appendix: every metric of B1, before and after

Medians of three runs, same method. "Repeated" is the same call made more than once in one page load; "waterfall" is calls that start only after another finished.

#### First load

| Page | Metric | Before (B1) | After | Change |
|---|---|---:|---:|---:|
| seller-home | TTFB ms | 232 | 206 | -11% |
| seller-home | Main content ms | 401 | 361 | -10% |
| seller-home | LCP ms | 456 | 448 | -2% |
| seller-home | Requests | 49 | 41 | -16% |
| seller-home | KB | 450 | 457 | +2% |
| seller-home | RSC fetches | 16 | 6 | -62% |
| seller-home | Browser API calls | 3 | 2 | -33% |
| seller-home | of them repeated | 0 | 0 | 0 |
| seller-home | of them in a waterfall | 0 | 0 | 0 |
| seller-home | Backend calls | 19 | 17 | -11% |
| seller-home | of them repeated | 4 | 3 | -25% |
| seller-home | of them in a waterfall | 18 | 16 | -11% |
| seller-home | Longest backend chain | 5 | 6 | +20% |
| seller-orders | TTFB ms | 109 | 113 | +4% |
| seller-orders | Main content ms | 538 | 187 | -65% |
| seller-orders | LCP ms | 356 | 340 | -4% |
| seller-orders | Requests | 56 | 38 | -32% |
| seller-orders | KB | 507 | 474 | -7% |
| seller-orders | RSC fetches | 22 | 2 | -91% |
| seller-orders | Browser API calls | 2 | 2 | +0% |
| seller-orders | of them repeated | 0 | 0 | 0 |
| seller-orders | of them in a waterfall | 0 | 0 | 0 |
| seller-orders | Backend calls | 8 | 8 | +0% |
| seller-orders | of them repeated | 2 | 2 | +0% |
| seller-orders | of them in a waterfall | 7 | 7 | +0% |
| seller-orders | Longest backend chain | 6 | 6 | +0% |
| seller-order-detail | TTFB ms | 124 | 124 | +0% |
| seller-order-detail | Main content ms | 858 | 637 | -26% |
| seller-order-detail | LCP ms | 888 | 676 | -24% |
| seller-order-detail | Requests | 55 | 44 | -20% |
| seller-order-detail | KB | 500 | 512 | +2% |
| seller-order-detail | RSC fetches | 13 | 1 | -92% |
| seller-order-detail | Browser API calls | 5 | 5 | +0% |
| seller-order-detail | of them repeated | 0 | 0 | 0 |
| seller-order-detail | of them in a waterfall | 2 | 2 | +0% |
| seller-order-detail | Backend calls | 13 | 13 | +0% |
| seller-order-detail | of them repeated | 5 | 5 | +0% |
| seller-order-detail | of them in a waterfall | 12 | 12 | +0% |
| seller-order-detail | Longest backend chain | 7 | 7 | +0% |
| seller-products | TTFB ms | 106 | 113 | +7% |
| seller-products | Main content ms | 531 | 179 | -66% |
| seller-products | LCP ms | 404 | 320 | -21% |
| seller-products | Requests | 62 | 45 | -27% |
| seller-products | KB | 456 | 423 | -7% |
| seller-products | RSC fetches | 21 | 5 | -76% |
| seller-products | Browser API calls | 2 | 2 | +0% |
| seller-products | of them repeated | 0 | 0 | 0 |
| seller-products | of them in a waterfall | 0 | 0 | 0 |
| seller-products | Backend calls | 8 | 8 | +0% |
| seller-products | of them repeated | 2 | 2 | +0% |
| seller-products | of them in a waterfall | 7 | 7 | +0% |
| seller-products | Longest backend chain | 5 | 5 | +0% |
| seller-analytics | TTFB ms | 105 | 112 | +7% |
| seller-analytics | Main content ms | 705 | 669 | -5% |
| seller-analytics | LCP ms | 312 | 292 | -6% |
| seller-analytics | Requests | 53 | 44 | -17% |
| seller-analytics | KB | 589 | 565 | -4% |
| seller-analytics | RSC fetches | 11 | 1 | -91% |
| seller-analytics | Browser API calls | 3 | 3 | +0% |
| seller-analytics | of them repeated | 0 | 0 | 0 |
| seller-analytics | of them in a waterfall | 0 | 0 | 0 |
| seller-analytics | Backend calls | 9 | 9 | +0% |
| seller-analytics | of them repeated | 3 | 3 | +0% |
| seller-analytics | of them in a waterfall | 8 | 8 | +0% |
| seller-analytics | Longest backend chain | 5 | 5 | +0% |
| admin-overview | TTFB ms | 61 | 48 | -21% |
| admin-overview | Main content ms | 593 | 518 | -13% |
| admin-overview | LCP ms | 644 | 232 | -64% |
| admin-overview | Requests | 38 | 30 | -21% |
| admin-overview | KB | 362 | 367 | +1% |
| admin-overview | RSC fetches | 15 | 3 | -80% |
| admin-overview | Browser API calls | 2 | 4 | +100% |
| admin-overview | of them repeated | 0 | 2 | +2 |
| admin-overview | of them in a waterfall | 1 | 3 | +200% |
| admin-overview | Backend calls | 4 | 6 | +50% |
| admin-overview | of them repeated | 1 | 3 | +200% |
| admin-overview | of them in a waterfall | 2 | 4 | +100% |
| admin-overview | Longest backend chain | 3 | 5 | +67% |
| admin-commission | TTFB ms | 42 | 41 | -2% |
| admin-commission | Main content ms | 623 | 525 | -16% |
| admin-commission | LCP ms | 496 | 432 | -13% |
| admin-commission | Requests | 44 | 26 | -41% |
| admin-commission | KB | 375 | 373 | -1% |
| admin-commission | RSC fetches | 22 | 1 | -95% |
| admin-commission | Browser API calls | 1 | 1 | +0% |
| admin-commission | of them repeated | 0 | 0 | 0 |
| admin-commission | of them in a waterfall | 0 | 0 | 0 |
| admin-commission | Backend calls | 2 | 2 | +0% |
| admin-commission | of them repeated | 0 | 0 | 0 |
| admin-commission | of them in a waterfall | 1 | 1 | +0% |
| admin-commission | Longest backend chain | 2 | 2 | +0% |
| store-home | TTFB ms | 56 | 72 | +29% |
| store-home | Main content ms | 148 | 194 | +31% |
| store-home | LCP ms | 680 | 636 | -6% |
| store-home | Requests | 50 | 43 | -14% |
| store-home | KB | 3486 | 2274 | -35% |
| store-home | RSC fetches | 4 | 2 | -50% |
| store-home | Browser API calls | 1 | 1 | +0% |
| store-home | of them repeated | 0 | 0 | 0 |
| store-home | of them in a waterfall | 0 | 0 | 0 |
| store-home | Backend calls | 1 | 4 | +300% |
| store-home | of them repeated | 0 | 0 | 0 |
| store-home | of them in a waterfall | 0 | 3 | +3 |
| store-home | Longest backend chain | 1 | 4 | +300% |
| store-product | TTFB ms | 46 | 121 | +163% |
| store-product | Main content ms | 159 | 240 | +51% |
| store-product | LCP ms | 644 | 400 | -38% |
| store-product | Requests | 48 | 40 | -17% |
| store-product | KB | 2180 | 960 | -56% |
| store-product | RSC fetches | 5 | 2 | -60% |
| store-product | Browser API calls | 2 | 2 | +0% |
| store-product | of them repeated | 1 | 1 | +0% |
| store-product | of them in a waterfall | 0 | 0 | 0 |
| store-product | Backend calls | 3 | 7 | +133% |
| store-product | of them repeated | 1 | 1 | +0% |
| store-product | of them in a waterfall | 2 | 5 | +150% |
| store-product | Longest backend chain | 2 | 4 | +100% |
| store-collection | TTFB ms | 42 | 62 | +48% |
| store-collection | Main content ms | 148 | 170 | +15% |
| store-collection | LCP ms | 544 | 588 | +8% |
| store-collection | Requests | 46 | 44 | -4% |
| store-collection | KB | 1351 | 1350 | 0% |
| store-collection | RSC fetches | 7 | 5 | -29% |
| store-collection | Browser API calls | 1 | 1 | +0% |
| store-collection | of them repeated | 0 | 0 | 0 |
| store-collection | of them in a waterfall | 0 | 0 | 0 |
| store-collection | Backend calls | 1 | 4 | +300% |
| store-collection | of them repeated | 0 | 0 | 0 |
| store-collection | of them in a waterfall | 0 | 2 | +2 |
| store-collection | Longest backend chain | 1 | 3 | +200% |

#### Return visit (in-app navigation away and back)

| Page | Metric | Before (B1) | After | Change |
|---|---|---:|---:|---:|
| seller-home | Main content ms | 245 | 89 | -64% |
| seller-home | Requests | 3 | 2 | -33% |
| seller-home | KB | 16 | 4 | -75% |
| seller-home | RSC fetches | 1 | 1 | +0% |
| seller-home | Browser API calls | 2 | 1 | -50% |
| seller-home | Backend calls | 16 | 4 | -75% |
| seller-orders | Main content ms | 415 | 114 | -73% |
| seller-orders | Requests | 2 | 2 | +0% |
| seller-orders | KB | 44 | 4 | -91% |
| seller-orders | RSC fetches | 1 | 1 | +0% |
| seller-orders | Browser API calls | 1 | 1 | +0% |
| seller-orders | Backend calls | 5 | 4 | -20% |
| seller-order-detail | Main content ms | 151 | 95 | -37% |
| seller-order-detail | Requests | 5 | 3 | -40% |
| seller-order-detail | KB | 9 | 6 | -33% |
| seller-order-detail | RSC fetches | 1 | 1 | +0% |
| seller-order-detail | Browser API calls | 4 | 2 | -50% |
| seller-order-detail | Backend calls | 8 | 4 | -50% |
| seller-products | Main content ms | 424 | 112 | -74% |
| seller-products | Requests | 10 | 8 | -20% |
| seller-products | KB | 8 | 6 | -25% |
| seller-products | RSC fetches | 1 | 1 | +0% |
| seller-products | Browser API calls | 1 | 1 | +0% |
| seller-products | Backend calls | 5 | 4 | -20% |
| seller-analytics | Main content ms | 186 | 109 | -41% |
| seller-analytics | Requests | 3 | 2 | -33% |
| seller-analytics | KB | 8 | 2 | -75% |
| seller-analytics | RSC fetches | 1 | 1 | +0% |
| seller-analytics | Browser API calls | 2 | 1 | -50% |
| seller-analytics | Backend calls | 4 | 2 | -50% |
| admin-overview | Main content ms | 113 | 59 | -48% |
| admin-overview | Requests | 3 | 4 | +33% |
| admin-overview | KB | 3 | 4 | +33% |
| admin-overview | RSC fetches | 1 | 1 | +0% |
| admin-overview | Browser API calls | 2 | 3 | +50% |
| admin-overview | Backend calls | 3 | 4 | +33% |
| admin-commission | Main content ms | 82 | 46 | -44% |
| admin-commission | Requests | 2 | 1 | -50% |
| admin-commission | KB | 4 | 2 | -50% |
| admin-commission | RSC fetches | 1 | 1 | +0% |
| admin-commission | Browser API calls | 1 | 0 | -100% |
| admin-commission | Backend calls | 1 | 0 | -100% |
| store-home | Main content ms | 72 | 89 | +24% |
| store-home | Requests | 6 | 2 | -67% |
| store-home | KB | 4 | 4 | +0% |
| store-home | RSC fetches | 1 | 1 | +0% |
| store-home | Browser API calls | 0 | 0 | 0 |
| store-home | Backend calls | 0 | 0 | 0 |
| store-product | Main content ms | 72 | 123 | +71% |
| store-product | Requests | 2 | 2 | +0% |
| store-product | KB | 3 | 3 | +0% |
| store-product | RSC fetches | 1 | 1 | +0% |
| store-product | Browser API calls | 1 | 1 | +0% |
| store-product | Backend calls | 1 | 3 | +200% |
| store-collection | Main content ms | 58 | 77 | +33% |
| store-collection | Requests | 1 | 1 | +0% |
| store-collection | KB | 3 | 3 | +0% |
| store-collection | RSC fetches | 1 | 1 | +0% |
| store-collection | Browser API calls | 0 | 0 | 0 |
| store-collection | Backend calls | 0 | 0 | 0 |

