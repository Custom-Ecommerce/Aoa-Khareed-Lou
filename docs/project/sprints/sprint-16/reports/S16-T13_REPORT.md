# Sprint 16 T13: final check, Sprint 15 audit and report (checklist sections 0, 1 and 14)

Date 2026-12-26, computer Laptop-A (Chrome "Browser 1"), branch `sprint-16-testing`, production builds, throwaway database. The whole sprint is summed up in `S16-FINAL_REPORT.md`.

## Counts (37 tests)

| result | count | tests |
|---|---|---|
| PASS | 20 | 0.1 to 0.7, 0.11 to 0.15, 1.1 to 1.8 |
| OWNER | 3 | 0.8 (Firefox), 0.9 (Android on mobile data), 0.10 (Safari or iPhone) |
| DEFERRED-S17 | 14 | 14.1 to 14.14 (deploy day) |
| FIXED, NA, OWNER-DECISION, OPEN | 0 | |

What could be proven now for section 14 is in the notes of 14.1, 14.3 and 14.4 in RESULTS.csv.

## Bugs: 2 found, 2 fixed (1 P2, 1 P3)

| id | severity | what | commit |
|---|---|---|---|
| 117 | P3 | the route map counted one page too few, and the test-only email setting was in no document | 90917382 |
| 118 | P2 | Store settings showed sellers a store address on the old brand's domain; the console login used it as example text | b63cad2c |

- **118** has four new tests that failed first. The Store settings part was seen working in Chrome on the rebuilt portal; the login text was read from the rebuilt page. The brand guard skips web addresses on purpose, which is why it missed this.
- **117** changed only documents, so it has no test. I compared them with the code by script.

## The gate on the last code commit (90917382)

| check | result |
|---|---|
| install with a frozen lockfile | passes, lockfile unchanged |
| type-check | all 27 workspaces clean |
| tests of every workspace | **5,547**, 0 failed (5,312 node tests, 162 mobile tests, 73 check files). T12 had 5,543; the start was 5,314 |
| lint | 0 warnings, 0 errors |
| guards | all ten pass |
| builds, one at a time | all five pass, 327 s in total |
| bundle sizes (first load) | marketing home 117 kB, themes page 113 kB, shop pages 145 kB plus the shop's own theme; shared by all pages: storefront 104 kB, portal 103 kB, console 103 kB, seller backend 102 kB, admin backend 103 kB |

A first gate run was stopped during the tests when bug 118 was found, because the code had to change. The run above is the complete one.

## Sprint 15 audit
- **Pages:** 114 of 114 answer without a server error (477 requests; the servers logged no error). This is the first answer of each page; what is on the pages was tested in T3 to T12. The order page was opened with a made-up order number.
- **Name, claims, settings files, secrets, route map and permissions:** see the final report.
- **Emails in `verify/outbox`:** 1,042 checked. 8 still hold the old name: 4 in Urdu, from before fix 068, and 4 that had been waiting in the test database since before the rename. The newest of the 8 is from 24 December. Emails made now do not have it.
- **GitHub Actions:** the latest run on `main` (35a2ee7) is green. This branch has not been pushed, so it has no run yet.

## Not done, reason
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **The old brand's name in custom domain records** and in the storefront's fallback address: decision 33.
2. **Three TODO notes in the code** are out of date: the rule they ask for is built.
3. **Plan features in the test database** still say the old name and "Local payment gateways". Known as CO-212; check the live database.
4. **About 25 seller backend tests wait 10 s each** for a database that is not there in tests. They pass, but make the run minutes longer. T12 had the same.
5. **Owner files** (tracker, `00_CONTEXT.txt`, `run-sprint-16.mjs`, `.claude/launch.json`, `Testing/`) are left uncommitted.

## Files changed
- **Portal:** `settings/SeoTab.tsx`, new `test/portal-t13.test.ts`.
- **Console:** `auth/login-form.tsx`, new `test/login-example-address.test.ts`.
- **Notifications:** `src/whatsapp.ts`, one new case in `broadcast-template.test.ts`. No existing check was changed.
- **Documents:** `ROUTE_MAP.md`, `CAPABILITY_MAP.md`, `SETUP.md`.

**Test data left (throwaway database only):** two orders named "T13 Test Shopper", in shops A2 and B1.

## Decisions for the owner
One new decision, number 33. 1 to 32 are carried forward.

Full options are in the batch report named in brackets.

**Before launch (money, trust or a missing part)**

| # | decision | recommendation |
|---|---|---|
| 7 | Legal texts must be written and published (T3) | do it before launch |
| 15 | Payment proof as a picture; sellers can only paste a link (T5) | build before launch |
| 18 | Refund screen at the counter, with protection against a repeated refund (T5, T11) | build before shops use the counter |
| 20 | UTC days on billing, subscription emails, console order dates, referrals, audit export (T5, T8) | change them, and their tests, to Pakistan days |
| 22 | Asking for a return online exists only in Stiletto (T6) | build for the other three themes; leave cancelling |
| 24 | Contact inbox: nobody can mark a message as handled (T7) | build before launch |
| 26 | Which commission percent counts: today the day the cash is collected (T7) | fix the percent when the order is placed |
| 6 | Common passwords such as "password" are accepted (T3) | refuse a short list |
| 4 | Theme pages show no picture until one is uploaded (T3) | upload one per theme |
| 33 | **New.** Names of the old brand inside custom domains (T13, below) | change before the first seller connects a domain |

**Soon after launch**

| # | decision | recommendation |
|---|---|---|
| 9 | Low stock is counted by two rules (T4) | use the seller's "Warn me at" everywhere |
| 10 | Products has no channel filter (T4) | add it later |
| 13 | No discount limit per customer (T5) | build later; keep archiving codes |
| 16 | No attachments on tickets (T5) | build later |
| 19 | Shifts of other people cannot be closed (T5) | build later |
| 21 | No filters and sort in Stiletto (T6) | build later |
| 23 | A shop shows at most 240 products (T6) | build before the first shop that large |
| 27 | Old failed or skipped emails are never cleaned up (T7) | remove after 90 days |
| 28 | Site content has hero fields that show nowhere (T8) | remove them from the console |
| 29 | The sales CSV gives the cash handed over, not the cash kept (T8) | write the cash after change |
| 30 | No content policy for scripts (T9) | launch without; add soon after |
| 31 | No limit on the number of uploads (T9) | add one before many sellers join |

**Leave as it is**

| # | decision | recommendation |
|---|---|---|
| 5 | No cookie notice (T3) | none while there is no tracking |
| 8 | Only an admin can pause a store (T3) | keep for version 1 |
| 11 | Categories cannot be nested (T4) | keep the flat list |
| 12 | Sellers cannot hide reviews (T4) | admin only |
| 14 | No CSV on the Earnings page (T5) | leave it; Analytics has one |
| 17 | No line discount or notes at the counter (T5) | leave it |
| 25 | No password or name change on the admin account page (T7) | leave it for version 1 |
| 32 | An import file takes 500 rows, not 1,000 (T10) | keep 500 |

**Test setup on your PC:** 1. add `EMAIL_TRANSPORT: "outbox"` to the launcher (T1). 2. Accept the 1280 px screen and the 375 px frame (T1). 3. Allow the seed picture host in the launcher (T2).

**33. Names of the old brand inside custom domains (new).** A seller who connects a domain must add a DNS record whose name starts with the old brand. The storefront also falls back to the old brand's address when `ROOT_DOMAIN` is not set.
- Option A: leave both. Sellers see the old name in their DNS settings.
- Option B: rename the record, and use your real domain as the fallback, once you have chosen it.
- **Recommendation: B, before the first seller connects a domain.** Changing it later breaks domains that are being checked.
