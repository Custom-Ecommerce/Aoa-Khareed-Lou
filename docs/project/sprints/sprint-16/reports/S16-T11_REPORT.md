# Sprint 16 T11: monkey and chaos testing (checklist section 10)

Date 2026-12-26 (started 2026-12-24), computer Laptop-A, branch `sprint-16-testing`, production builds, throwaway database.

## Counts (24 tests)

| result | count | tests |
|---|---|---|
| PASS | 12 | 10.2, 10.4, 10.5, 10.8, 10.9, 10.11, 10.12, 10.16, 10.18, 10.19, 10.21, 10.24 |
| FIXED | 11 | 10.1, 10.6, 10.7, 10.10, 10.13, 10.14, 10.15, 10.17, 10.20, 10.22, 10.23 |
| OWNER | 1 | 10.3 (random taps on a real Android phone) |
| NA, DEFERRED-S17, OWNER-DECISION, OPEN | 0 | |

**10.4 asks for a person who clicks for 5 minutes.** I did it with the monkey and a short burst of real mouse clicks. Please also try it yourself together with 10.3.

## Bugs: 12 found, 12 fixed (2 P1, 6 P2, 4 P3)

| id | severity | what | commit |
|---|---|---|---|
| 083 | P2 | of two return requests at the same moment none was saved | 5c1329b |
| 084 | P1 | a reload right after Place order could lead to a second, identical order | 14df572 |
| 085 | P3 | Stiletto's review page showed a browser alert when it did not know the product | a0e27a8 |
| 086 | P3 | a name of only invisible characters was saved | 756f048, 25ee2e9, 86543c0 |
| 087 | P3 | a stock of 99,999,999,999 was saved | 7ed5a79 |
| 088 | P2 | the same record open in two tabs: the second save undid the first | c1944e6 |
| 089 | P2 | a save after the session ended gave no way to sign in and keep the form | 29382a0 |
| 090 | P1 | a refund sent again after a lost answer was recorded twice | ab517e5 |
| 091 | P2 | a double press on Approve showed a false error and hid the WhatsApp message | e7a3008 |
| 092 | P2 | with cookies blocked, sign-in led back to sign-in without a word | 0458a58, 28f479e |
| 093 | P3 | the cart was wider than a narrow phone in Milli and Rang | 8c2293b |
| 094 | P2 | adds sent at the same moment passed the plan limit: 5 of 3 stores, 7 of 3 API keys, 14 of 10 products | 5aff08c |

Each has a regression test, named in BUGS.md.

**How 094 works now:** the limit check and the save run one at a time for each owner or store. They use a small new collection, `planlocks`, which needs no index or migration. An add that waits longer than 10 seconds is told to try again. Retested: 5 at once with one place free gave one success and four refusals, for stores, seats, API keys and products.

## The monkey

- **Tool:** `scripts/test/monkey.js`, instructions in `scripts/test/README.md`. The same seed makes the same choices. Nothing is loaded from the internet.
- **Volume:** 15,000 actions in 55 runs with different seeds, at least 3 per app: marketing site, all four themes, checkout, portal, counter and console. After that, 600 actions in ten portal pages at once.
- **Findings:** one alert box (085). It also led me to 094.
- **Afterwards:** order totals right in 5 stores, no duplicate order numbers, no negative stock. All 1,004 emails went to the local outbox, to `.test` addresses.
- **One slow page:** with ten pages open and 643 MB of memory free, Inventory loaded for over 10 s once. The same seed alone took under 0.5 s, so I count it as this laptop.

## Timing and state

- **Triple press:** one effect for every submit button tried, checked in the database.
- **Shop against counter for the last piece:** 12 rounds, one winner each time, stock 0.
- **Backend stopped:** portal, shop, checkout and console show a clear message. Typed text stays and everything works again after the start.
- **Zoom:** 200 % and 50 % in 19 portal pages and all four themes, no sideways scrolling after 093.
- **Keyboard only:** login, checkout and the New category form work, with a visible focus ring.

## How far these tests reach
- Zoom, turning the phone, the 375 px width and the ten tabs were done with frames in one Chrome tab, not on a phone.
- "Wi-Fi off" was done by cutting requests in the browser, not with airplane mode.
- The Windows clock was not changed. The day tests ran in three other time zones instead.
- The cookie message was seen in Chrome on the portal login. Sign-up and console are covered by a test only.

## Not done, reason
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **Refund at the counter:** the server call has no protection against a repeated refund yet. No button uses it, so nobody can meet it today. Add it with decision 18.
2. **Checkout after a reload** keeps the cart but not the name and address. That is how it was built.
3. **Owner files** (tracker, `00_CONTEXT.txt`, `run-sprint-16.mjs`, `.claude/launch.json`, `Testing/`) are left uncommitted.

## One slip
A command of mine printed the password of the T8 and T11 test sellers into the session output. It exists only in the throwaway database and is in no tracked file.

## Changed existing tests
`returns-public`, `returns-seller` and Stiletto's `header-and-words` got new cases. No existing check was removed or weakened. New files: `plan-lock`, `portal-t11`, `quantity-limits`, `visible-text`, `cookies`, `narrow-cart` and `order-attempt`.

## Files changed
- **Seller backend:** new `lib/plan-lock.ts`; api-key-service, team, workspace, product-duplicate, product-import, product-lifecycle, return-actions, return-service, contracts, and the products and stores routes.
- **Seller portal:** login, sign-up, returns, categories, discounts, customer page, `ProductForm`, `product-update`, `use-store-fetch`, `proxy`.
- **Console:** login form.
- **Packages:** contracts (new `visible-text.ts`), web-query (new `cookies.ts`), storefront-data (new `order-attempt.ts`).
- **Themes:** cart in Milli and Rang, review page in Stiletto.

The throwaway database was put back to its state from before the monkey.

## Checks after the last source edit
- **Tests:** **5,527**, all passing (T10 had 5,508): 5,293 node tests, 162 mobile tests and 72 check files. The full run had 2 failures: two tests look for an exact import line that fix 092 had changed. I corrected the source, not the tests, and ran both apps' tests again in full.
- **Earlier failure:** a run during the work showed that fix 086 imported a helper in a way the tests could not load. Corrected in 86543c0.
- **Type-check:** all 27 projects clean. Lint and all ten guards pass.
- **Builds:** all five apps pass (318 s in total).

## Decisions for the owner
No new decisions. Carried forward from T1 to T10 (details in those reports):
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

32. **Rows in one import file (9.11).** The limit is 500; the checklist expected 1,000.
    - Option A: keep 500. Larger lists are split into files.
    - Option B: raise it to 1,000. One import then takes about 15 seconds here.
    - **Recommendation: A.**
