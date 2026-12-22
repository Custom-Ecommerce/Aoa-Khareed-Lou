# S12-B5: Inbox and Support, then the admin console

Date 2026-12-22. Branch `sprint-12-caching`, on top of `daa5a39`. No backend or storefront source changed.

## Part 1: Inbox and Support (seller portal)

Both lists now read through the layer and refresh when the tab gets the focus. The open message and the ticket thread (where a reply is typed) are still read each time they open. The bell, the message count, the Media library and picker, POS and receipts stay uncached.

Browser, production build: both pages show content with a clean console; a tab refocus makes 1 read; going away and back within a minute makes 0; with the read failing (503) the page shows a loading state during 3 tries and then a message.

## Part 2: the admin console

The console already had the layer underneath since B2 (one cache per admin id and level, sign-out clears it). Until now every screen named no kind, so each was read fresh every time. Now **all 32 reads in 28 screens name their kind**, in one table (`packages/web-query/src/stale.ts`):

| Kind of screen | Screens | Class |
|---|---|---|
| Money: shown only fresh (10 s), a skeleton instead of an old figure | Overview, Traffic, Payouts due, Payout history, Store rates, Rate history, Commission report, Subscription plans, Subscription payments, a seller's plan status | money |
| Plain lists: 60 s, **tab-focus refresh ON** | Orders, Products, Referrals, Reviews, Sellers, Stores, Support tickets, Contact messages, Admin users, Audit | lists / money |
| Site content list | Site sections (5 min) | settings |
| Forms, read fresh each time they open, **never refreshed on focus** | Platform settings, Appearance, Platform banner, a Site section editor, a seller's Store limit | adminForm (live) |
| Opened records, read fresh | Order, Store, Ticket, Contact message | live |
| Operations | Sync outbox, Failed emails | live |

Money screens that are lists (payouts, commission, subscriptions) have no focus refresh either: they have dialogs, and the rule is a skeleton, not a silent change.

**Every admin write clears the cache.** Most went through the mutation hook already. Seven did not and now call `useAfterWrite`: Appearance, Retention run, the Site content editor (save, publish, unpublish, restore), Support ticket reply and status, Sync retry, Failed emails retry. A write in one tab also clears the others of the same admin.

**Two gaps closed, both new behaviour:**
1. **Signing in as another admin now tells the other tabs.** Before, a tab of admin A kept showing A's data after admin B signed in in the same browser (the cookie is shared), and its next read came back as B's. The sign-in now broadcasts, and those tabs clear and go to sign-in.
2. **A refused read re-reads who the operator is** (the open item from B4). A 403 clears the cache and reads the layout again (new level, new capabilities), at most once in 30 s so a page refused for good cannot loop. A promotion is noticed on the next full page load.

## Checks

| Check | Result |
|---|---|
| Tests, every workspace | 5,227 of 5,227 pass (5,065 `node:test` and 162 Jest), after the last source edit (was 5,215) |
| Type check, all workspaces | all 27 pass |
| Lint | seller portal: clean. **The admin console has no lint script** (its type check covers it) |
| Guards | all 7 pass |
| Builds (production) | admin console and seller portal pass |
| Browser, 24 admin pages, both backends running (seller backend, admin backend) | content shown, nothing still loading, no alert, console clean, **no failed data call**, no error state because a backend was missing |
| Browser, the 4 sign-in pages | load, console clean |
| Browser, cache hit | Sellers kept on return within a minute (0 reads); Stores read once on its first visit |
| Browser, tab focus | Orders: 1 read. Settings, Appearance, Platform banner, Commission: 0 |
| Browser, money screen | after 10 s the Commission rates showed 0 old rows and a skeleton while the new answer was held 2 s |
| Browser, sign-out with two tabs | this tab: cache 0, on sign-in. Other tab: on sign-in, its memory gone |
| Browser, second admin | the new cache holds only the second admin's id, nothing left over (Sellers is read fresh); when the first admin signs in again through the form, the second admin's open tab is cleared and sent on |
| Seller clearing proof (V-05) again, with Inbox and Support moved | 24 of 24 |

**Saves, each followed by "what was cached before is read again":**
- Platform banner: saved text stored and shown; Sellers (cached before) read again.
- Commission default rate: 4 to 6, stored; Stores (cached before) read again.
- Store suspend, then restore: status changes, its page and the Stores list show it; the list is read again.

All three were put back. The page sweep marked **/sync** as a failure on one run: the page text contains "events that could not be delivered", which my text check took for an error. The page loads with no alert, no failed call, clean console.

## Tests

**New (12):** `layer-admin.test.ts` (11 tests: every read names a kind, the table has them, money is strict, focus set, forms fresh and never refreshed, every writer drops the cache, one cache per admin and level, sign-in announce, refused read re-reads, no hand-written keys) and one in `layer-rest.test.ts` for Inbox and Support.

**Changed existing test (1):** `layer-rest.test.ts`: the list of pages that refresh on focus went from five to seven (Inbox and Support added).

## Throwaway database

A second admin account was created for the sign-in proof (`b5-second@admin.test`). The banner text, the default commission rate (4) and the store's status (active) were changed and put back. The Sellers list and the platform are otherwise as before.

## Open

- **Decisions for you:** (1) The forms in the console read fresh each time they open. The platform banner carries a revision, so it could be cached; I kept every form the same. (2) The console has no equivalent of the seller's session stamp; a level change is noticed by the first refused read, a promotion on the next full load.
- **D4** (refuse an order when the total changed) is built in B6.
- **Not proven in a browser:** the 403 re-read (needs a level change under an open tab). It is covered by a source test only.
