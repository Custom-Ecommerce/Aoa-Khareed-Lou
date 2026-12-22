# S12-B4: Seller portal, the rest

Date 2026-12-22. Branch `sprint-12-caching`, on top of `342dd02`. No backend or storefront source changed.

## What moved onto the layer

| Page | Kind | Notes |
|---|---|---|
| Analytics | analytics | The key holds the store, the user and the period: 7, 30 and 90 days are cached apart |
| Earnings (and the commission rates) | earnings, commission | Key holds period, range, page and type |
| Abandoned carts | carts | Tab-focus refresh ON |
| API keys, Blocklist, Team (staff) | apiKeys, blocklist, team | Forms on the page: no focus refresh |
| Blog list, Blog editor | articles, articleDetail | Editor is read fresh each time it opens |
| Pages list, Page editor | pages, pageDetail | List: focus refresh ON. Editor fresh |
| Broadcast | broadcast, customers | First page of each list cached; "Show more" asks for the next page once |
| Referrals, Returns, Reviews | referrals, returns, reviews | After a reply or an action the list is read again |
| Domain | domain | Each write is followed by a new read |
| Store settings (every tab) | storeSettings | Read fresh on open (see decision 1) |
| Online store (themes, appearance, fonts, featured products, overview) | storeSettings, themes, pages, readiness, products | The draft starts once from the settings; a later read cannot replace what is typed |
| Account (profile, notification switches) | account | Fresh on open; its saves now clear the cache |
| Billing, Plan banner, Subscription section | subscription, plans | Its "I paid" and plan saves now clear the cache |
| Discounts, Categories, Inventory | discounts, categories, inventory | Named explicitly instead of guessed from the URL |
| Onboarding checklist | readiness | |

**Tab-focus refresh is ON for five lists only:** Orders, Products, Customers (B3), Abandoned carts and Pages. It is OFF on every other page. A test lists the exact files that may switch it on.

**The old cache is gone.** `dashboard-data-context.tsx` was deleted in B2. Now also gone: the `useDashboardFetch` alias and `lib/query/kind-of-url.ts` (it guessed the kind from the URL). Nothing in `app/`, `components/` or `lib/` mentions either; a test checks it.

## Decisions I took (tell me if you disagree)

1. **Form pages read fresh each time they open** (`storeSettings`, `account`, `articleDetail`, `pageDetail`, `readiness` are "live"). Your table says settings are kept longer, but a settings save sends a whole group and carries **no revision**: a copy up to 5 minutes old could be saved over a change made on another device. The cost is that Settings, Online store and Account are never served from the cache. The read-only lists they use (themes, plans, pages) are cached.
2. **Not moved, still read straight (never cached, so never stale):** the notification bell and the message count (a poll every 60 s), Inbox, Support, the Media library and picker, POS (all of it), receipts, order print, product import and every CSV download. None is in your list. Say so if you want the Media library, Inbox and Support moved too (a small follow-up).
3. **Wording:** network failures read "Could not reach the server. Please try again." A 502 from the backend still says "Could not reach the backend" (that text is the backend proxy's own; I did not change it).

## Checks

| Check | Result |
|---|---|
| Tests, every workspace | 5,215 of 5,215 pass (5,053 `node:test` and 162 Jest), after the last source edit (was 5,205) |
| Type check, all workspaces | all 27 pass |
| Lint (seller portal; the admin console has no lint script) | clean |
| Guards | all 7 pass |
| Seller portal production build | passes. No source changed after it; the browser runs used this build |
| Browser, 19 pages loaded fresh | content shown, nothing still loading, no alert, console clean |
| Browser, tab focus | 1 re-read on Carts and Pages, 0 on the other 17 |
| Browser, 9 pages with a failing read | 503: loading state during 3 tries, then a message. 400: one try, at once |
| Browser, analytics key | 7 days has its own read; 30 days again within 10 s is not read again |
| Browser, saves clear the cache | settings, blocklist (add and remove) and account: each is one write, and Orders is read again afterwards. Saved values show when the page opens again; all put back |
| Browser, B2 and B3 checks | all pass again, console clean |

## Gate V-05 again, after the new pages moved

Same production build, two stores, two roles, one browser, the cache filled with Analytics this time: **24 of 24 pass** (store switch, leaving for All stores, role change, sign-out with a second tab, Back after sign-out, another account signing in). The same limit as in B3: a role or account change is noticed on the next request.

One failure showed up on the way and was **my check, not the portal**: on a tall page like Analytics my script scrolled the page before clicking "Log out", which closes the menu, so nothing was sent. The click no longer scrolls inside a menu.

## Tests

**New (10)** in `layer-rest.test.ts`: the kind each page names, the analytics key, the exact list of pages that refresh on focus, no refresh on form pages, live kinds, the Online store draft, nothing cached on POS or downloads, plain-fetch saves clear the cache, the wording, and no use of the old alias or cache. `query-kinds.test.ts` keeps its 2 tests, rewritten (below).

**Changed existing tests (2), same claim at the new place:**
- `pages-lib.test.ts`: the Pages list now reads with `useStoreQuery("pages", ...)` and `readPageList`, not `fetchPages(storeFetch)`. `fetchPages` and its test stay.
- `query-kinds.test.ts`: it tested `kindOfUrl`, which no longer exists. It now checks that the three pages name their kind and that the alias and old cache are gone.

## Data left in the throwaway database

The checks added and removed one blocked phone number, flipped a notification switch and the return window and put them back. An earlier run of the check left one blocked number; the last run removed it.

## Open

- **D4** (refuse an order when the total changed): still unanswered, not built.
- Decisions 1 and 2 above.
- Admin console (B5): an admin's level change is not noticed until a reload.
