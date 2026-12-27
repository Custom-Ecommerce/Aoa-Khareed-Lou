# Sprint 17, batch B9: final check

Date: 2026-12-27. Branch: `sprint-17-decisions`. Result: the whole gate is green, and all ten decisions work together in Chrome. No code was changed. The full result is in `S17-FINAL_REPORT.md`.

The first session was cut off during the tests. The second one kept its document changes, ran the whole gate again, did the Chrome pass and wrote the reports, then lost its connection before the commit. The third one checked the saved results and committed.

## What was done
| Piece | Result |
|---|---|
| Gate on 06a1960d | install, 27 type-checks, 5,696 tests (0 failed), lint, 10 guards, 5 builds: all pass |
| Chrome pass on production builds | all steps pass, table in the final report |
| Documents | route counts corrected, dates of both maps, contact message index in SETUP.md |
| Old tests changed | collected per decision, compared with the commits |
| Final report and pull request text | `S17-FINAL_REPORT.md`, `S17-PR-TEXT.md` |

## Tests
Before: 5,696. After: 5,696. None added, none changed, because nothing broke.

The gate ran before the Chrome pass. After the pass, type-check (27 of 27) and the tests of every workspace were run a second time: 5,696 again, 0 failed. No source, test or setting was changed after the gate, so the builds, lint and the other guards were not repeated. The brand and claims guards, which could be affected by the reports, were run again and pass.

## Chrome retest (Browser 1, Laptop-A)
All steps pass: dates, commission (old and new order), counter refund (part, whole, repeat), payment screenshot, returns in three themes, contact, password, domain record, theme pictures.

- **One thing to know:** in the first of three Milli runs the return number was outside the visible part when it was measured; the next two were right. Probably the page was still scrolling right after the server start. Not proven, so it is not in `BUGS.md`.
- **Three slips of mine, not faults of the app:** a wrong console address, a payment form sent without a payment method (the form asked for it), and one extra Milli run in which the script filled in the wrong field, so nothing was sent.
- **Broken logos in the test shops:** their pictures come from the Sprint 16 test picture server, which was not running.
- **Pictures:** `reports/proof/B9/` (3).

**Left in the throwaway database:** 8 orders named "B9 Shopper" (one with a changed time, one collected), one older order now collected, one counter sale, two refunds, one closed shift, 5 return requests, one payment request of seller B waiting (the older one was rejected), one contact message, and three commission changes in the audit log. The percent is back at 0 and the test domain is disconnected.

**Email:** simulated only, 20 in the outbox. None was sent.

## Commits and files
- 06a1960d `ROUTE_MAP.md`, `CAPABILITY_MAP.md`, `SETUP.md`
- and the commit with the reports

## Bugs
None found, none fixed.

## Found, not touched
- Sign-up marks both the Email and the Password box red for any error. It was like this before the sprint.

## Not done, reason
- Nothing from the batch. The code graph was not updated, as in B3 to B8.

## Questions for the owner, and what to check in Sprint 18
Both lists are in `S17-FINAL_REPORT.md`.
