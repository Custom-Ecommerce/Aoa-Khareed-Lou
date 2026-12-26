# Sprint 17, batch B5: asking for a return online in Milli, Rang and Noor (decision 22)

Date: 2026-12-26. Branch: `sprint-17-decisions`. Result: decision 22 is built, tested and re-tested in Chrome in all four themes. Cancelling an order by the shopper was left out, as decided.

## What was built
| Piece | What |
|---|---|
| The form in Milli, Rang and Noor | On "Track your order", under the steps of a **delivered** order: a button "Request a return", then the items with quantities, a reason, an optional note, and the return number at the end |
| Same rules as Stiletto | Order number and mobile number, no account. Cash on delivery orders only, inside the store's return days, never more pieces than are left. The server decides; its code did not change |
| One logic for four themes | The choices, checks, words and server calls are in one shared place (`useReturnForm` in storefront-data). Stiletto now uses it too. Each theme only draws the form, with its own colours, fonts and accents |
| When it cannot be done | Clear sentences: return days over, store takes no returns, card order, nothing left, order not found, too many tries, no connection |
| After sending | The return number is brought into view and read out by a screen reader. The seller gets the request on Returns, and one email |

`docs/themes/THEME_STANDARD.md` now tells a new theme how to add this form.

## Choices to know about
- **Where it is:** on the tracking page only, as in Stiletto. The order confirmation page has a button that leads there.
- **The button shows on every delivered order,** also when the return days are over. The shopper presses it and reads why. Stiletto works the same way.
- **Test tool:** the new page tests borrow a test library that another package of this repo already has. Nothing was installed and the lockfile did not change.

## Tests
Before: 5,626. After: **5,631**, all passing (5,391 node tests, 162 mobile tests, 78 check files). The 5 new ones are check files with 41 checks inside: one per theme (Stiletto 8, the others 9 each) and one for the shared logic (6).

The theme tests run the real tracking page: type, press, choose, send, read the answer.

- **Seen to fail first:** Milli, Rang and Noor (no button), BUG-S17-004 and BUG-S17-005.
- **Not seen to fail as a test:** the shared logic file, and "the return number is brought into view" (that fault was seen in Chrome first). They were written together with the code or ran only after it.
- **Server rules** (another person's order, not delivered, days over, too many pieces): already covered in `returns-public.test.ts`; it passes unchanged.
- **Old tests changed:** none.

## Chrome retest (Browser 1, Laptop-A, production builds)
| Step | Milli | Rang | Noor | Stiletto |
|---|---|---|---|---|
| Return sent at 375 px | pass | pass | pass | pass |
| Return sent on desktop | pass | pass | pass | pass |
| Light and dark, no sideways scroll, boxes at least 44 px | pass | pass | pass | pass |
| Accent of the store | teal | rose | amber | default |
| Order not delivered: no button | pass | pass | pass | pass |
| The same sent past the form: refused by the server | pass | pass | pass | pass |
| Wrong phone, or too many pieces: refused | pass | pass | pass | pass |
| The seller sees it on Returns | pass | pass | pass | pass |
| One simulated email per request, none really sent | pass | pass | pass | pass |

- **By hand:** the first Milli run (track, choose, a refused note, send). The other runs used a small script that filled in the same real pages, and I looked at the screenshots.
- **By script, not through the screens:** placing the 8 orders and moving 4 of them to delivered, through the same routes the checkout and the seller portal use.
- **BUG-S17-004 and 005** were re-tested in Rang: pass. In Stiletto they are covered by the tests.
- **Phone width** was an iframe, as in earlier batches. Browser errors were checked in the console during the Milli run by hand, and by the script while sending: none.
- **Two problems of my own, found here and fixed:** after sending, the page stayed at the footer and the return number was out of view; and the focus frame touched the line below.
- **Pictures:** `reports/proof/B5/` (3).
- **Left in the throwaway database:** 8 orders named "B5 Shopper" and 9 return requests. No store theme or setting was changed.

## Commits and files
- 77b5166d the form, the shared logic, the tests, the Theme Standard
- 0ceb20b1 the answer comes into view; the plain sentence (BUG-S17-005)
- 466cdadd spacing

New: `domain/return-form.ts` and `client/use-return-form.ts` (storefront-data), `components/return-request.tsx` in the three themes, 5 check files and 2 test helpers. Changed: `use-order-tracking.ts`, `use-return-request.ts`, `pages/orders.tsx` in the three themes, two Stiletto files. No new setting, no database step.

## Final checks
Type-check: 27 of 27. Tests: every workspace, after the last source edit. Guards: all 10 pass. Lint: storefront clean. Production build: the storefront, the only app that ships these changes, passes on the last source. The seller backend and portal ran on their B4 builds, because nothing in them changed.

## Bugs
Two found, two fixed: BUG-S17-004 (P2) and BUG-S17-005 (P3). Both were in Stiletto before this batch.

## Found, not touched
- When the store cannot be reached, the return form shows the message but has no "Try again" button. The shopper has to load the page again. Stiletto was already like this.
- The review form of Stiletto may show the same data name in front of a refused text as BUG-S17-005. I did not check it.

## Not done, reason
- Nothing from the batch. The code graph was not updated, as in B3 and B4.

## Questions for the owner
1. Should the return form get a "Try again" button for a lost connection? Recommendation: yes, soon after launch, in all four themes at once.

## For the owner to check in Sprint 18
- On a real phone, in one store of each theme: track a delivered order, ask for a return, and see it on the seller's Returns page.
- With the real email provider: the seller receives the "Return request" email.
- Each store's return days (Settings) match the return policy text of the store.
