# Sprint 17, batch B6: the contact inbox can be worked through (decision 24)

Date: 2026-12-26. Branch: `sprint-17-decisions`. Result: decision 24 is built, tested and re-tested in Chrome. The first session was cut off after writing the server tests; the second one continued from its note.

## What was built
| Piece | What |
|---|---|
| Message | A platform message is open or handled, with who handled it, when, and an optional internal note (at most 1,000 characters) |
| Contact page | Tabs **Open, Handled, All**, each with its count. "Mark as handled" and "Re-open" in the list and on the message; the note is typed on the message |
| Who may do it | The levels that already have this inbox: **owner and customer support** (`contact.read`). Finance and operations cannot open the page, and the server answers 403 |
| Two admins at once | The second one changes nothing, is told so, and sees the fresh list |
| Audit log | `contact.handled` and `contact.reopened`: who, which message, from what to what. The text of the note is not copied there |
| Clean-up | The existing job removes handled messages 90 days after they were **handled**. Open ones are never removed |

The badge in the task does not exist: neither the overview nor the menu shows a count for this inbox. None was added.

## Choices to know about
- **Old messages without a status are open.** They stay until someone marks them. Nothing has to be converted.
- **Re-open** empties who and when, and keeps the note. If the message is handled again, the 90 days start again.
- **The page opens on All,** as before. Open is one press away.
- **The note is saved when you press "Mark as handled".** To change it later: re-open, then mark again.
- **Messages to a store** are the seller's. They cannot be handled here and the seller never sees these new fields.
- **The page says it:** "A handled message is removed after 90 days; an open one is kept."

## For the launch: one database step
There is one new index for the All tab (`contactmessages`: scope, newest first). `scripts/ensure-indexes.mjs` reads it from the model and its dry run lists it, so the script itself did not change. **The owner runs it at launch**, as already planned. Without it the page still works, only slower with many messages. No new setting.

## Tests
Before: 5,631. After: **5,653**, all passing (5,413 node tests, 162 mobile tests, 78 check files).

New, 22 tests: contracts 1, model 1, seller backend 9 (8 in `contact-handled.test.ts`, 1 in `retention.test.ts`), admin backend 3, console 8 (`contact-handling.test.ts`). The existing level checks of the admin backend now also cover the new route.

- **Seen to fail first:** all of them. The new route and component files did not exist yet, so some failed at loading and not on their own check.
- **The button tests** draw the buttons and read the result. Pressing them was tested in Chrome, because this workspace has no tool to press buttons in a test.

Old tests changed (the rule itself changed):
| Test | Before | After |
|---|---|---|
| `admin-support.test.ts`, contact list | filter `status=new` | filter `status=open` |
| console `support-lib.test.ts`, list state from the address | `status=new` is a known filter | `status=handled` is a known filter |
| `retention.test.ts`, 7 places that list every kind of record | 7 kinds | 8 kinds: handled contact messages, 90 days |
| `storefront-purge.test.ts`, list of admin writes that show nothing public | without the new route | with it (an addition) |

## Chrome retest (Browser 1, Laptop-A, production builds)
| Step | Result |
|---|---|
| Message sent through the website's contact form | pass |
| It shows as Open in the console, with the count | pass |
| Mark as handled with a note: name, time and note shown, counts change | pass |
| Tabs Open and Handled | pass |
| Re-open from the list | pass |
| Someone else changed it first | pass: their change stays, a notice appears (after a fix, see below) |
| Message without a status, 400 days old | pass: open; handled; re-opened |
| Audit log shows each change | pass |
| Finance and operations: no page, no button, server answers 403 | pass |
| Clean-up from the Retention page: dry run, then apply | pass: 1 removed (handled 91 days ago), the 400-day-old open one stays |
| 375 px, light and dark: no sideways scroll, buttons at least 44 px | pass |
| Desktop | pass in dark. Light was seen at 375 px only |
| Browser console errors | none |

- **One problem of my own, found here and fixed:** when someone else had changed a message first, its card left the Open tab together with the notice. The notice is now a pop-up message.
- **By script in the page:** the "someone else" change, and the calls of finance and operations past the screen.
- **375 px** was an iframe through a small local test proxy, because the console refuses to be shown in a frame (as it should). Desktop was 1280 px wide.
- **Email:** one simulated email in the outbox. None was sent.
- **Pictures:** `reports/proof/B6/` (5).
- **Left in the throwaway database:** two messages, "B6 Visitor" and "B6 Old message".

## One slip to know about
A command that listed the test accounts printed the three shared test passwords of `ACCOUNTS.json` into the session output, the same slip as in Sprint 16 T7. They only open the throwaway database on this laptop. Do not use them anywhere else.

## Commits and files
- ceac3dfd server: model, rules, routes, audit entry, clean-up, docs
- 3756801b console: tabs, buttons, note
- b8a2de0c console: the notice when someone else was first
- 611adef0 the new route in the list of `storefront-purge.test.ts`

New: `api/internal/support/contact/status` (seller backend), `api/admin/contact-messages/[id]/status` (admin backend), `api/contact-messages/[id]/status` and `components/support/contact-handling.tsx` (console), 2 test files. Changed: the message model, two contract files, `admin-support.ts` in both backends, the retention files, `route-capabilities.ts`, `seller-moderation-client.ts`, and in the console `contact-view.tsx`, `lib/support.ts`, `lib/status.ts`, `lib/sync-ops.ts`. Docs: CAPABILITY_MAP, ROUTE_MAP, SETUP (retention table).

## Final checks
Type-check: 27 of 27. Tests: every workspace, after the last change of the app source. In that run one guard test of the admin backend failed: it asks for every new write route to be sorted into "purges the storefront" or "shows nothing public". The route was added to the second list and that workspace was run again: 456 of 456. Guards: all 10 pass. Lint: seller backend clean (the admin apps have no lint script). Production builds, one at a time: seller backend, admin backend and console pass, each on its last source. The storefront ran on its B5 build, because nothing in it changed.

## Bugs
None found in the existing code.

## Not done, reason
- Nothing from the batch. The code graph was not updated, as in B3 to B5.

## Questions for the owner
1. Should the page open on Open instead of All? Recommendation: yes if the inbox gets busy; it is a small change.

## For the owner to check in Sprint 18
- Run `ensure-indexes` on the real database (dry run first).
- Check that the retention job is scheduled on the real hosting. Without it handled messages are not removed.
- Check that 90 days for handled contact messages matches the privacy text (batch B8 writes the drafts).
