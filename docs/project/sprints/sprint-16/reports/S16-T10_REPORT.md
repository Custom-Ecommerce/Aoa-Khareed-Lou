# Sprint 16 T10: performance and load (checklist section 9)

Date 2026-12-24, computer Laptop-A, branch `sprint-16-testing`, production builds, throwaway database.

**These numbers are an indication only.** They come from a laptop with 8 GB of memory that also ran the servers and the browser. The real load test is on the hosting in Sprint 17. The mains power failed several times; on battery this laptop runs at about half speed. The Lighthouse scores below are from full-power runs.

## Counts (20 tests)

| result | count | tests |
|---|---|---|
| PASS | 13 | 9.1, 9.3, 9.4, 9.5, 9.6, 9.8, 9.9, 9.11, 9.13, 9.14, 9.16, 9.18, 9.20 |
| FIXED | 5 | 9.10, 9.12, 9.15, 9.17, 9.19 |
| DEFERRED-S17 | 1 | 9.2 |
| OWNER | 1 | 9.7 (a real cheap Android phone on mobile data) |
| NA, OWNER-DECISION, OPEN | 0 | |

**9.2 did not reach its target.** Shop pages got clearly faster, but 7 of 16 score under 85 here, and the simulated time to the main content is above 2.5 s on 7 of 8 home and product pages.

## Bugs: 7 found, 7 fixed (2 P1, 4 P2, 1 P3)

| id | severity | what | commit |
|---|---|---|---|
| 076 | P2 | checkout, SKU, domain, console lists and trash clean-up read every record | 2c164d6 |
| 077 | P2 | portal lists read up to 4,400 records to show 20 | 2c164d6 |
| 078 | P2 | an order sent twice that took the last pieces was saved, but the shopper read "out of stock" | ac84234 |
| 079 | P1 | shops loaded the seller's full-size pictures in 33 places | 3dda24d |
| 080 | P1 | every shop page loaded the scripts of all four themes | dddd432 |
| 081 | P2 | title, description and canonical link of product pages were often sent in the body, also to Google | dad0aa0 |
| 082 | P3 | Stiletto's hero picture was not loaded first | 6b53688 |

Each has a regression test (named in BUGS.md). Other commits: 9627a11 (big data seed), 59ec5e7 (two tests), and the one with this report.

**On deploy:** run `ensure-indexes` with `--apply`. It adds six indexes; without them 076 and 077 are only partly fixed.

## Speed

**Lighthouse, mobile, median of 3** (LCP = when the main content is there, simulated on a slow line)

| page | performance | LCP |
|---|---|---|
| Marketing home, pricing, themes | 93, 99, 99 | 0.9 to 1.1 s |
| Portal login, console login | 99, 96 | 0.9 s |
| Milli: home, product, cart, checkout | 72, 74, 87, 80 | 4.2, 3.9, 1.9, 1.9 s |
| Rang | 89, 85, 85, 83 | 3.0, 3.5, 2.0, 1.9 s |
| Noor | 84, 85, 89, 80 | 3.8, 4.0, 1.6, 2.0 s |
| Stiletto | 78, 86, 88, 88 | 3.7, 1.8, 0.9, 0.9 s |

- **Milli home before the fixes:** 56, 7.4 s, 2,340 KB (one run). It is 800 KB now.
- **Single runs differ by up to 21 points** on this PC.
- **Layout shift** is under 0.01 on these pages. Accessibility is 98 to 100 and best practices 100.
- **SEO** is 100, except Stiletto home (92, a link that only says "Read more") and the two login pages, which are hidden from search on purpose.
- **Stiletto home** was measured before fix 082. The repeat afterwards ran into the power cut and does not count.
- **Pictures** came from a local stand-in for the image store, for Milli, Rang and Noor.

**With a really slowed line and processor (Fast 4G, 4 times slower):** main content after 0.8 to 2.1 s on all home and product pages, the marketing home and the portal. On Slow 4G it took 3.3 to 5.7 s on four shop pages.

**Taps (INP, target 200 ms):** up to 120 ms at normal processor speed, except Milli's menu at 216 ms. With a 4 times slower processor, opening a menu or search took 240 to 576 ms, and add to cart in Stiletto 504 ms. The power had gone at some point in this test, so measure it again on a real phone.

**Slow 3G:** header at about 4 s, words and buttons at about 7 s, pictures later. No blank page.

**The two open questions**
- **CO-217 (speed on a quiet PC):** marketing home 93, portal login 99. The scores move with the power and load of this PC.
- **CO-220 (Milli with font pairings):** a pairing is not slower. Lora and Karla 68, Milli's own fonts 65 (5 runs each, taken in turns).

## Data, load and requests

- **Big data:** 1,000 products and 5,000 orders. Portal lists took 45 to 109 ms, analytics 65 to 113 ms, exports under 200 ms. Before the fix they took 1.4 to 3 times as long, but part of that is the battery.
- **50 shoppers at a normal pace** (17 pages a second, 30 s): no errors, 97.5 % of pages within 0.6 s (product) and 0.9 s (home).
- **50 readers without any pause:** no errors, 31 to 51 shop pages a second. A page then takes 0.9 to 1.3 s, the slowest 4.2 s. The marketing home manages 208 a second.
- **20 checkouts at once on stock 5:** 5 orders, 15 refused, stock 0.
- **Import:** one file takes 500 rows. 1,000 are refused with a clear message; two files of 500 took 7 and 8 s.
- **Memory:** flat over 15 minutes. After the load test the shop went from 733 back to 217 MB.
- **Seller backend switched off:** the shop shows its "temporarily unavailable" page.
- **Bundle sizes:** home 117 kB, themes page 113 kB. Shop pages went from 450 kB to 145 kB plus their own theme (251 to 321 KB of scripts in total, before about 467 KB).

## Not explained
**8 of 5,464 pages failed** in the 15-minute run, in short bursts while other test scripts started. That script did not write down the reason. Repeats with a log, about 9,000 pages including the same scripts, had no failure, and neither did the load test. It may have been the test program, but I cannot prove it. Watch for it in Sprint 17.

## Not done, reason
- **The real image store** was not used, so its own resizing was not seen. Check once in Sprint 17.
- **Cart totals under load** were not measured, only pages and orders.
- **The signed-in pages** were measured with a script in Edge. Only the orders page was also checked in Chrome.
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **The console** loads the whole shared rule package (75 KB). On a slow phone its overview takes 5 s, on a computer about 1 s.
2. **A shop with 1,000 products** sends a products page of 570 KB (47 KB compressed), because it carries 240 products. See decision 23.
3. **In a race for the last pieces**, a repeated request can hold stock for a moment, so one or two pieces may stay unsold. Never oversold.
4. **Stiletto's checkout** skips a heading level in the order summary.
5. **`00_CONTEXT.txt`** was changed during this session, not by me. It is left uncommitted, like the tracker files, `run-sprint-16.mjs`, `.claude/launch.json` and `Testing/`.
6. **One Chrome tab** (portal inbox) is open that I did not open, so I left it.

## Changed existing tests
- **Exact database filters:** `domain-routing` (2 places) and `storefront-routes` (1) now also expect the new text condition.
- **Product indexes:** the test said every index starts with the store. It now allows exactly two others, by name, for the console list and the trash clean-up. Any other still fails.
- **In-memory test databases** in 8 test files learned the text condition; their checks are the same.

## Files changed
- **Database:** `db-schemas` models order, product, commission-entry.
- **Seller backend:** new `lib/is-text.ts`; order-service, store-key, pos-sales, referrals, team, trash, admin-kpi, product-variants, product-duplicate, domain connect route.
- **Storefront:** new `components/theme-view.tsx`; `lib/themes.ts`, `containers/shell.tsx`, `next.config.mjs`.
- **Themes and storefront-data:** new `domain/picture.ts`; the picture places in all four themes.
- **Tests:** new `performance-t10.test.ts` and `pictures.check.ts`, and `scripts/test/seed-big-data.mjs`.

After 080 a script opened 16 pages in each theme and ordered up to the checkout: no script errors.

**Test data left (throwaway database only):** one seller with two big shops (1,000 extra draft products from the import) and about 30 test orders.

## Checks after the last source edit
- **Tests:** **5,508**, all passing (T9 had 5,504): 5,276 node tests, 162 mobile tests and 70 check files. The full run had 2 failures, the index and filter tests above. After correcting them, both packages were run again in full; the others were not touched.
- **Type-check:** all 27 projects clean. Lint and all ten guards pass.
- **Builds:** all five apps pass.
- **Times:** tests 519 s (Sprint 13: 526 s), builds 331 s (321 s).

## Decisions for the owner
Carried forward from T1 to T9 (details in those reports):
1. Outbox setting in the launcher. Recommendation: add `EMAIL_TRANSPORT: "outbox"`.
2. Test viewport on Laptop-A. Recommendation: accept 1280 px and the 375 px iframe.
3. Seed picture host for next/image. Recommendation: allow it in the launcher.
4. Theme previews on /themes. Recommendation: upload one picture per theme.
5. Cookie notice. Recommendation: none while there is no tracking.
6. Common passwords. Recommendation: refuse a short list. T9 did not build it, because it is your decision.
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
20. **UTC days (wider than in T5).** Besides the billing page, these also use UTC days: subscription emails, the date filter of the console's Orders page, referrals (dates, filter and monthly limit), the audit export and the daily limit of phone messages. An order placed at 2 am in Pakistan is therefore found under the day before in the console, while the console's overview counts it on the right day. Existing tests fix most of these rules, so they were not changed. Recommendation: change them, and the tests, to Pakistan days before launch.
21. Filters and sort in Stiletto. Recommendation: build later.
22. Asking for a return online. Recommendation: build it before launch; leave cancelling.
23. Stores with more than 240 products. Recommendation: build it before the first store that large.
24. Contact inbox: nobody can mark a message as handled. Recommendation: build it before launch.
25. Password and name change on the admin account page. Recommendation: leave it for version 1.
26. Which commission percent counts. Recommendation: fix the percent when the order is placed.
27. Old emails that failed or were skipped are never cleaned up. Recommendation: remove them after 90 days too.
28. **Hero fields that show nowhere.** Recommendation: remove them from the console.
29. **Cash in the sales CSV.** Recommendation: write the cash after change.

30. **A content policy for scripts (11.9).** Today's policy stops framing, foreign forms and plug-ins, but does not say which scripts may run. No way to plant a script was found, so this would be a second lock.
    - Option A: launch without it.
    - Option B: add it, with a full test of every page.
    - **Recommendation: A for launch, B soon after.**
31. **Number of uploads (11.10).** A seller can upload any number of pictures; 100 in 3 seconds were accepted. The image store may charge for that.
    - Option A: no limit.
    - Option B: a limit per store and hour.
    - **Recommendation: B** before many sellers join.

New:

32. **Rows in one import file (9.11).** The limit is 500; the checklist expected 1,000.
    - Option A: keep 500. Larger lists are split into files.
    - Option B: raise it to 1,000. One import then takes about 15 seconds here.
    - **Recommendation: A.**
