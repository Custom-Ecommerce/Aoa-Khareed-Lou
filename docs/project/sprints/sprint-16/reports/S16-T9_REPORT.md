# Sprint 16 T9: security sweep (checklist section 11)

Date 2026-12-24, computer Laptop-A, branch `sprint-16-testing`, production builds.

The first T9 session was cut off by the usage limit after four fixes. This session read its log, kept its results, rebuilt the apps and finished the rest.

## Counts (13 tests)

| result | count | tests |
|---|---|---|
| PASS | 8 | 11.1, 11.3, 11.4, 11.5, 11.6, 11.11, 11.12, 11.13 |
| FIXED | 5 | 11.2, 11.7, 11.8, 11.9, 11.10 |
| NA, OWNER, OWNER-DECISION, DEFERRED-S17, OPEN | 0 | |

A note for every test is in RESULTS.csv. The rows 10.8, 10.9 and 10.12 belong to T11 and were not filled in, but most of what they ask is covered here.

## Bugs: 7 found, 7 fixed (3 P0, 2 P1, 1 P2, 1 P3)

| id | severity | what | commit |
|---|---|---|---|
| 069 | **P0** | a page on another site, or on any store address, could act for a signed-in seller: sign out, end sessions, change the plan | dbd61f0 |
| 070 | **P0** | the seller backend took the session cookie on such writes too | dbd61f0 |
| 071 | P1 | portal, seller backend and storefront sent no security headers, so another site could show them in a hidden frame; the portal could be listed by search engines | e146ca9 |
| 072 | P1 | an SVG or PDF with a picture label was passed on to the image store | 8219768 |
| 073 | P2 | a null byte or half an emoji in a search box or form answered 500 or 502 | 21bc290 |
| 074 | **P0** | one sign-in request without an account could stop a backend for everybody | dd02550 |
| 075 | P3 | the admin backend had no content policy and no noindex header | f3c83b2 |

Each has a regression test (named in BUGS.md). The tests for 074 and 075 were seen failing before the fix in this session. One part of 073, the too long console login, has no unit test; the payload script covers it. No existing test was weakened or removed.

**074 is the one to know about.** The password library (bcryptjs 2.4.3) never ends when the password holds half an emoji. The request kept the server busy for 10 to 15 seconds and filled its memory; in a separate test the process stopped. No keyboard types this, but anyone can send it. The first session had taken these timeouts for an overloaded computer.

**069 and 070:** a store address and the portal count as the same site for a browser, so the cookie setting alone did not protect the seller.

## How it was tested

**New scripts, to run again before launch** (commit be86ae0, throwaway database only)
- `scripts/test/security-sweep.mjs`: about 20 seconds, last run 0 findings. 10 header checks, 459 calls without a login, 31 phone routes, 570 writes from another origin, 22 error addresses, 112 pages and 198 scripts searched for secrets.
- `scripts/test/security-payloads.mjs`: about 2 minutes, last run 0 findings. 4,093 calls: 14 text payloads and 6 objects through the text fields and searches. When a form's basic body is refused, a payload may not reach every check behind it; the script prints those answers.

**In Chrome**
- Stored payloads, as plain text and never run: 18 portal pages, 11 pages in each of the four themes, 9 console pages, the counter and 2 emails. A script also read 57 emails and the CSV files: no raw markup and no open formulas.
- Forms on a page of another port, sent while signed in: refused by the portal, the seller backend and the console. The portal's own buttons and sign-out still work.
- Portal, console and checkout do not open in a frame of another page.

**By script with real sessions:** rate limits, links, uploads, session mix-ups, and the T7 isolation script.

**Limits seen working**

| what | limit |
|---|---|
| login | 10 per account, 30 per address, in 15 minutes |
| sign-up | 10 per address in an hour |
| forgot password | 3 per email, 5 per address, in an hour |
| store contact form | 5 in 10 minutes |
| checkout | 20 in a minute |
| order tracking | 10 in a minute |

**Secure cookies:** the flag is set in every production build. The test address is http on localhost, so a real https address is still to be seen in Sprint 17.

**Test data (throwaway database only)**
- Store A1: the records this batch made (386) were deleted, and its name and texts put back from the example data. Its about text is a shorter version, and its WhatsApp text and email footer were emptied, because their values from before were not known.
- The T8 store has its name and theme back. It keeps five products, an article, a page, a category, two orders, a review and a ticket with payloads.
- About 13 accounts `t9-...@example.test`, a few contact messages and one order in A2 remain. Sign-in limits were cleared during the sweeps.
- No screenshots were saved.

## Not done, reason
- **The real image store:** a local stand-in answered for Cloudinary, so its refusals and the content type it sends were not seen. Check once in Sprint 17.
- **Values in the .env files** were not read, so they were not compared with the pages. Key shapes, names of server secrets and the local test values were.
- **The marketing home page** was not opened in Chrome after the new headers: the extension refused the address. Scripts read seven of its pages without a problem.
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **For launch (Sprint 17):** set `TRUSTED_PROXY_HOPS` and `CLIENT_ADDRESS_SIGNING_SECRET` in the apps. Without them the limits per address on login and sign-up are off, and all shoppers of a store share one checkout limit.
2. **The console login** does not pass on how long to wait after too many attempts. The message is clear.
3. **`/concepts/a`** (design trial) still opens on the public site. It is closed to search engines.
4. **A link with `?clear`** on the portal can sign a seller out. It is harmless and needed after a lost session.
5. **The sitemap** names the placeholder domain until you choose one.
6. `run-sprint-16.mjs`, the tracker files, `.claude/launch.json` and `Testing/` are the owner's and were left alone.
7. **Chrome names:** this laptop's Chrome is now shown as "Browser 2" and another one as "Browser 1". The device id in the runner note was used, and a page from this laptop proved it is the right one. Later batches should go by the id.

## Files changed
- **packages:** `auth/src/password.ts`, new `platform-kit/src/same-origin.ts`, `storefront-data/src/transport/remote.ts` and new `url-part.ts`.
- **Seller backend:** `next.config.mjs`, `lib/auth.ts`, `lib/cloudinary.ts`, `lib/customers.ts`, `lib/where.ts`, `lib/storefront/product-query.ts`, `api/storeArticles/route.ts`.
- **Seller portal:** `next.config.mjs`, `app/layout.tsx`, `lib/proxy.ts`, the login, sign-up and sign-out routes.
- **Admin:** backend `next.config.mjs`, `lib/admin-site-content.ts`, `lib/admin-stores.ts`; console `api/session/route.ts`.
- **Storefront:** `next.config.mjs`.
- **Tests:** 5 new test files, 1 new check file and 2 extended.

## Checks after the last source edit
- **Tests:** **5,504**, all passing in one run (T8 had 5,488; 16 are new). They are 5,273 node tests, 162 mobile tests and 69 check files.
- **Type-check:** all 27 projects clean. Lint passes in both seller apps, the storefront and platform-kit.
- **Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports and size all pass.
- **Builds, one at a time:** all five apps pass. Each was built after the last change to its own code; they were not all built again at the end.

## Decisions for the owner
Carried forward from T1 to T8 (details in those reports):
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

New:

30. **A content policy for scripts (11.9).** Today's policy stops framing, foreign forms and plug-ins, but does not say which scripts may run. No way to plant a script was found, so this would be a second lock.
    - Option A: launch without it.
    - Option B: add it, with a full test of every page.
    - **Recommendation: A for launch, B soon after.**
31. **Number of uploads (11.10).** A seller can upload any number of pictures; 100 in 3 seconds were accepted. The image store may charge for that.
    - Option A: no limit.
    - Option B: a limit per store and hour.
    - **Recommendation: B** before many sellers join.
