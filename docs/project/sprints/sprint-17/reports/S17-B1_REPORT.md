# Sprint 17, batch B1: Pakistan days instead of UTC days (decision 20)

Date: 2026-12-26. Branch: `sprint-17-decisions`, made from `sprint-16-testing` at dd54661e. Result: decision 20 is built, tested and re-tested in Chrome.

## Preflight
Sprint 16 shows T13 DONE. mongo-verify was running and the seed was there. `verify/sprint-17/` was already ignored by git. Tests before any change: **5,547, 0 failed**. The first session was cut off after the baseline, before any edit; the second one continued from its note.

## What was built
A Pakistan day starts at 19:00 UTC the day before. Stored times stay UTC. Everything uses the existing helper file `packages/contracts/src/pakistan-day.ts`; four functions were added there: `pakistanDayEnd`, `pakistanDayRange`, `pakistanMonthOf`, `addPakistanMonths`.

| Place | Before | Now |
|---|---|---|
| Billing page: plan end, renewal, trial, grace and payment dates | UTC date | Pakistan date |
| Billing page: "renew now" state | 7 x 24 hours before the end | from midnight in Pakistan, 7 days before the end (same day as the email) |
| Length of a paid month and of referral free months | UTC calendar month | Pakistan calendar month |
| Subscription emails (and the referral reward email): dates in the text | UTC date | Pakistan date |
| "Ending in 7 days" email: the day it is sent | 7 x 24 hours before the end | on the Pakistan day, 7 days before |
| Console Orders filter | UTC days | Pakistan days, same as the overview |
| Console Referrals: filter, rewards file, dates shown | UTC days | Pakistan days |
| Console dates with a time (all pages) | time zone of the computer | always Pakistan time |
| Audit export filter | UTC days | Pakistan days |
| Referral monthly reward limit | UTC month | Pakistan month |
| Referral sign-ups per day limit | reset at 05:00 | resets at 00:00 Pakistan time |
| Phone messages per day (50) | reset at 05:00 | resets at 00:00 Pakistan time |

The paid month matters for real dates: a plan bought on 1 March at 1 am ended on 29 March before; it now ends on 1 April at 1 am.

### Looked at and kept in UTC, on purpose
- Time columns in the CSV files (audit, referrals, sales): full timestamps, and the headers say UTC.
- "At most one sync failure message per hour" key, the 400-day clean-up date of visit counters, retention and media clean-up ages, sitemap dates, short limits (minutes and hours).
- Lengths counted in hours: trial days, grace days and "Your plan runs for N days more".
- The year in the website and shop footers: it follows the server, so it can change five hours late on 1 January.
- Already Pakistan days: earnings, analytics, overview, order list, sales file, visit counters, POS, discounts, broadcast, shop order and review dates.

## On the day of the change
- **Phone messages:** the counter's name is the day. Between 00:00 and 05:00 Pakistan time the new code starts a new counter, so a user can get up to 50 more messages that one night. At any other hour the count continues.
- **Referral sign-ups:** the count starts from zero once, at the moment of the change.
- **Referral rewards:** rewards already given keep their stored month. One given in the first five hours of a month before the change stays counted in the month before.
- **Plans:** stored end dates are not moved. Only the shown date and the next renewal follow the new rule.
- **Reminder emails:** some go out up to a day earlier. No one gets a second one for the same period.

## Tests
Before: 5,547, 0 failed. After: **5,562, 0 failed** (15 new: seller backend 6, contracts 3, console 2, admin backend, portal, auth and notifications 1 each). No flaky test failed.

New: `pakistan-days-s17.test.ts` (seller backend, 4), `format-lib.test.ts` (console, 1), and new cases in `pakistan-day` (3), `account-core` (1), `push` (1), `referral-reward` (1), `referrals` (1), `admin-levels` (1), `referrals-lib` (1), `subscription-view` (1). They cover 18:59, 19:00 and 23:59 UTC, month ends, the year end and the leap day of 2028. All were seen to fail before the change.

### Old tests changed to the new rule
| Test | Before | After |
|---|---|---|
| `admin-orders-kpi`: list filter 1 to 30 Nov | 2026-11-01T00:00Z to 2026-12-01T00:00Z | 2026-10-31T19:00Z to 2026-11-30T19:00Z |
| `admin-referrals`: list filter 1 to 30 Nov | the same UTC bounds | the same Pakistan bounds |
| `admin-levels`: audit export 1 to 30 Nov | the same UTC bounds | the same Pakistan bounds |
| `subscription-emails`: mail dates | 20 Dec 23:59 UTC is "20 December 2026" | it is "21 December 2026"; more moments added |
| `subscription-view`: billing dates | 20 Dec 23:59 UTC is "20 Dec 2026" | it is "21 Dec 2026"; more moments added |
| `referral-reward`: next month has room | reward at 2026-12-01T00:00Z | reward at 2026-11-30T19:00Z |

Only a name or a stub changed, no expected value: `addMonthsUtc` is now `addPakistanMonths` in `subscription-period`, `referral-reward`, `subscription-payments-admin` and their helper; the fake database query in `subscription-expiry` reads `$lt` instead of `$lte`.

## Chrome retest (Browser 1, Laptop-A, development servers)
| Step | Result |
|---|---|
| Order ORD-7D5URRMR set to 26 Dec, 02:00 Pakistan time: Orders filter 26 Dec | pass: 7 orders, this one included |
| Orders filter 25 Dec | pass: none |
| Overview for 26 and 25 Dec | pass: 7 and 0, the same as the filter |
| Plan ending 2 Jan 2027, 23:30 Pakistan time | pass: "paid until 2 Jan 2027" |
| Plan ending 3 Jan 2027, 00:30 Pakistan time | pass: "paid until 3 Jan 2027" (UTC would say 2 Jan) |
| Referral made on 1 Dec, 01:00 Pakistan time | pass: "Signed up 1 Dec 2026"; in the December filter, not in November |
| Audit export for 23 and 24 Dec | pass: 59 and 1,139 rows, equal to a direct database count |
| Browser console errors | none seen |

Not seen in Chrome: the time inside the order window (it was still compiling when I moved on; `format-lib.test.ts` proves it with the computer set to UTC), and the reward month and the two daily limits (no screen; proven by tests). Three requests answered 503 while the development servers compiled a page for the first time; the page loaded on its own retry. The changed test data was put back.

## Commits and files
- 5a0c8f21 billing, paid months and subscription emails
- 1aad8f8a console filters and dates
- 9787c5ec phone message and referral limits, and `docs/setup/SETUP.md`
- and the commit with this report

Source: `packages/contracts` (pakistan-day, comments in admin-referrals and analytics), `packages/auth` rate-limit (new optional `offsetMs`), `packages/notifications` push-events, `packages/db-schemas` (comments), seller backend (admin-orders, admin-referrals, orders, referrals, referral-reward, subscription-period, -credits, -emails, -expiry, -payment-admin), admin backend admin-audit-export, console `lib/format` and `lib/referrals`, portal `lib/subscription-view`.

## Final checks
Type-check: 27 of 27 workspaces. Tests: every workspace. Guards: all 10 pass. Lint: seller backend and portal clean (the admin apps have no lint script). Production builds: seller backend, admin backend, console and portal pass. The storefront was not touched and was not built.

## Bugs
None found, none fixed. `BUGS.md` holds only its header.

## Not done, reason
Nothing from the batch.

## A mistake to know about
While reading the Sprint 16 test accounts file I printed the three shared test passwords (sellers, team, admins). They exist only in the throwaway database on this computer. They are in this session's output and so in `reports/logs/`, which git ignores. Nothing with them is committed. To replace them: delete `verify/sprint-16/ACCOUNTS.json` and reset the test accounts.

## Questions for the owner
1. "Your plan runs for N days more" counts blocks of 24 hours, rounded up: on 26 December a plan ending on 2 January says 8 days. Should it count calendar days (7)? Kept as it is; it was not part of the decision.
2. The time columns in the CSV files say UTC. Should they be Pakistan time? Kept as they are.

## For the owner to check in Sprint 18
- On the real hosting: open the console's Orders page after midnight and see that a new order is under today.
- Read one real "ending in 7 days" email: its date must be the date on the billing page.
- Run the daily expiry job a little after 00:00 Pakistan time, so reminders go out early on the right day.
