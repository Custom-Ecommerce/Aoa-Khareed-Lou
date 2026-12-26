# Sprint 17, batch B2: the commission percent is fixed when the order is placed (decision 26)

Date: 2026-12-26. Branch: `sprint-17-decisions`. Result: decision 26 is built, tested and re-tested in Chrome.

## Please read first: the order of precedence in the batch text is not the rule in the code
The batch text says "store override, then plan, then platform default", and also "the same percent the platform rule uses today". These two do not agree. I kept today's rule, so no seller pays a different percent because of this change:

| Order | Percent |
|---|---|
| Cash on delivery (every order in version 1) | the platform's COD percent only. A store's own percent never applies (D-116) |
| Card (off in version 1) | the store's own percent, else the platform default |
| Counter sale | none (D-121) |

A **plan has no commission percent** anywhere in the code, so there is no plan step and no test for it. See question 1.

## What was built
| Piece | What |
|---|---|
| On the order | Two new fields, written once when an online order is placed: `commissionPercentAtOrder`, and `commissionPercentSource` (`store` or `platform`). No update through the order model can change them |
| One rule | `commissionPercentInForce` in `lib/commission.ts`, used at placement and, for older orders, at collection |
| Collection and the retry job | Use the percent on the order. An order without it uses the percent in force at collection, as before. No data migration |
| Returns and reversals | Unchanged: they already follow the order's own ledger entry, which now has the stored percent |
| Settings cannot be read at checkout | The order is still placed, without the field, and an error is logged. A guessed percent (0) is never stored |
| Seller portal, Earnings | The Rate column says "5% (fixed at order time)". On a phone, where that column is hidden, it is under the amount |
| Console, order detail | "Commission: 5% (fixed at order time)". Customer support does not get it, because that level may not read commission |
| Console texts | The COD percent hint, the rate dialog and the commission report now say that the percent is fixed when the order is placed |

Rounding is unchanged: Rs. 6,499 at 5 % is Rs. 325. Shoppers never receive the percent.

## On the day of the change
Orders already placed but not yet collected have no stored percent. They use the percent in force on the day of collection. To protect them, do not change the COD percent until they are collected.

Deploy the seller backend, the admin backend and the console together. An older console refuses an order detail with the new field.

## Tests
Before: 5,562. After: **5,580** (18 new). The full run had one failure: the known flaky "flood" test in `storefront-events` (CO-214). It passed when run again (12 of 12).

New: `commission-at-order.test.ts` (12), and one each in `earnings`, `admin-orders-kpi`, `admin-orders` (admin backend), `order` (db-schemas), `earnings-lib` (portal) and `orders-lib` (console).
They cover: a percent change after the order, 0 %, older orders, unusable values, precedence, card orders, returns and reversals, the retry job, rounding, counter sales, a failed settings read, and what shoppers see.

**Seen to fail first.** The 6 single tests failed before the change. The new file could not load, because its functions did not exist. So I also switched the stored percent off in the finished code: the 6 tests that depend on it failed, and passed again when it was back.

### Old tests changed
None had an expected value changed. `commission-rates-gateway` (console) got one more check: the sentence must say "orders placed after this change" (it said "paid after"). `admin-orders` (admin backend) can now set the admin level.

## Chrome retest (Laptop-A, production builds)
The browser names were swapped again: this laptop's Chrome is now shown as "Browser 2". I selected it by its deviceId.

| Step | Result |
|---|---|
| Console: COD percent set to 5; shopper orders for Rs. 3,300 (ORD-GGWTN9HJ) | pass: 5 stored on the order |
| Console: COD percent set to 8; second order for Rs. 1,200 plus delivery (ORD-M4XNTVHC) | pass: 8 stored |
| Both delivered and collected while the percent is 8 | pass: Rs. 165 (5 %) and Rs. 96 (8 %, delivery not counted) |
| Seller Earnings, desktop and 375 px | pass: old percent on the first, new on the second; older rows show the percent only |
| Console order detail | pass: 5 % and 8 % |
| Commission report against Earnings | pass: Rs. 261 on Rs. 25,793 in both |
| Customer support opens the order | pass: no commission shown |
| COD percent put back to 0 | pass: the first order still says 5 % |
| Browser console errors | none seen |

- **By button:** both orders, and "collected" for the first one. **By script in the page:** the steps to delivered, and "collected" for the second one.
- **The report figures** for this store were read through the console's own API. Two test stores have the same name, and the report I opened on screen was the other one's.
- **Not tried in Chrome:** a return after a percent change, and an older order (both proven by tests).
- **Phone width** was an iframe, as in earlier batches. Only the dark look was checked; no new colours were added.
- **Pictures:** `reports/proof/B2/` (3).
- **Left in the throwaway database:** the two orders, their ledger rows and three settings changes in the audit log.

## Commits and files
- 471389f5 the rule, the order fields, tests, `docs/setup/SETUP.md`
- 5d6bd5bc Earnings and console
- a068b962 a test that waited on a database
- and the commit with this report

Source: `packages/db-schemas` (order), `packages/contracts` (payouts, admin-orders), `packages/auth` (policy), seller backend (commission, commission-backfill, platform-settings, order-service, earnings, admin-orders, backfill route comment), admin backend (admin-orders and its route), console (orders, commission-rates, orders view, settings form, report dialog), portal (earnings lib and page).

## Final checks
Type-check: 27 of 27. Tests: every workspace. Guards: all 10 pass. Lint: seller backend and portal clean (the admin apps have no lint script). Production builds: seller backend, admin backend, console and portal pass. The storefront was not changed and not built; its earlier build was used for the retest.

## Bugs
None found, none fixed.

## Not done, reason
- The plan step in the precedence and its test: plans have no commission percent (see above).

## Questions for the owner
1. Should a store's own percent, or a percent per plan, also apply to cash on delivery? Today neither does. Recommendation: leave it for version 1. It would change what sellers pay.
2. The seller sees the percent of an order only in Earnings, after the cash is collected. The batch asked for it where the commission amount is already shown. Should the seller's order page also show it from the first day? Recommendation: yes. It fits the reason for this decision and is a small change.

## For the owner to check in Sprint 18
- Set the real COD percent before the first real order. It is 0 on a new database.
- On the real hosting: place one order, change the percent, collect the cash, and see the old percent in Earnings.
- The terms for sellers should say that the percent of the day of the order counts.
