# Sprint 16 final report: full testing of version 1

Date 2026-12-26, branch `sprint-16-testing`, last code commit `90917382`.

**All 284 tests have a result, and all 118 bugs found are fixed.** Version 1 works end to end on this PC. It is not ready to launch yet: the hosting, domain, email service, legal texts and real-phone checks are still to do, and 10 decisions below are marked "before launch".

## Results

| section | tests | PASS | FIXED | OWNER | OWNER-DECISION | DEFERRED-S17 | NA |
|---|---|---|---|---|---|---|---|
| 0 Setup before you start | 15 | 12 | 0 | 3 | 0 | 0 | 0 |
| 1 Automated gate | 8 | 8 | 0 | 0 | 0 | 0 | 0 |
| 2 Marketing site | 17 | 11 | 2 | 1 | 2 | 0 | 1 |
| 3 Seller account and onboarding | 16 | 5 | 11 | 0 | 0 | 0 | 0 |
| 4 Seller portal: every page | 55 | 33 | 16 | 0 | 6 | 0 | 0 |
| 5 Storefront for shoppers | 29 | 17 | 11 | 0 | 1 | 0 | 0 |
| 6 Admin console | 22 | 16 | 4 | 0 | 2 | 0 | 0 |
| 7 Full journeys | 19 | 13 | 4 | 0 | 1 | 1 | 0 |
| 8 Roles, permissions and data isolation | 15 | 6 | 9 | 0 | 0 | 0 | 0 |
| 9 Performance testing | 20 | 13 | 5 | 1 | 0 | 1 | 0 |
| 10 Monkey and chaos testing | 24 | 12 | 11 | 1 | 0 | 0 | 0 |
| 11 Security | 13 | 8 | 5 | 0 | 0 | 0 | 0 |
| 12 Accessibility, responsive and cross-browser | 9 | 0 | 7 | 2 | 0 | 0 | 0 |
| 13 Email, scheduled jobs and data | 8 | 6 | 2 | 0 | 0 | 0 | 0 |
| 14 Deploy day and launch | 14 | 0 | 0 | 0 | 0 | 14 | 0 |
| **Total** | **284** | **160** | **87** | **8** | **12** | **16** | **1** |

No test is TODO or OPEN. FIXED means a bug was found, repaired and tested again.

## Bugs: 118 found, 118 fixed

| area | P0 | P1 | P2 | P3 | total |
|---|---|---|---|---|---|
| Portal and sign-up | 0 | 1 | 18 | 23 | 42 |
| Shops, four themes and checkout | 0 | 5 | 11 | 18 | 34 |
| Counter | 0 | 0 | 8 | 2 | 10 |
| Admin console | 0 | 0 | 3 | 6 | 9 |
| Security and access | 4 | 3 | 1 | 1 | 9 |
| Server, data and limits | 0 | 0 | 4 | 3 | 7 |
| Emails | 0 | 0 | 3 | 1 | 4 |
| Marketing website | 0 | 0 | 2 | 0 | 2 |
| Documents | 0 | 0 | 0 | 1 | 1 |
| **Total** | **4** | **9** | **50** | **55** | **118** |

P0 is the worst (security, wrong money, lost data), P3 is cosmetic. **The four P0 bugs:**
- **053:** an admin account could sign in on the seller side and read any store.
- **069, 070:** a page on another site could act for a signed-in seller.
- **074:** one sign-in request could stop a backend for everybody.

Every bug is in `BUGS.md` with its regression test. Two are only partly covered or not covered: the too long console login in 073 is checked by the payload script, and 117 changed only documents.

## Final gate on the last commit

| check | result |
|---|---|
| install with a frozen lockfile | passes, lockfile unchanged |
| type-check | all 27 workspaces clean |
| tests of every workspace | **5,547**, 0 failed (5,312 node tests, 162 mobile tests, 73 check files). T12 had 5,543; the start was 5,314 |
| lint | 0 warnings, 0 errors |
| guards | all ten pass |
| builds, one at a time | all five pass, 327 s in total |
| bundle sizes (first load) | marketing home 117 kB, themes page 113 kB, shop pages 145 kB plus the shop's own theme; shared by all pages: storefront 104 kB, portal 103 kB, console 103 kB, seller backend 102 kB, admin backend 103 kB |

## Gates of the sprint

| gate | result |
|---|---|
| V-01 every test has a result | yes, 284 of 284 |
| V-02 install, types, tests, lint, guards, builds | yes, table above |
| V-03 every bug has a row and a test or a reason | yes, see above |
| V-04 roles and isolation | yes: 5 seller roles and 4 admin levels against every route; no seller saw another's data |
| V-05 security done, no real email sent | yes: 1,042 emails, all written to files, all to test addresses |
| V-06 performance numbers with the PC limits | yes, below; test 9.2 misses its target |
| V-07 Next.js patched | yes, 15.5.31 |
| V-08 owner list | yes, below |

## Speed
**An indication only.** These come from T10, on a laptop with 8 GB of memory that also ran the servers and the browser. The real test is on the hosting.

- **Lighthouse on mobile (target 85):** marketing pages 93 to 99, sign-in pages 96 and 99, shop pages 72 to 89. **7 of 16 shop pages are under 85**, and Milli is slowest.
- **Main content on a simulated slow line (target 2.5 s):** marketing about 1 s, shop home and product pages 1.8 to 4.2 s. Only 1 of these 8 is under the target.
- **50 shoppers at a normal pace:** no errors; 97.5 % of product pages within 0.6 s and home pages within 0.9 s.
- **20 checkouts at once on 5 pieces:** 5 orders, 15 refused, never oversold.
- **1,000 products and 5,000 orders:** portal lists in 45 to 109 ms.
- **Not explained:** 8 of 5,464 pages failed in one 15-minute run. About 9,000 more had no failure. Watch for this on the hosting.

## Sprint 15 audit
- **Pages:** all 114 pages in the route map answer without a server error, with every seller role, every admin level and no login (477 requests). Shops were checked in all four themes.
- **Name:** AoaKhareedLou everywhere in the source, and no old name in the email templates. This audit found bug 118: the old brand's web address was still shown on two screens. What is left is decision 33, and saved data (launch step 3).
- **Claims:** no false claims in the source. On the home page the example stores carry the "Example store" label in all three website themes.
- **Settings files:** complete. The setup guide matches the code after one addition.
- **Secrets:** no `.env` file, key or password is tracked in git.
- **Route and permission documents:** 114 pages, 509 API routes and every permission match the code. One page count was corrected.
- **TODO notes in the code:** 3, all about the same rule (only the owner level may void a confirmed payment). The rule is already built, so the notes are only out of date. Nothing for you to decide.

## Open items
No test is OPEN. These are known and were left alone:
1. **Speed of shop pages (9.2):** below target here; measure on the hosting.
2. **Two admins or two tabs:** store settings have no protection against overwriting each other (known, CO-230).
3. **"Orders today" on Home** counts cancelled orders, Analytics does not.
4. **Refund at the counter:** the server call has no protection against a repeat. No button uses it yet (decision 18).
5. **In a race for the last pieces,** one or two may stay unsold. Never oversold.
6. **After a reload at checkout** the cart stays, but the name and address are empty.
7. **Console wording:** the audit page also lists what sellers do, and every admin is called "Operator".
8. **The admin console** is slow on a weak phone, about 5 s.

## Only you can do these
- Real Android phone on mobile data with Wi-Fi off: browse, order, portal, random taps (0.9, 9.7, 10.3).
- Firefox, and Safari or an iPhone (0.8, 0.10, 12.9). Edge: a quick look by hand.
- A screen reader: login and one order (12.7).
- Your own eyes on the design. Changes to look at: the darker shade over the Stiletto hero picture, and its removed person icon.
- Approvals: film script, wording, logo, legal texts, testimonials.
- Payment instructions in the platform settings. They are empty, so a seller who wants to pay reads "Ask our team how to pay".

## Sprint 17: launch
1. **Hosting, domain and certificates**, with a subdomain for every store.
2. **Email service key**, SPF and DKIM, and a check that mail reaches a real inbox.
3. **Clean the live database.** It can still hold old texts: plan features (the old name and "Local payment gateways", which is not true), Site content, the platform banner and emails still waiting to be sent.
4. **Run the data steps** in `docs/setup/SETUP.md`, above all `ensure-indexes --apply`. This sprint added six indexes.
5. **Settings:** `TRUSTED_PROXY_HOPS` and `CLIENT_ADDRESS_SIGNING_SECRET` (without them, limits per address do not work), and the secrets shared by two apps. Leave `EMAIL_TRANSPORT` unset, or no email goes out.
6. **Scheduled jobs**, monitoring and backups.
7. **Real image store:** upload, refusal of a wrong file, resizing.
8. **Real CDN and a real load test.** Repeat `scripts/test/security-sweep.mjs` on a test copy first.
9. **Smoke test** on the day, then the first 5 to 10 sellers.

## Notes for the tracker
I did not edit the tracker. My suggestion for the carry-over list:
- **Close:** CO-26 (setting no longer read), CO-236 (Next.js), CO-237 (Stiletto forms and banner), CO-240 (wording), CO-220 (fonts do not slow Milli).
- **Answered on this PC, measure again on the hosting:** CO-217.
- **Keep for launch:** CO-24, 25, 27, 28, 115, 209, 210, 211, 212, 225, 231, 232, 243, 244, 245.
- **Add:** decision 33 and the clean-up in launch step 3.

## Decisions for the owner
33 in total. 1 to 32 come from T1 to T12.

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
