# Sprint 16 T4: seller portal, dashboard to reviews (checklist section 4, tests 4.1 to 4.28)

Date 2026-12-24, computer Laptop-A (Chrome "Browser 1"), branch `sprint-16-testing`, production builds.

Earlier T4 sessions were cut off by the usage limit before any commit. This session used their saved evidence, finished the open checks, and fixed and retested everything.

## Counts (28 tests)

| result | count | tests |
|---|---|---|
| PASS | 18 | |
| FIXED | 10 | 4.2, 4.5, 4.8, 4.9, 4.12, 4.13, 4.16, 4.18, 4.25, 4.27 |
| NA, OWNER, OWNER-DECISION, DEFERRED-S17, OPEN | 0 | |

A note for every test is in RESULTS.csv.

## Bugs: 10 found, 10 fixed

| id | severity | what | commit |
|---|---|---|---|
| 012 | P2 | the address preview dropped accented letters, and a dash could not be typed (products, pages, articles) | e26dac1 |
| 013 | P3 | the refund cap message wrote "Rs. 1500" (CO-240) | ba66fb6 |
| 014 | P2 | an empty, damaged or wrong picture file got an unclear refusal | 77d51a8 |
| 015 | P3 | a page past the end said "No products yet" (Products, Orders) | 0a22528 |
| 016 | P2 | "Last order" in the customers export was the UTC day | bb9e449 |
| 017 | P3 | stock history showed "return restock" | 64f15fc |
| 018 | P3 | an import row showed the code "PLAN_LIMIT_REACHED:" | 087684b |
| 019 | P2 | the import dropped unknown columns without a word | 390c7ca |
| 020 | P2 | the phone menu stayed open after a link was tapped | 881ca16 |
| 021 | P3 | "Try again" on "Can't reach the server" opened the store list | fac45a5 |

Each has a regression test that failed first (named in BUGS.md). No existing test was weakened or removed.

## Files changed
- **Seller backend:** `api/media/route.ts`, `lib/cloudinary.ts`, `lib/customers.ts`, `lib/product-import.ts`, `lib/return-actions.ts`, and four test files.
- **Seller portal:** product, page and article forms, products and orders lists, sidebar, `WorkspaceNotice.tsx`, import page, `lib/format.ts`, `lib/product-actions.ts`. New: `lib/slug.ts`, `lib/page-range.ts`, `shared/PastLastPage.tsx`, `shared/ReloadButton.tsx`, and tests `slug.test.ts` and `portal-t4.test.ts`.

## How it was tested
- **Every page:** empty state (a new store without orders), loading skeleton, error state with the backend stopped, recovery, 375 px, light and dark. The light and dark sweep covered 11 pages; the 375 px sweep covered 14, including edit, import, order detail and print.
- **Retest of the fixes:** on rebuilt apps. 012 was typed in the product form; the page and article forms use the same helper and are covered by tests only. The others were seen in Chrome, except 013 (server message) and 016 (export file). 016 was read in the exported file; 013 is proven by its test only, because the portal's own check stops the amount before the server does.
- **Partly by script:** role checks, order jumps, refund limits, CSV files and midnight orders used the portal's API with real sessions.
- **Pictures:** a local stand-in answered for Cloudinary. The real service was not used.
- **Emails:** new order, confirmed, received and cancelled were read in `verify/outbox`. Nothing was sent.
- **No screenshots were saved** as before/after proof. The texts seen are in this report and the bug list.
- **Test data changed (throwaway database only):** in store A1, about 12 orders, returns, a review and replies, a customer note, imported products, a category moved, stock counts, notifications read. Two orders had their time set by script for the midnight test. The COD commission was 5% for a moment and is 0% again. The account `t4-empty@example.test` and its store are new.

## Not done, reason
- The slips were checked as page layout, not printed on paper.
- The code graph (`graphify update`) did not finish within its time limit. It is a git-ignored helper and nothing depends on it.
- A cancel after dispatch cannot be tried in the portal, because the button is not shown then. The refusal was checked by API.

## Found, not touched
1. **For T5 or T7 (from T3):** a cashier sees "Edit" on the Products page; the backend refuses it.
2. `run-sprint-16.mjs` has an uncommitted change, and `.claude/launch.json` and `Testing/` are untracked. They are the owner's and were left alone.

## Checks after the last source edit
- **Tests, every workspace:** **5,421** tests and checks, all passing (T3 had 5,410; the 11 new ones are regression tests). They are 5,197 node tests, 162 mobile tests and 62 check files. Seller-backend has 2,474 and seller-portal 473.
- **Type-check:** all 27 projects clean. Lint passes in the two changed apps.
- **Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports and size all pass.
- **Builds, one at a time:** seller-backend and seller-portal, the only apps changed, both pass.

## Decisions for the owner
Carried forward from T1 to T3 (details in those reports):
1. Outbox setting in the launcher. Recommendation: add `EMAIL_TRANSPORT: "outbox"`.
2. Test viewport on Laptop-A. Recommendation: accept 1280 px and the 375 px iframe.
3. Seed picture host for next/image. Recommendation: allow it in the launcher.
4. Theme previews on /themes. Recommendation: upload one picture per theme.
5. Cookie notice. Recommendation: none while there is no tracking.
6. Common passwords. Recommendation: refuse a short list, in T9.
7. Legal texts must be written and published before launch.
8. Pausing a store by the seller. Recommendation: admin only for version 1.

New:

9. **Low stock is counted by two rules (4.16).** Home and the alerts use 5 or fewer. Inventory uses the seller's own "Warn me at" number, so the two counts differ.
   - Option A: use "Warn me at" everywhere, and 5 where it is empty.
   - Option B: keep both and name the rule on Home.
   - **Recommendation: A.** The seller chose that number.
10. **Products has no channel filter (4.5).** Orders has one.
    - Option A: leave it for version 1.
    - Option B: add Online, Counter and Both to the product filters.
    - **Recommendation: B** in a later sprint. It is a small new feature.
11. **Categories cannot be nested (4.14).**
    - Option A: keep the flat list for version 1.
    - Option B: add sub-categories.
    - **Recommendation: A.** Nesting changes menus, addresses and every theme.
12. **Sellers cannot hide a review (4.28).** Only the admin can.
    - Option A: keep it so; shoppers can trust the reviews.
    - Option B: let sellers hide reviews.
    - **Recommendation: A.**
