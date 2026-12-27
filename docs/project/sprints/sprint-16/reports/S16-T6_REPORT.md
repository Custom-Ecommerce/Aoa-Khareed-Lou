# Sprint 16 T6: storefront for shoppers, four themes (checklist section 5, tests 5.1 to 5.29)

Date 2026-12-24, computer Laptop-A (Chrome "Browser 1"), branch `sprint-16-testing`, production builds.

Stores: A1 Milli, A2 Rang, A3 Noor, B1 Stiletto.

## Counts (29 tests)

| result | count | tests |
|---|---|---|
| PASS | 17 | 5.6, 5.7, 5.11 to 5.16, 5.18, 5.19, 5.21, 5.23 to 5.26, 5.28, 5.29 |
| FIXED | 11 | 5.1 to 5.5, 5.8, 5.9, 5.10, 5.17, 5.20, 5.27 |
| OWNER-DECISION | 1 | 5.22 |
| NA, OWNER, DEFERRED-S17, OPEN | 0 | |

A note for every test is in RESULTS.csv.

## Bugs: 15 found, 15 fixed (2 P1, 4 P2, 9 P3)

| id | severity | what | commit |
|---|---|---|---|
| 038 | P1 | all themes, products and search: only the newest 24 products were listed and searched; older ones could not be found | f274013, 76bc9bc |
| 039 | P2 | Milli, Rang, Noor checkout: a code refused at Place order was said only inside the closed summary, so the button seemed dead on a phone | 0af1a90 |
| 040 | P3 | Stiletto forms (CO-237): the edges of form boxes were about 1.4:1 | 2b7188b, 441728f |
| 041 | P3 | platform banner (CO-237): the Shop now button was 17 px high on a phone | b9c4196 |
| 042 | P3 | Stiletto search: a search without result said that a collection is empty | a91b999 |
| 043 | P3 | Stiletto product cards: prices had no comma (Rs. 11999) | 665e473 |
| 044 | P1 | Stiletto header: the search box did nothing on Enter; the search picture in the menu was not a button | cc19e2a |
| 045 | P2 | Stiletto home: hero words could not be read over a light part of the picture | 7896d1b |
| 046 | P3 | Stiletto checkout: a refused order was not announced to a screen reader | dad65e2 |
| 047 | P2 | Stiletto header and cart: icon buttons had no name; a person button did nothing | 7769bd2 |
| 048 | P3 | order, review and article dates: UTC or device days, so 00:00 to 05:00 in Pakistan showed the day before | a8903d1 |
| 049 | P2 | Stiletto product page: the colour wish a shopper typed was lost | 6f67189, 97c138b |
| 050 | P3 | Stiletto All Products: a product in no collection (old data) was counted but not shown | 8dd8282 |
| 051 | P3 | Stiletto review page: the stars were 20 px wide | 3e1cf2a |
| 052 | P3 | Stiletto cart: Size: N/A, Color: N/A for a product without options | d2de9a5 |

Each has a regression test that failed before the fix (named in BUGS.md). No existing test was weakened or removed. One existing test helper was changed for 038: the "unreachable store" in `storefront-gaps.check.ts` now has its paged list down too, because the search reads through that list. Its assertions are the same. Some of the Stiletto tests read the source text, because the theme has no component test runner; each of those fixes was also seen in Chrome. 046 is an attribute only and was checked in the page.

**The two that matter most.** 038: a store with more than 24 products was hiding the rest from the product list and from search, in every theme. 044: on Stiletto, typing in the header search and pressing Enter did nothing.

**CO-237 is closed** by 040 and 041.

**Visible changes to know about**
- The shade over the Stiletto hero picture went from 20 % to 55 %. White words need that much over a light picture.
- The person icon in the Stiletto desktop header is gone. It did nothing, and shoppers have no accounts.
- The colour wish on a Stiletto product now starts the order notes at checkout. The shopper can change it there.

## Order safety, numbers
- **Double order:** 17 orders were expected from the double clicks, double submits and last-item races. The database went from 332 to 349.
- **Last item:** in each theme, one order and one "out of stock" message.
- **Price change:** the message and the new total in all four themes; no order until the shopper presses again.
- **Freshness:** a new price in 1.3 s or less, a hidden product in 1.1 s or less (limit 60 s).

## Files changed
- **packages/storefront-data:** `server/catalog.ts`, `server/search.ts`, `client/use-checkout-flow.ts`, `domain/content.ts`, `platform-banner.tsx`, new `client/colour-wish.ts`, 3 new check files and 2 changed.
- **themes/milli, rang, noor:** `pages/cart-checkout.tsx`.
- **themes/stiletto:** tokens, header, search, cart drawer, hero, forms, checkout, product, catalogue, review and tracking pages. New: 3 new check files and 1 extended.

## How it was tested
- **Screens in Chrome:** 15 to 18 pages per theme, in light and dark, at 375 and 1280 px. A script measured overflow, broken pictures, contrast and small targets; the main pages were also looked at.
- **Whole purchase at 375 px in each theme:** product, cart, codes, wrong values, blocked phone, changed price, order, reload, tracking.
- **By script:** phone formats, code cases, tax, guessed order ids, freshness.
- **Emails** were read in `verify/outbox` only.
- **Retest:** all fixes on rebuilt apps. 048 is proven by its test only, because this computer is already on Pakistan time.
- **Screenshots:** 3, in `reports/proof/T6/` (Stiletto before and after).
- **Test data changed (throwaway database only):** about 40 orders named "T6 ...", codes T6OK, T6MIN, T6EXP, T6ONCE and T6SOON, phone 03009990001 blocked in A2, A3 and B1, four reviews, one return, four contact messages, some stock numbers. Prices, themes and tax switches were put back.

## Not done, reason
- **375 px was an iframe** in the desktop window, as in earlier batches. No real phone, so swiping with a finger was not tried.
- **Newsletter:** no live store shows the form, so its focus ring was checked in the code only.
- **Look freshness** (accent, font, words) was timed in store A1 only.
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **A store with more than 240 products** still shows only the newest 240 (5 pages of 48, an old limit). See decision 23.
2. **The filled stars** in Stiletto are gold on white, about 1.7:1. The number is written beside them.
3. **The platform banner in the test database** still has the old brand's name. It is saved data, not code.
4. `apps/seller/backend/src/app/api/stores/[id]/route.ts.bak`, `apps/storefront/pnpm-lock.yaml.bak` and `test-nothing.tmp` look like leftovers.
5. `run-sprint-16.mjs`, `.claude/launch.json` and `Testing/` are the owner's and were left alone.

## Checks after the last source edit
- **Tests:** **5,443**, all passing (T5 had 5,437; the 6 new ones are check files). They are 5,213 node tests, 162 mobile tests and 68 check files. The first full run had two failures, both from this batch's own fixes: the colour wish used browser storage inside a theme, which the layer rule forbids (moved to storefront-data, 97c138b), and the search check described under Bugs (76bc9bc). After that, all packages, themes and theme-lab were run again and pass. The seller and admin apps passed in the first run; nothing in them was touched since.
- **Type-check:** all 27 projects clean, after the last edit. Storefront lint passes.
- **Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports and size all pass.
- **Build:** the storefront, the only app that ships these changes, passes. theme-lab also shows the themes; it was type-checked and tested, not built.
- **Chrome again:** the moved colour wish still reaches the order notes at checkout.

## Decisions for the owner
Carried forward from T1 to T5 (details in those reports):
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
13. Discount limit per customer. Recommendation: build it later; keep archiving codes.
14. CSV on the Earnings page. Recommendation: leave it.
15. Payment proof as a picture. Recommendation: build it before launch.
16. Attachments on tickets. Recommendation: build later.
17. Line discount and notes at the counter. Recommendation: leave it.
18. Refund screen at the counter. Recommendation: build it before shops use the counter.
19. Shifts of other people. Recommendation: build later.
20. Dates on the billing page. Recommendation: change them, and the test, to Pakistan days.

New. In each, option A is to leave it for version 1 and option B is to build it:

21. **Filters and sort in Stiletto (5.2).** It shows one row per collection; the other three themes can filter and sort. **Recommendation: B later.** The rows and the search now cover the basics.
22. **Asking for a return online (5.22).** Only Stiletto has the form. In Milli, Rang and Noor the shopper must contact the store. No theme lets a shopper cancel an order. **Recommendation: B for returns before launch,** because the seller's returns page expects these requests; A for cancelling.
23. **Stores with more than 240 products.** **Recommendation: B before the first store that large.** Until then, raising the limit is a one-line change but makes every page heavier.
