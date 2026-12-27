# Sprint 16 T12: accessibility, emails, scheduled jobs and data (checklist sections 12 and 13)

Date 2026-12-26, computer Laptop-A, branch `sprint-16-testing`, production builds, throwaway database.

## Counts (17 tests)

| result | count | tests |
|---|---|---|
| PASS | 6 | 13.1, 13.3, 13.4, 13.6, 13.7, 13.8 |
| FIXED | 9 | 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.8, 13.2, 13.5 |
| OWNER | 2 | 12.7 (screen reader), 12.9 (Edge, Firefox, Safari) |
| NA, DEFERRED-S17, OWNER-DECISION, OPEN | 0 | |

## Bugs: 22 found, 22 fixed (6 P2, 16 P3)

| id | severity | what | commit |
|---|---|---|---|
| 095 | P2 | placeholder text in dark form fields was too faint in some accents | b55536d |
| 096 | P3 | the file box in Media had no name | f072a2d |
| 097 | P3 | wide tables could not be scrolled with the keyboard | f072a2d |
| 098 | P3 | a table column had an empty header | f072a2d |
| 099 | P3 | print page and counter receipt had no main heading | f072a2d, 5135d2a |
| 100 | P3 | switches were lower than 44 px to tap | f072a2d |
| 101 | P3 | the site content script said "created" for sections it had not written | 0278df6 |
| 102 | P3 | portal side menu and store switcher were not named properly | f9e0df0 |
| 103 | P2 | a long link made every email wider than a phone | 67c3285 |
| 104 | P2 | an unknown address in a shop did not show the store's own not-found page | 9d88f22 |
| 105 | P3 | skipped heading levels in the four themes | ba9a1da |
| 106 | P3 | page regions in Milli, Rang and Noor had no name of their own | 1286bbf, b977e9f |
| 107 | P2 | Stiletto's round collection arrows had no name | 334c721 |
| 108 | P3 | Noor link names left out the words shown; Stiletto pictures were read twice | ea4b99e |
| 109 | P3 | swipe rows in Milli and Rang could not be moved with the keyboard | c9e0452 |
| 110 | P3 | logos, cart titles, steps and some links were under 44 px | b977e9f |
| 111 | P2 | Stiletto's phone logo covered half of the Search button | d0486a8 |
| 112 | P3 | the console's account menu: name and row height | dd37241, 8a8c01b |
| 113 | P3 | the portal's notifications panel had no name | 5135d2a |
| 114 | P3 | small controls in open portal panels were under 44 px | 5135d2a |
| 115 | P2 | Stiletto still slid parts in with reduced motion on | c93e4b7 |
| 116 | P3 | a very long word in a product name ran off the phone in Noor and Stiletto | 28f0c80 |

Each has a regression test, named in BUGS.md.

**The order "failing test first" was not kept for 104 to 115.** Their checks were written together with the fix and never seen failing on the old code. The check for 116 was seen failing first for Stiletto's heading and cards only; in Noor the fault was measured in the browser before the fix. The order lines on the tracking page were changed the same way but not tested with a long word. Most of them read the source text, because the themes have no test runner. The proof that the page itself is right is the retest in the browser.

## Accessibility and layout
- **Lighthouse accessibility:** 100 on 30 public pages (website, sign-in pages, 11 shop pages), no failing check.
- **Logged-in pages:** 43 portal and 22 console pages, with axe and an own script, light and dark, at 375 and 1280 px. The most used pages also at 768 and 1920 px. The four shops the same way.
- **Menus and dialogs at 375 px:** 41 dialogs trap focus, close with Esc and give focus back.
- **Keyboard only:** login, a COD order in Noor and a new category in the portal.
- **Reduced motion:** 9 pages, nothing moves after fix 115. Soft fades stay.
- **White flash:** none on the two sign-in pages, measured on the first frame in six cases (dark device, and a stored choice against the device).
- **Long names:** names of 56 to 70 characters and one word of 69 letters, on product, home, cart and checkout pages of all four themes. This found bug 116.

## Emails
- All **39** types were triggered at least once and read at 375 px, light and dark.
- 28 different links all open. Unsubscribe works: a reminder that was due afterwards was not sent.
- **Nothing left the computer:** 1,038 emails in the outbox, all to `.test` addresses, none marked as sent.

## Jobs and data
- **Jobs:** all six run by hand on work that was due, then again. The second run changed nothing.
- **Failed email:** tried again after 2, 4, 8 and 16 minutes, then stopped after 5 tries. The Retry button in the console brought it back and it went out.
- **Sync drain:** two missed events were sent after the seller side was back; a second run sent none.
- **Scripts:** 10 scripts, each as dry run, real run and second run, on a copy and then on the test database. No errors, and the last run wrote nothing.
- **Backup and restore:** 52 of 52 collections identical.
- **Deletion:** a deleted product gives a 404 in the shop and leaves list, search and sitemap. Its old order still shows it. Removing 2 sellers with 4 stores (3,318 records) from a copy left no orphans.

## How far these tests reach
- Phone width was a 375 px frame in Chrome, not a phone.
- Emails were read as pages in the browser. Dark mode in a real mail client is Sprint 17.
- Reduced motion, the white flash and most long names were tested in headless Edge. The Stiletto heading of bug 116 was checked in Chrome too.
- The long word was put into the page by script; it was not saved as a real product name.
- Close buttons in portal panels measured 42.7 px in the retest and were then enlarged. The final size was not measured again.

## Not done, reason
- **The code graph** (`graphify update`) was not run, for the reason given in T4 and T5.

## Found, not touched
1. **No separate welcome email.** The verify email says "Welcome to AoaKhareedLou".
2. **No button to delete a seller or store** in version 1. Only the cleanup script does it.
3. **The unsubscribe page speaks of "broadcast emails"**, but it also stops cart reminders.
4. **The dry run of plan expiry** also counts reminders that are already queued. This is documented.
5. **Correction to 5.7 (T6, PASS):** an address of an unknown kind did not show the store's 404. That is bug 104, fixed now. The T6 row is unchanged.
6. **Owner files** (tracker, `00_CONTEXT.txt`, `run-sprint-16.mjs`, `.claude/launch.json`, `Testing/`) are left uncommitted.

## Test data left in the throwaway database
Support email `t12-support@example.test`, 8 grace days, a test card sale of Rs. 12,450 with a voided payout in shop A2, a payment claim of seller A, cart reminders on in shop A1, and some T12 orders, products and a category. The state from before T12 is in the container as `/tmp/t12-before.gz`. My extra copy database was removed.

## Changed existing tests
- `site-content-seed` and `themes` got new cases.
- The stored email samples (`templates.golden.json`) were renewed for fix 103, because the frame of every email changed.
- No check was removed or weakened. New test files: `portal-t12`, `user-menu-a11y`, `email-layout`, `shop-a11y-t12`.

## Files changed
- **Portal:** Media, tables, store switcher, notifications, discounts, print page, receipt page, and the shared form fields, switch, dialog, sheet and sidebar.
- **Console:** account menu, form fields.
- **Storefront:** new `[...missing]/page.tsx`, noted in `ROUTE_MAP.md`.
- **Packages:** notifications (`render.ts`), storefront-data (`content-nodes.tsx`), design-tokens (contrast checks).
- **Themes:** all four.
- **Script:** the site content seed.

## Checks after the last source edit
- **Tests:** **5,543**, all passing (T11 had 5,527): 5,308 node tests, 162 mobile tests and 73 check files. The full run was repeated after fix 116.
- **Type-check:** all projects clean. Lint and all ten guards pass.
- **Builds:** all five apps pass, each built after the last edit of its own source.
- **Afterwards:** all servers stopped, my Chrome tab closed.

## Decisions for the owner
No new decisions. Carried forward from T1 to T11 (details in those reports):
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
