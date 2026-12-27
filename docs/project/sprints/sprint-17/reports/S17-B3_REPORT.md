# Sprint 17, batch B3: refund screen at the counter (decision 18)

Date: 2026-12-26. Branch: `sprint-17-decisions`. Result: decision 18 is built, tested and re-tested in Chrome.

## Do this before sellers get the button
Run `ensure-indexes` on the live database. It adds two new unique indexes on the returns. Without them, a refund sent twice at the same moment can be recorded twice. Deploy the seller backend first, then the portal. This is in `docs/setup/SETUP.md`.

## What was built
**Server**

| Piece | What |
|---|---|
| Sent twice | Each refund needs an `Idempotency-Key`, like a counter sale. The same key again answers the first refund and records nothing. This also works after the shift was closed |
| Same key, other refund | Refused |
| Two different refunds at once | Only one is recorded; the other is told that the sale changed |
| Amount | The server decides. Discount and tax go back in proportion, the last refund takes the rest, and the total is never more than was paid |
| Fully refunded or voided sale | Refused with a clear message, as before |
| Stock and drawer | The existing rules: items go back unless the box is off; cash comes out of the open shift |
| Reading a sale | Also says what is left to refund, and gives a receipt for each refund |

**Screen (/pos, Recent sales)**

| Piece | What |
|---|---|
| Find a sale | From the list, or by its exact receipt number |
| Refund button | Next to Void. Hidden when the sale is voided or fully refunded. Works on any day |
| Dialog | Items and quantities (or "Everything"), reason, how the money goes back (cash is the default; bank, JazzCash, Easypaisa), back in stock or not, the amount, manager and PIN |
| While sending | All fields and both buttons are off, so a double click sends one refund |
| No answer | The refund is kept on the device, without the PIN, also after a reload. It is sent again with the same key |
| Refund receipt | "REFUND" with its own number, on 80 mm or A4, with the print views of the sale receipt |

Permissions did not change: `pos.sell` and a manager PIN, for everyone. The lockout after five wrong PINs stays. Void keeps its rules; its Cancel button is now also off while a void is being sent, because both use the same dialog.

## Choices to know about
- **Receipt number search:** a cashier can find any sale of the store by its exact number, also one of a colleague. Otherwise a customer who comes back to another cashier could not be helped. The list still shows a cashier only their own sales.
- **Damaged items** are not put back in stock unless the cashier ticks the box.
- **Reasons** are the four the API already had. There is no free text.

## Tests
Before: 5,580. After: **5,601, 0 failed**, no flaky failure (21 new: seller backend 10, portal 9, contracts 1, database models 1).

- **Seen to fail first:** 9 of the 10 backend tests failed before the change. The tenth (no PIN, wrong PIN, lockout) passed from the start: it fixes a rule that already worked.
- **Portal tests:** they could not load before the code existed. So I also took three protections out of the finished code (the disabled button, the double-click stop, the kept key): the three matching tests failed, and passed again when they were back.
- **The contracts and database model tests** were written after their code and were not seen to fail.
- **The dialog test** draws the real buttons and fields and checks that they are disabled while sending.

### Old tests changed
No expected value changed. In `pos-sales.test.ts` the helper now sends a key, because the server requires one, and the fake database knows the two new indexes. `ensure-indexes.test.ts` got one more check.

## Chrome retest (Laptop-A, production builds, signed in as the cashier)
| Step | Result |
|---|---|
| Open a shift with Rs. 1,000; sale of Rs. 1,741 (4 % discount, 17 % GST) | pass |
| Find it by receipt number, typed in small letters | pass |
| Refund one item with a wrong PIN | pass: refused, nothing recorded |
| The same with the right PIN | pass: Rs. 505; Void is gone |
| Refund the rest with a double click | pass: one request, Rs. 1,236; together Rs. 1,741 |
| Third refund | pass: no button any more; sent by script: refused, "already refunded" |
| Second sale; refund saved but its answer lost; sent again with the backend stopped; page reloaded; sent again with the backend back | pass: one refund of Rs. 761 |
| Stock | pass: 31 and 20, as expected |
| Close the shift, Rs. 2,500 counted | pass: expected Rs. 2,521, "Rs. 21 short" |
| Refund receipt, 80 mm and A4 | pass on screen |
| 375 px, light; desktop, dark | pass: no sideways scroll |
| Browser console errors | none seen |

- **The lost answer** was made by a small script in the page that dropped the first answer. Stopping the backend in the exact millisecond by hand is not possible.
- **Phone width** was an iframe, as in earlier batches. The dialog was seen in light only at phone width, and in dark only on the desktop.
- **Found and fixed on the way:** the dialog had a sideways scrollbar. It was in new code, so it has no bug number. It has no test: it can only be seen in a browser.
- **Pictures:** `reports/proof/B3/` (4).
- **Left in the throwaway database:** two sales, three refunds, one closed shift, and a new PIN for the test manager. The store tax was put back to off.

## Commits and files
- 41d0b752 server, both bugs, tests
- a5a91dc3 screen, refund receipt, tests
- 1f03445d scrollbar, setup guide
- and the commit with this report

Source: `packages/contracts` (pos), `packages/db-schemas` (return), seller backend (pos-sales, contracts, three sales routes), `scripts/lib/ensure-indexes-plan.mjs` (comment), portal (RefundDialog, RefundFields, RefundNoteSheet, ApprovalDialog, RecentSalesSheet, receipt page, pos-refund, pos-receipt-view, store-proxy, two proxy routes). No new route, so the route and capability maps did not change.

## Final checks
Type-check: 27 of 27. Tests: every workspace. Guards: all 10 pass. Lint: seller backend and portal clean. Production builds: seller backend and portal pass, made after the last source edit of each. The other apps were not changed and not built.

## Bugs
Two found, two fixed: BUG-S17-001 and BUG-S17-002, both P0 (wrong money). No button used this call before, so sellers could not meet them.

## Found, not touched
- A 5 % discount on Rs. 1,550 is Rs. 77.50 and is rounded up to Rs. 78. That is just over the cashier limit of 5 %, so the counter asks for a PIN.
- If the server stops in the moment between saving a refund and putting the items back, the stock does not go back by itself. The money is right. The seller has to correct the stock by hand.

## Not done, reason
- Nothing from the batch. The code graph was not updated: it did not finish in Sprint 16, and git ignores it.

## A mistake to know about
While reading the test accounts file I printed the three shared test passwords (sellers, team, admins), and also the new test PIN. My filter missed them. They work only in the throwaway database on this computer. They are in this session's output and so in `reports/logs/`, which git ignores. Nothing with them is committed.

## Questions for the owner
1. May a cashier find a colleague's sale by its exact receipt number? Recommendation: yes. A refund still needs a manager PIN.
2. Should a discount of exactly the cashier limit never ask for a PIN, also when it is rounded up? Recommendation: yes, a small change for later.

## For the owner to check in Sprint 18
- Print one refund receipt on the real 80 mm printer and one on A4.
- Make one refund on a real phone or tablet at the counter.
- After `ensure-indexes` on the live database, run it again: it must report nothing missing.
