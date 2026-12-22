# S12-B8: verification of the 7 gates in a real browser

Date 2026-12-22 and 23. Branch `sprint-12-caching`, on top of `dc42cb6` (B7). Local commits only, nothing pushed. Docker and `mongo-verify` were already running and were not touched; no `ara-*` container and no `.env` file was touched.

Production builds, throwaway database, one server set at a time, example picture server on, headless Edge driven with real clicks, real typing and real tab switching (the tab really goes hidden and visible). The changes in V-03, V-04 and V-07 were made on the portal's and the console's own screens. Exceptions, where a script did it: signing in to most tabs, the level change in the database (asked for), the cash commission percent, and setting a stock number between two clicks.

## Result per gate

| Gate | Result |
|---|---|
| V-01 Build and CI | **PASS** locally. **CI itself has not run**: it starts only when you push and open the PR |
| V-02 Numbers | Seller portal and admin **PASS**. Storefront: **ACCEPTED TRADE-OFF** (22 to 81 ms slower), not a pass |
| V-03 Invalidation | **PASS** |
| V-04 Storefront freshness | **PASS** |
| V-05 No leaks | **FAIL, fixed**: two faults found and fixed, then PASS |
| V-06 Mobile unchanged | **PASS** |
| V-07 Full journey | **PASS** |

## V-01 Build and CI: PASS (local)

Run after the last source edit.

| | Result |
|---|---|
| `pnpm install --frozen-lockfile` | clean |
| Type check, 27 workspaces | all pass, 0 errors |
| Lint | exit 0 |
| seller-backend tests | 2,441 / 2,441 |
| All other `node:test` workspaces | 2,656 / 2,656 |
| Jest (3 mobile workspaces) | 162 / 162 |
| **Total** | **5,259 / 5,259** (B7: 5,256; +3 new) |
| Check files (storefront data, themes, theme lab) | 41 + 2 + 2 + 3 + 7 + 7, all passed |
| Guards: claims, tokens, contrast, page-wrappers, env, motion, brand | all 7 pass |
| Production builds | seller-backend, seller-portal, admin-backend, admin-frontend, storefront: all 5 exit 0 |

Console of the final builds, document load and then in-app walk: seller portal 42 pages plus login and signup (load only), admin 20, storefront 12: no error, no hydration message, no API answer of 400 or more. V-05 was run again on the final seller portal and admin builds and holds.

No known-flaky test failed. No test was deleted or weakened. One existing test changed: in `apps/admin/frontend/test/layer-admin.test.ts` the text match for `< 30_000` in the hook became a check that the hook uses `createLevelCheck()` and that its gap is exactly 30,000 ms, because the rule moved to its own file; a new test runs that rule with a clock.

## V-02 Numbers

From the B7 table (median of 3, ms). Not measured again; the two fixes below run only at sign-in and on a refused read. "Control" is the pre-sprint code measured on the same day as the after-run. Differences under about 100 ms are noise.

| Page | First load, before → after | Control | Return visit, before → after | Verdict |
|---|---|---:|---|---|
| Seller Home | 401 → 361 | 449 | 245 → 89 | PASS |
| Seller Orders list | 538 → 187 | 526 | 415 → 114 | PASS |
| Seller Order detail | 858 → 637 | 696 | 151 → 95 | PASS |
| Seller Products list | 531 → 179 | 581 | 424 → 112 | PASS |
| Seller Analytics | 705 → 669 | 620 | 186 → 109 | PASS (first load equal: 49 ms over the control, inside the noise) |
| Admin Overview | 593 → 518 | 485 | 113 → 59 | PASS (first load equal: 33 ms over the control, inside the noise) |
| Admin Commission | 623 → 525 | 558 | 82 → 46 | PASS |
| Store Home | 148 → 194 | 143 | 72 → 89 | ACCEPTED TRADE-OFF |
| Store Product | 159 → 240 | 145 | 72 → 123 | ACCEPTED TRADE-OFF |
| Store Collection | 148 → 170 | 141 | 58 → 77 | ACCEPTED TRADE-OFF |

The storefront is slower on purpose: the one-minute window makes one visitor per page and minute wait for a fresh read, and that is what guarantees the 60 seconds of V-04. The owner accepted it.

## V-03 Invalidation: PASS

Owner in two tabs, plus a second person in another browser with fewer rights (staff, support or manager, depending on the page). Changed in both directions: product price, order status (Processing, Dispatched), customer note and tag, discount. Lists are right after returning to the tab, details are right when opened again, in both tabs and in the other browser. Staff has no Discounts or Customers menu, and the discounts read answers 403. Admin console, two admins and two tabs: banner text and the default commission rate (4 → 6 → 4). Consoles clean.

What to know about how it behaves (all by earlier decision):

- Pages with a form and money pages (Discounts, admin Commission, platform banner) do **not** refresh when you only return to the tab. They are right when opened again.
- Another person's browser gets no signal. If they move around inside the app without leaving the tab, they can see the old value for the cache time: measured 10 s for a discount, 60 s for a customer tag. Returning to the tab updates the plain lists at once.

## V-04 Storefront freshness: PASS

| Changed in the portal | Visible in the store after |
|---|---:|
| Price | 1.2 s |
| Sold out / back in stock | 0.7 s / 0.5 s |
| Theme Noor / back to Milli | 1.4 s / 0.9 s |
| A price with the purge **not sent at all** | 44.6 s |

- Checkout showed the new price without a reload.
- D4: with the price changed after the quote, the click answered 409, "The price changed, please check your order. The new total is Rs. 3,199.", no order was made and no stock moved. The second click placed the order at Rs. 3,199.
- Sold out between a filled checkout and the click: "Sock Basket Gift Set is out of stock. Please remove it and try again.", no order.
- Sold out while an older product page was still open: the page still lets the shopper add it to the cart, and the checkout then says "Sock Basket Gift Set is sold out. Remove it to continue." with the order button disabled. It cannot be bought.
- In that last case the browser console shows one 400 from `/api/storefront/abandoned-cart`. It is the designed answer (a cart with nothing buyable is not stored) and that code did not change in this sprint. Not touched.

## V-05 No leaks: FAIL, fixed, now PASS

**Fault 1: a second sign-in did not clear the first account's open tab (seller portal).** A second account signed in from another tab; the first tab kept the old account's data on screen and in its cache until its next request. The sign-in and sign-up forms now tell every tab who is signed in; a tab of another account clears itself and leaves at once. Tabs of the *same* account are left alone, so a half-typed form survives signing in again. The admin console already did this.

**Fault 2: a second level change within 30 seconds was missed (admin console).** The console re-reads the operator's level after a 403, at most once in 30 seconds. A 403 inside those 30 seconds was dropped, so the old level's menu and cache stayed (watched for 36 s). Now what no screen shows is cleared at once, and one check runs when the 30 seconds are over. A page that is refused for good still does not loop (2 reads, then silent for 73 s).

After the fixes, with an owner, a second role, a second account and an admin in ONE browser: 30 of 30 checks pass (store switch, role change in two tabs, sign-out in two tabs, Back stays signed out, second sign-in, portal and admin do not disturb each other).

**The 403 path in a real browser:** admin console open on Orders, level changed to finance in the database, next read answered 403: the owner's cache is empty, the finance menu is drawn and "You cannot open this page" shows after 1.7 s, without a reload. A second change right after it was picked up 28 s later without a click.

One run of seven, with my request interception switched on, did not follow a link to Stores. 40 navigations without the interception lost none. I put it down to the interception; that is not proven.

## V-06 Mobile unchanged: PASS

- `git diff 018af20..HEAD -- apps/seller/mobile apps/admin/mobile packages/mobile-kit` is empty, and this batch does not touch them.
- Tests: mobile-kit 74, admin mobile 33, seller mobile 55, all pass.
- Switch on: seller `POST auth/login` 200, `GET stores` 200, `GET orders` 200 with the database's count (51). Admin `POST auth/login` answers 403 `TOTP_ENROLMENT_REQUIRED` for a right password (the second factor every admin phone needs) and `GET devices` without a token 401. **I did not go past the second factor**, so no signed-in admin phone call was made.
- Switch off: the same five calls answer 404. It was turned on only for the servers of that check and **is off**.

## V-07 Full journey: PASS

1. The seller changed the title and price of Ribbed Crew Socks (650 → 710). Seen on the collection page after 0.7 s and on the product page after 1.4 s.
2. The shopper bought one with Cash on Delivery: 710 + 200 delivery = **910** on the button, on the confirmation page and in the order.
3. The seller's Orders tab, opened before the order existed, showed it at 910 on return; count 50 → 51; Home lists it; Inventory shows one less.
4. Confirmed, dispatched, delivered, cash collected on the order page; the second tab showed Delivered.
5. Admin Orders shows it at 910; the count is 201, the same as the database, and the Overview's statuses add up to 201.

Cash on Delivery has a 0% commission by default, so for that order "equal" only means 0 = 0. I therefore repeated the delivery step with the cash commission at 3% and an order of 3,199:

| 30 days, Bilal Basics | Ledger | Seller Earnings | Admin report | Admin Overview |
|---|---:|---:|---:|---:|
| Commission | 96 | 96 | 96 | 96 (whole platform) |
| Sales | 50,794 | 50,794 | 50,794 | 50,794 |
| Orders | 18 | 18 | 18 | not shown per store |
| Balance | -96 | -96 | -96 | owed 96 (whole platform) |

The percent is back at 0. Seller, shopper and admin consoles: no errors.

## What I could not check

- CI (it needs your push).
- A phone or a slow network; Safari and other browsers. Only desktop Edge on this PC.
- A real CDN in front of the storefront.
- Card payments, and with them card commission.
- A signed-in admin phone call (see V-06).

## Left in the throwaway database

Orders `ORD-UYUKAW8N` and `ORD-YB8SCZ5K` are new and delivered (the second with a commission of Rs. 96); `ORD-5FWGNMHA` is processing and `ORD-XQJKCR4Z` dispatched. Prices, stock of the gift set, theme, banner, rates, roles and levels were put back.

## Decision I need from you

Open since B6: should **card** orders also be refused when the total differs from the one shown? Recommended: yes, once card payment is live.

## Files

Changed: `packages/web-query/src/{invalidate.ts,index.ts,provider.test.ts}` and its README, the seller portal's `app/login/page.tsx`, `app/signup/page.tsx`, `test/layer-rest.test.ts`, the admin console's `lib/hooks/use-admin-fetch.ts`, `test/layer-admin.test.ts`, one line of `SETUP.md` section 16. New: `apps/admin/frontend/lib/level-check.ts`, this report, `S12-PR-TEXT.md`.
