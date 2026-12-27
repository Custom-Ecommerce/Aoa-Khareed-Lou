# Sprint 16 T5: seller portal part 2 and the counter (checklist section 4, tests 4.29 to 4.55)

Date 2026-12-24, computer Laptop-A (Chrome "Browser 1"), branch `sprint-16-testing`, production builds.

## Counts (27 tests)

| result | count | tests |
|---|---|---|
| PASS | 15 | 4.30, 4.32, 4.33, 4.34, 4.36, 4.37, 4.38, 4.41, 4.43, 4.44, 4.45, 4.46, 4.50, 4.52, 4.53 |
| FIXED | 6 | 4.31, 4.35, 4.47, 4.49, 4.54, 4.55 |
| OWNER-DECISION | 6 | 4.29, 4.39, 4.40, 4.42, 4.48, 4.51 |
| NA, OWNER, DEFERRED-S17, OPEN | 0 | |

In the six OWNER-DECISION tests, everything that exists works. One part named in the checklist was never built (see the decisions). A note for every test is in RESULTS.csv.

## Bugs: 16 found, 16 fixed

| id | severity | what | commit |
|---|---|---|---|
| 022 | P2 | a retry of the sale that took the last unit was answered "out of stock", though the sale was saved | e98e76b |
| 023 | P2 | Void was offered on a sale that was already refunded | 3c0f2cf |
| 024 | P2 | a scan while text was in the box was looked up together with that text, so nothing was found | 68c1fd9 |
| 025 | P2 | on a low laptop screen the cart items had only 24 px | de2ef52 |
| 026 | P2 | a discount that cannot be read (150 %) kept its last valid part (15 %) and Finish stayed on | db33c4e |
| 027 | P2 | an amount that is not whole rupees was taken as exact cash without a word | d66f5fe |
| 028 | P2 | after a reload the payment boxes were empty but the kept amounts still counted | b8be63f |
| 029 | P3 | a void whose answer was lost said "Press Finish again" | 68b97e7 |
| 030 | P3 | the browser filled a saved login into the reason and PIN | 4968c68 |
| 031 | P2 | a refused code said only "Invalid request" | d4332e1 |
| 032 | P3 | the first and last day followed the computer's time zone, not Pakistan | 64b807f |
| 033 | P3 | dates followed the computer's time zone, not Pakistan | 5f7ecaf |
| 034 | P3 | it said there was nothing while the lists were still loading | d5301dc |
| 035 | P2 | it offered card payments and switching off cash, though the platform has cards off | 1601f97 |
| 036 | P3 | after an upgrade request the message pointed below, the details are above | 1077d65 |
| 037 | P3 | an ended or used up code was shown as Active | def2c26 |

Each has a regression test that failed first (named in BUGS.md). No existing test was weakened or removed.

**One slip:** the first commit for 022 (bd9570b) went in while its new test still failed. e98e76b, right after it, completes the fix. The later bug fixes were committed only after their tests passed.

**One extra commit (5134176):** the counter fixes had pushed `PosCounter.tsx` to 810 lines, over the 800 limit. The cart row moved to its own file, with no change in behaviour.

## Files changed
- **Seller backend:** `lib/pos-sales.ts` and `test/pos-sales.test.ts`.
- **Seller portal:** the counter components, `lib/pos-cart.ts`, `lib/pos-scanner.ts`, `lib/pos-shift-view.ts`, `lib/articles.ts`, the discounts, broadcast and billing pages, `SubscriptionSection.tsx`. New: `lib/discount-form.ts`, `components/pos/CartLineRow.tsx`, `test/portal-t5.test.ts`.

## How it was tested
- **Screens in Chrome:** the counter, the sales tools, Online store, billing and the empty-store pages. All 18 pages of this batch were opened at 375 px: no sideways scroll, no console errors. The counter was also seen at 768 px and in light and dark.
- **By script, with real sessions through the portal's API:** role checks, limits, totals against raw orders, parallel sales, API keys, domains, password and email change, and most create, edit and delete steps.
- **Error screens:** nine pages were opened with the backend stopped. Each shows an error message instead of an empty list.
- **Retest of the fixes:** on rebuilt apps, all seen in Chrome except 022 (by API). 032 and 033 were seen on a computer already set to Pakistan time, so the time zone part is proven by their tests only.
- **Pictures and emails:** a local stand-in answered for Cloudinary. Emails went to `verify/outbox` only. The broadcast needs a signing secret for its unsubscribe links; a random one was used for the test.
- **No screenshots were saved.**
- **Test data changed (throwaway database only):** in store A1, counter sales, two shifts, manager PINs, SKUs on 8 products, orders, one broadcast, one customer unsubscribed, discount codes, a ticket, payout and delivery texts, and one staff member's name and phone. The store look was put back. The manager's shift at Till 2 is still open. Seller B has a claimed Growth payment, and `t4-empty@example.test` an open request: both are useful for T7.

## Not done, reason
- Receipts were checked as page layout and print CSS, not printed on paper.
- No real domain was connected; that needs a live address.
- Light and dark were compared on the counter, not on every page.
- The code graph (`graphify update`) was not run: in T4 it did not finish within its time limit. It is a git-ignored helper.

## Found, not touched
1. **For T7 (from T3):** a cashier sees "Edit" on the Products page; the backend refuses it.
2. **Plan feature text in the test database** names the old brand's web address. It was not found in the source, so check the live plan texts before launch.
3. **The DNS record name** a seller must add for a domain still starts with the old brand's prefix. Changing it affects domains already being verified.
4. `run-sprint-16.mjs`, `.claude/launch.json` and `Testing/` are the owner's and were left alone.

## Checks after the last source edit
- **Tests:** **5,437**, all passing (T4 had 5,421; the 16 new ones are regression tests). They are 5,213 node tests, 162 mobile tests and 62 check files. The first full run had one failure, the 800-line limit above. After that fix, the seller-portal tests, the design-tokens tests and all guards were run again and pass; the other workspaces were not touched in between.
- **Type-check:** all 27 projects clean; the portal again after the last edit. Lint passes in both seller apps.
- **Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports and size all pass.
- **Builds, one at a time:** seller-backend and seller-portal, the only apps changed, both pass.

## Decisions for the owner
Carried forward from T1 to T4 (details in those reports):
1. Outbox setting in the launcher. Recommendation: add `EMAIL_TRANSPORT: "outbox"`.
2. Test viewport on Laptop-A. Recommendation: accept 1280 px and the 375 px iframe.
3. Seed picture host for next/image. Recommendation: allow it in the launcher.
4. Theme previews on /themes. Recommendation: upload one picture per theme.
5. Cookie notice. Recommendation: none while there is no tracking.
6. Common passwords. Recommendation: refuse a short list, in T9.
7. Legal texts must be written and published before launch.
8. Pausing a store by the seller. Recommendation: admin only for version 1.
9. Low stock counted by two rules. Recommendation: use the seller's "Warn me at" everywhere.
10. Products has no channel filter. Recommendation: add it in a later sprint.
11. Nested categories. Recommendation: keep the flat list.
12. Sellers hiding reviews. Recommendation: admin only.

New. In each, option A is to leave it for version 1 and option B is to build it:

13. **Discount limit per customer (4.29).** Only a total limit exists, and codes are archived, not deleted. **Recommendation: B later** for the limit; keep archiving, because old orders name the code.
14. **CSV on the Earnings page (4.39).** The sales CSV on Analytics already has the commission. **Recommendation: A.**
15. **Payment proof as a picture (4.40).** Sellers can only paste a link. **Recommendation: B before launch.** Most sellers have a screenshot, not a link.
16. **Attachments on tickets (4.42).** **Recommendation: B later.**
17. **Line discount and notes at the counter (4.48).** **Recommendation: A.** The order discount covers most cases.
18. **Refund screen at the counter (4.51).** The API works, and the PIN text mentions refunds, but there is only a Void button. **Recommendation: B before shops use the counter.**
19. **Shifts of other people (4.52).** The owner has no screen to close a shift someone forgot, or to see expected and counted cash of closed shifts. **Recommendation: B later.**
20. **Dates on the billing page (4.40).** They follow UTC, so a plan ending late in the evening can show one day early. An existing test fixes this rule, so it was not changed. **Recommendation: B,** change it and the test to Pakistan days.
