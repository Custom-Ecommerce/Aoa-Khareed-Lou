# Sprint 16 T8: full journeys and business rules (checklist section 7)

Date 2026-12-24, computer Laptop-A (Chrome "Browser 1"), branch `sprint-16-testing`, production builds.

## Counts (19 tests)

| result | count | tests |
|---|---|---|
| PASS | 13 | 7.2 to 7.9, 7.12 to 7.15, 7.17 |
| FIXED | 4 | 7.1, 7.10, 7.16, 7.19 |
| DEFERRED-S17 | 1 | 7.11 |
| OWNER-DECISION | 1 | 7.18 |
| NA, OWNER, OPEN | 0 | |

A note for every test is in RESULTS.csv.

## Bugs: 4 found, 4 fixed (3 P2, 1 P3)

| id | severity | what | commit |
|---|---|---|---|
| 065 | P3 | after Go live, the Online store page said "Not live yet" until a reload | 32859a3 |
| 066 | P2 | order emails did not list the discount and the delivery charge, so the lines did not add up to the total | 2e88e06 |
| 067 | P2 | the counter kept showing the old stock after a sale, a refusal or a void | 228eea8 |
| 068 | P2 | two emails to sellers and staff gave the old product name in their Urdu half | 320f29d |

- All four were seen working again on rebuilt apps: 065 and 067 in Chrome, 066 and 068 in new emails.
- Each has a regression test, named in BUGS.md. The tests of 065 and 067 read the source text, because the portal has no component test runner.
- **068 changed an existing test file on purpose:** the stored email texts (`templates.golden.json`) were written again with their own script. Only the name differs.
- **The brand guard reads Latin letters only,** so it missed 068. The new test covers the Urdu spellings in every email template.

## The journeys

Store **T8 Nadia Crafts** (`6b2cd733ed12b0b7afe97264`), owner `t8-journey@example.test`.

| journey | ids and numbers |
|---|---|
| J1 first sale | ORD-FYGY9PMX: 3,949 - 395 + 200 + 622 = **4,376**. Earnings 3,554 - 178 = 3,376 |
| J2 cancel and return | ORD-XXSD88JF cancelled. ORD-5YQ5G9PF with return RET-6CRURRHD: Rs. 99,999 refused, Rs. 1,000 recorded |
| J3 plan and limits | Growth paid (T8-TEST-REF-1, Rs. 2,500), one month to 24 Jan 2027; then grace, expired and active again |
| J4 counter day | POS-TILL1-000001 (3,933 cash) and 000002 (3,760 cash and JazzCash), refund 880; 6,053 expected and counted |
| J5 own domain | shop.t8nadia.pk, ORD-54ZEAUF8 (1,726), by script with the status set by hand |
| J6 team | manager, staff, support and cashier joined and saw only their own pages |
| J7 support | ticket `6b2cdb75ed12b0b7afe98931` answered; Ajrak Shawl taken down and restored |
| J8 look | hero words, platform accent and font, then the store's own theme and font |

**After expiry nothing is lost.** New products, keys and invites are refused and the API key stops. The 13 products, the team, the orders and the open store stay. When the plan was active again, the key worked and products could be added.

## The business rules

1. **Money.** Whole rupees everywhere. Items + delivery + tax - discount gives the total in cart, checkout, order, receipt and CSV, and since 066 in the order emails.
2. **Commission.** COD follows the platform setting (5 % gave 178 and 167). Counter sales have no commission entry. Growth is a fixed Rs. 2,500.
3. **Pakistan time.** New test file `pakistan-days-t8.test.ts` (5 tests, 11 fixed moments: 19:00 to 24:00 UTC, a month end, a year end, a leap day). Earnings, analytics, console overview, order list, sales file and visit counters all give the same day. In Chrome, an order at 18:59:55 UTC was on 23 December and one at 19:00:05 UTC on 24 December. Some screens still use UTC days: decision 20.
4. **Emails.** 21 kinds read: right store name, amounts in Rs., no empty fields. The unsubscribe link worked in Chrome: 4 recipients became 3.

## Files changed
- **Seller backend:** `src/lib/notifications.ts`, `test/order-notifications.test.ts`, new `test/pakistan-days-t8.test.ts`.
- **Seller portal:** `OnboardingChecklist.tsx`, `online-store/StoreOverview.tsx`, `pos/PosCounter.tsx`, new `test/portal-t8.test.ts`.
- **Notifications package:** `src/templates/team-support.ts`, the stored email texts, new `test/urdu-platform-name.test.ts`.

Commits: 2e88e06, 32859a3, 228eea8, 320f29d, 94f3035 (Pakistan-day tests), and the one with this report.

## How it was tested
- **In Chrome:** sign-up to live, checkout, the order screens, plan payment, counter, invite of the cashier, take-down, ticket reply, site content, look, dates, receipts and unsubscribe.
- **By script, with real sessions:** the orders of J2, the return request, the counter refund, three of the four invites, the domain and most refusals.
- **By hand in the throwaway database:** subscription dates, the domain status, stock of three products (set to 10), two order dates (put back), and the store set to "pending" once for the retest of 065.
- **Plan expiry, email sending and sync** are cron jobs in production. They were started by hand here.
- **Put back:** COD commission to 0 %, platform accent and font, hero words. **Left in the test database:** the T8 accounts, two stores and their orders. No screenshots were saved.

## One slip to know about
As in T7, a command printed the three shared test passwords from `ACCOUNTS.json` into the session output. They belong to the throwaway database only, and the log is git-ignored, but it is a file on this laptop. Do not use these passwords anywhere else, and do not share `reports/logs/T8_*.log`.

## Not done, reason
- **7.11 on a real domain:** needs DNS (Sprint 17). Chrome was not used on the domain.
- **The console's own notice of a new store:** the connection between the two backends for this is not set up in the test launcher, so the Go live notice to the console was skipped.
- **375 px was an iframe** in the desktop window, as in earlier batches.
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **Payment instructions are empty** in the platform settings, so a seller who wants to pay reads "Ask our team how to pay". The owner must fill them in before launch.
2. **"Orders today" on Home** counts cancelled orders; Analytics does not (6 and 5 on the same day).
3. **The store limit message** on the new store page has no link to the plans.
4. **After expiry with all 3 API keys in use,** the refusal says "Contact support", because Growth would not allow a fourth key either.
5. **Plan features in the database** still name the old brand in one line ("... subdomain"), shown on the billing page. The DNS record name does too (known).
6. `run-sprint-16.mjs`, `.claude/launch.json` and `Testing/` are the owner's and were left alone.

## Checks after the last source edit
- **Tests:** **5,488**, all passing (T7 had 5,477; 11 are new). They are 5,258 node tests, 162 mobile tests and 68 check files.
- **Type-check:** all 27 projects clean. Lint passes in both seller apps.
- **Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports and size all pass.
- **Builds, one at a time:** seller-backend, seller-portal, admin-backend and storefront (every app that uses the changed code) all pass.

## Decisions for the owner
Carried forward from T1 to T7 (details in those reports):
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
20. **UTC days (wider than in T5).** Besides the billing page, these also use UTC days: subscription emails, the date filter of the console's Orders page, referrals (dates, filter and monthly limit), the audit export and the daily limit of phone messages. An order placed at 2 am in Pakistan is therefore found under the day before in the console, while the console's overview counts it on the right day. Existing tests fix most of these rules, so they were not changed. Recommendation: change them, and the tests, to Pakistan days before launch.
21. Filters and sort in Stiletto. Recommendation: build later.
22. Asking for a return online. Recommendation: build it before launch; leave cancelling.
23. Stores with more than 240 products. Recommendation: build it before the first store that large.
24. Contact inbox: nobody can mark a message as handled. Recommendation: build it before launch.
25. Password and name change on the admin account page. Recommendation: leave it for version 1.
26. Which commission percent counts. Recommendation: fix the percent when the order is placed.
27. Old emails that failed or were skipped are never cleaned up. Recommendation: remove them after 90 days too.

New:

28. **Hero fields that show nowhere (7.14).** In Site content, "Home hero" has a badge, three points and a dashboard list. None of the three website themes shows them, yet the console says "The site shows it now".
    - Option A: remove these fields from the console.
    - Option B: show them in the themes.
    - **Recommendation: A.** The new home pages were designed without them.
29. **Cash in the sales CSV (7.16).** For a counter sale the "Payments" column holds the cash handed over ("Cash 5000" for a sale of Rs. 3,933), not the cash kept. The totals are right, but someone who adds up that column gets too much. An existing test fixes this.
    - Option A: leave it.
    - Option B: write the cash after change.
    - **Recommendation: B.** Bookkeepers will add up this column.
