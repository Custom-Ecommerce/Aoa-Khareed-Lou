# Sprint 16 T7: admin console, roles and isolation (checklist sections 6 and 8)

Date 2026-12-24, computer Laptop-A (Chrome "Browser 1"), branch `sprint-16-testing`, production builds.

Three sessions worked on T7. The first was cut off by the usage limit. The second did the tests, the fixes and the final checks, then lost its connection before the report. The third checked that work against its log, closed two gaps in Chrome (054 and the proof links), ran lint and wrote this report. No source changed after the final checks.

## Counts (37 tests)

| result | count | tests |
|---|---|---|
| PASS | 22 | 6.2, 6.4, 6.6 to 6.14, 6.17 to 6.21, 8.1, 8.3, 8.11, 8.12, 8.14, 8.15 |
| FIXED | 13 | 6.1, 6.3, 6.5, 6.15, 8.2, 8.4 to 8.10, 8.13 |
| OWNER-DECISION | 2 | 6.16, 6.22 |
| NA, OWNER, DEFERRED-S17, OPEN | 0 | |

A note for every test is in RESULTS.csv.

## Bugs: 12 found, 12 fixed (1 P0, 5 P2, 6 P3)

| id | severity | what | commit |
|---|---|---|---|
| 053 | **P0** | an admin account, even customer support, could sign in on the seller side, read the products, discounts and store record of any store, and create a store | 85d5c0d |
| 054 | P3 | overview: the visits note said UTC days, the numbers are Pakistan days | 163bd02 |
| 055 | P3 | support: a closed ticket read "waiting for a reply" | d5da219 |
| 056 | P3 | stores: commission read "0% inherit" while the platform percent applies | a5ab5b9, a5f19d5 |
| 057 | P3 | store detail: the governance history filled up with the seller's own actions | a5f19d5 |
| 058 | P2 | portal: support and cashier saw order, refund, product and stock buttons that the server refuses | 0aa35a0, 59792ab |
| 059 | P3 | portal: a customer export (support) and links to owner-only settings (manager) that the server refuses | c3748a3 |
| 060 | P2 | console: buttons and links that the server refuses for the level | 26b529a |
| 061 | P2 | support: after another admin answered first, the ticket was not loaded again and every new try failed | c1e5217 |
| 062 | P2 | a suspended store stayed open to shoppers for up to 60 s, and the "store is live" email was not sent, when both backends share one database (as in production) | cf0f931 |
| 063 | P3 | support: the seller's name became "Seller" after a reply | 9c975c0 |
| 064 | P2 | a support admin saw "You cannot open this page" right after signing in | 0af9937 |

Each has a regression test that failed first (named in BUGS.md). No existing test was weakened or removed.

**The one that matters most is 053.** It was an admin-to-seller hole, not a seller-to-seller leak: no seller could reach another seller's data. An admin account now gets the same answer as a wrong password. A session opened that way before the fix ends after at most 8 hours.

**058 to 060 were display faults.** The server already refused those actions.

## Part A: role matrix (commit 33d0ddd)
Two permanent tests run with the normal `pnpm test`, without servers or a database, and call the real route handlers:
- `apps/seller/backend/test/role-matrix.test.ts` (7 tests): every entry of the route table by 5 roles, by a stranger and without a login. Machine routes, the public API and the phone routes are checked too.
- `apps/admin/backend/test/role-matrix.test.ts` (6 tests): every admin route by 4 levels, without a login and with a seller session.

A new route without a decision about who may call it makes the admin test fail. In both backends the matrix found no wrong role that was let in; 053 was found by the live login probe.

Isolation, on running servers:
- **Seller to seller:** 187 calls with seller A's session and seller B's ids. No data came back and store B was unchanged. Ticket and counter-sale calls were repeated with valid bodies: refused.
- **Shopper:** another phone, another store or a made-up link gives 404.
- **API key:** the key of store 1 reads store 1 only. Phone routes answer 404.

## Parts B and C: numbers
- **Overview** equals the database, by Pakistan day and by channel.
- **Store suspended:** shoppers see the unavailable page 0.3 s after the sync run (52.9 s before the fix); open again after 0.14 s (59.8 s before).
- **Product hidden:** 0.9 s. **Site content published:** 0.1 s. **Platform banner:** 0.2 s.
- **Commission:** at 5 %, Rs. 6,499 gives Rs. 325; older entries kept theirs; 21 counter sales have none.
- **Payment confirmed three times at once:** one accepted, two refused.
- **Two last owners demoting each other at once:** both refused.
- **Typed addresses:** 4 seller roles by 30 pages and 4 admin levels by 20 pages. Every closed page says so.
- **Layout:** 23 console pages at 375 px (light) and 1280 px (dark): no sideways scroll, no contrast failure, no console errors.

## Files changed
- **Seller backend:** `api/users/login/route.ts`, `api/internal/sync/receive/route.ts`, tests.
- **Admin backend:** `api/admin/stores/[id]/route.ts`, tests.
- **Seller portal:** orders, products, inventory, customers, returns, blocklist and online store screens, `lib/role-access.ts`, `lib/home-view.ts`. New: `test/role-buttons.test.ts`.
- **Admin console:** sellers, stores, subscriptions, payments, commission, settings, site content and support screens, the navigation, `lib/proxy.ts`, `lib/stores.ts`, `lib/support.ts`, `lib/subscription-payments.ts`, `lib/traffic.ts`. New: `components/shared/level-link.tsx`, `test/level-buttons.test.ts`.

## How it was tested
- **In Chrome:** the sign-in pages, the page and role sweeps, own look against the platform look, the ticket conflict, and the retest of the fixes on rebuilt apps.
- **By script, with real sessions:** most writes, limits, refusals, races, commission, retention, expiry, sync retry and the audit log. 053 and 062 were retested this way.
- **Sync, expiry and retention are cron jobs in production.** They were started by hand here. The speed in 6.5 therefore depends on the sync job running every minute.
- **Emails** went to `verify/outbox` only. **No screenshots were saved**, not even before and after.
- **Test data changed (throwaway database only):** orders in store B1; seller B's subscription ended by the void test; two referred sellers `t7-ref-*`; tickets; old outbox rows; platform banner text; site content "faq" (same text, version 3). Settings, commission and look were put back. The two invited `t7-` admins are disabled.

## One slip to know about
A command printed the three shared test passwords from `ACCOUNTS.json` into the session output. They belong to the throwaway database only, and the log is git-ignored, but it is a file on this laptop. Do not use these passwords anywhere else, and do not share `reports/logs/T7_*.log`. One short-lived local preview token was printed too.

## Not done, reason
- **375 px was an iframe** in the desktop window, as in earlier batches.
- **The proof links** were seen as links on the payments page but not followed: they lead to a made-up address.
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **The audit page** says "Every change made from the console", but it also lists what sellers do.
2. **The user menu** calls every admin "Operator", whatever the level.
3. **The console login** drops the part of an address after "?" when it sends you back to a page.
4. **The console login** still shows the old brand's address as example text.
5. **Small text links** on desktop console pages are 20 px high. For T12.
6. `run-sprint-16.mjs`, `.claude/launch.json` and `Testing/` are the owner's and were left alone.

## Checks after the last source edit
- **Tests:** **5,477**, all passing in one run (T6 had 5,443; the 34 new ones are the matrix and regression tests). They are 5,247 node tests, 162 mobile tests and 68 check files.
- **Type-check:** all 27 projects clean. Lint passes in both seller apps; the admin apps have no lint script.
- **Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports and size all pass.
- **Builds, one at a time:** seller-backend, admin-backend, seller-portal and admin-frontend, the only apps changed, all pass.

## Decisions for the owner
Carried forward from T1 to T6 (details in those reports):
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
21. Filters and sort in Stiletto. Recommendation: build later.
22. Asking for a return online. Recommendation: build it before launch; leave cancelling.
23. Stores with more than 240 products. Recommendation: build it before the first store that large.

New. In 24, 25 and 27, option A is to leave it for version 1 and option B is to build it:

24. **Contact inbox (6.16).** The page is read only: nobody can mark a message as handled. The clean-up removes only closed messages, so these also stay for ever. **Recommendation: B before launch.**
25. **Admin account page (6.22).** It has no password or name change. A password can be changed through "Forgot your password". **Recommendation: A.**
26. **Which commission percent counts (6.10).** Today it is the percent on the day the cash is collected, not the day of the order.
    - Option A: keep it, and say so in the terms.
    - Option B: fix the percent when the order is placed.
    - **Recommendation: B.** A seller should know the cost of an order when it comes in. It touches money, so it needs its own tests.
27. **Old emails that failed or were skipped** are never cleaned up; only sent ones are, after 90 days. They hold names and addresses. **Recommendation: B,** with the same 90 days.
