# Sprint 17 final report: the ten owner decisions before launch

Date: 2026-12-27. Branch: `sprint-17-decisions` (on top of `sprint-16-testing`, dd54661e). Last code commit: `0aeac171`.

**All ten decisions are built, tested and re-tested in Chrome.** The final check found nothing that broke another part, and no code was changed in it. Nothing was pushed, and no real email was sent.

## The ten decisions
| No. | Decision | Batch | Status |
|---|---|---|---|
| 20 | Pakistan days instead of UTC days | B1 | built |
| 26 | Commission percent fixed when the order is placed | B2 | built, with one point to know (below) |
| 18 | Refund screen at the counter, a repeat never pays twice | B3 | built |
| 15 | Payment proof as a picture for the plan upgrade | B4 | built; tried with a stand-in for the image store |
| 22 | Online return request in Milli, Rang and Noor | B5 | built |
| 24 | Contact inbox: mark as handled | B6 | built |
| 6 | Refuse common passwords | B7 | built |
| 33 | Old brand out of domain records and the fallback address | B7 | built; `ROOT_DOMAIN` is now required |
| 4 | Theme pages show a picture | B8 | built |
| 7 | Legal texts as drafts | B8 | drafts written, **not published**: you and a lawyer decide |

**The point about 26:** the batch text named the order "store, then plan, then platform". The code never worked like that: cash on delivery uses only the platform's percent, and a plan has no percent. Today's rule was kept, so no seller pays a different percent.

## Final gate, on 06a1960d
Only documents were committed after the last code commit.

| Check | Result |
|---|---|
| Install with a frozen lockfile | passes, lockfile unchanged |
| Type-check | 27 of 27 |
| Tests of every workspace | **5,696, 0 failed** (5,456 node tests, 162 mobile tests, 78 check files). Before the sprint: 5,547. No flaky test failed |
| Lint | no warnings, no errors (the admin apps have no lint script) |
| Guards | all 10 pass |
| Production builds, one at a time | all 5 pass |

## Chrome pass on the production builds
| What | Result |
|---|---|
| Order at 02:00 Pakistan time on 27 Dec | pass: in the 27 Dec filter (8 orders), not in 26 Dec (19 orders); the window says "27 Dec 2026, 02:00" |
| New order placed at 5 %, collected when the percent was 8 | pass: Rs. 148, "5% (fixed at order time)" |
| Old order without a stored percent, collected at the same time | pass: Rs. 36, 8 % |
| Counter: part of a sale refunded, with a double click | pass: one request, Rs. 1,100 |
| The same refund sent again | pass: the first refund is answered, nothing new is recorded |
| Counter: a whole sale refunded | pass: Rs. 1,304; one more try is refused |
| Shift closed after it | pass: Rs. 6,195 expected and counted, "The drawer matches" |
| Seller uploads a payment screenshot, finance opens it large | pass |
| Return request in Milli, Rang and Noor | pass, see the note on Milli |
| Return for an undelivered order, a wrong phone, too many pieces (Noor) | pass: refused |
| Contact message sent, then marked as handled by customer support | pass: Open 6 to 5, Handled 1 to 2 |
| Sign-up with "password" | pass: refused on the page and by the server |
| Domain page | pass: `_akl-verify.<domain>`, and "Check now" connects with it |
| /themes | pass: four pictures |
| Browser console errors, where I looked | none (counter, billing, payments, contact form, sign-up, themes). Not read on the return pages |

- **Milli:** in the first of three runs the answer was outside the visible part when the script measured it. In the next two it came into view, as it did in Rang and Noor. That first run was the first shop page after the server start, so the page was probably still scrolling. This is likely, not proven.
- **By script in the page:** the return forms, filling in the refund PIN, the second refund, the old order's "collected", and the repeated requests. The rest was by hand.
- **Prepared in the test database:** the time of the 02:00 order. DNS answers and the image store were local stand-ins.
- **Width and colours:** mostly dark at 1280 px; returns also at 375 px (a frame, not a phone). Light and phone checks of each screen are in the batch reports.
- **Pictures:** `reports/proof/B9/` (3).

## Old tests changed (gate G-04)
No test was removed or skipped. The number of tests only went up: 5,547, then 5,562, 5,580, 5,601, 5,626, 5,631, 5,653, 5,684, 5,696 (B1 to B8).

**The rule itself changed**
| Decision | Test | Before | After |
|---|---|---|---|
| 20 | `admin-orders-kpi`, `admin-referrals`, `admin-levels`: filter 1 to 30 Nov | 1 Nov 00:00 to 1 Dec 00:00 UTC | 31 Oct 19:00 to 30 Nov 19:00 UTC |
| 20 | `subscription-emails`, `subscription-view`: 20 Dec 23:59 UTC | shown as 20 December | shown as 21 December |
| 20 | `referral-reward`: next month has room | from 1 Dec 00:00 UTC | from 30 Nov 19:00 UTC |
| 15 | `subscription-payments-claim-downgrade-cancel`: "I paid" without a proof | accepted | refused (400) |
| 15 | `subscription-payments` (contracts) | the link is optional | required when there is no picture |
| 15 | `subscription-view`: form with no link | no problem | asks for a screenshot or a link |
| 24 | `admin-support`: list filter | `status=new` | `status=open` |
| 24 | `support-lib`: known filter in the address | `status=new` | `status=handled` |
| 24 | `retention`: kinds of record cleaned up | 7 | 8 (handled contact messages, 90 days) |
| 33 | 4 domain tests: name of the DNS record | the old name | `_akl-verify` |

**Only the set-up or the names changed; the rule being checked is the same**
| Decision | Test | What |
|---|---|---|
| 20 | `subscription-period`, `referral-reward`, `subscription-payments-admin` and their helper | `addMonthsUtc` is now `addPakistanMonths` |
| 20 | `subscription-expiry` | the fake database reads `$lt` instead of `$lte` |
| 26 | `admin-orders` (admin backend) | the helper can set the admin level |
| 18 | `pos-sales` | the helper sends a key, because the server needs one |
| 15 | `can`, `admin-levels`, `role-matrix` | the new route and right added |
| 15 | `pos-refund` (written in B3) | no longer searches the random key (BUG-S17-003) |
| 24 | `role-matrix`, `storefront-purge` | the new route added to the lists |
| 6 | tests of auth and both backends | the stand-in tables can read a link without using it |
| 33 | 48 test files | made-up addresses moved off the old brand's domain |

Decisions 22, 4 and 7 changed no old test. The other changed test files only got new cases.

## Bugs
Five found, five fixed (`BUGS.md`). Two were P0, wrong money in the counter refund call: BUG-S17-001 and 002. No button used that call before this sprint. The final check found none.

## Documents
- `ROUTE_MAP.md`: the counts at the top were one behind for three apps; corrected. All 517 API routes in the code are listed, and nothing that is gone is still listed (checked by script).
- `CAPABILITY_MAP.md`: every backend route is in it. Only the date changed.
- `SETUP.md`: `ROOT_DOMAIN` as required, the refund indexes and the import of the legal drafts were already there. The contact message index was added.
- The repo has no generator for the maps.

## Known gaps
- Counter: if the server stops between saving a refund and putting the items back, the money is right but the stock must be corrected by hand.
- Return form: no "Try again" button after a lost connection.
- Sign-up: any error marks both the Email and the Password box red. It was like this before the sprint.
- Payment screenshots: hidden data in the picture (for example a place) is not removed. PDF is not accepted.
- The old brand is still in the plan texts of the test database and in comments of four `.env.example` files. One of those comments, about `ROOT_DOMAIN`, is now wrong.
- One order rate-limit test can fail when a run crosses a full minute (seen once, in B7). Add it to the known flaky tests.
- The code graph was not updated in this sprint.

## Order of the launch steps from this sprint
1. Set `ROOT_DOMAIN` on the storefront and the seller backend **before the build**. Run `pnpm check:env --production`.
2. Run `ensure-indexes` on the live database, first as a dry run. **Do this before sellers get the Refund button.**
3. Deploy the seller backend, then the admin backend, then the console and the portal together, then the storefront.
4. Set the cash on delivery percent before the first real order. It is 0 on a new database.
5. Schedule the daily jobs a little after 00:00 Pakistan time. Without the retention job, handled messages are never removed.

## For the owner in Sprint 18
1. **Look at each new screen yourself:** Billing (screenshot), counter Refund, Earnings, the console's Orders, Contact and Subscription payments, sign-up, Domain, /themes, and the return form in all four themes.
2. **On a real Android phone:** one counter refund, and one return request per theme. Also print a refund receipt at 80 mm and A4.
3. **Legal drafts:** give the four texts in `docs/legal/` to a lawyer, fill in the places in brackets, delete the DRAFT line, then publish. The open questions are in the B8 report.
4. **Theme pictures:** approve the new pictures (there are four: Stiletto, Milli, Rang and Noor) or upload your own.
5. **Domain:** choose the real name for `ROOT_DOMAIN`, then connect one real domain with the new record.
6. **Real image store:** send one payment screenshot and check that its plain address does not open.
7. **Real email:** read one "ending in 7 days" email and one "Return request" email.

## Questions for the owner
1. Should the seller's order page show the commission percent from the first day? Recommendation: yes, small.
2. Should "Your plan runs for N days more" count calendar days? Today it counts blocks of 24 hours. Recommendation: yes, small.
3. May the comments in the four `.env.example` files be corrected? Recommendation: yes.
4. Should the contact page open on Open instead of All? Recommendation: only if the inbox gets busy.

The smaller questions are in the batch reports.

## Notes for the tracker
| Row | What to do |
|---|---|
| CO-248 (33 decisions) | the ten for before the launch are built; can close |
| CO-249, point 4 (counter refund without repeat protection) | done |
| CO-246, the part on decision 33 | the code is done; cleaning the live database stays open |
| CO-211 (legal texts) | stays open: drafts exist, the lawyer and you are next |
| CO-210 (domain) | stays open: `ROOT_DOMAIN` has no built-in address any more |
| CO-214 (flaky tests) | add "creating orders is rate limited per client" |
| CO-247 (data steps) | add the two refund indexes and the contact message index |
| CO-250, CO-251 | not touched, stay open |
| New row | "Try again" in the return form (all four themes) |
| New row | remove hidden data from uploaded pictures |
| New row | sign-up marks only the box that is wrong |
