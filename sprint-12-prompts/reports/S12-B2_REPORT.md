# S12-B2: Foundation

Date 2026-12-19. Branch `sprint-12-caching`. No backend or storefront source changed. No B2 prompt file existed, so the scope is the B2 line of `00_CONTEXT.txt` and the design approved after B1 (D1 to D3 as recommended, 31 points). D4 was not answered and is not built.

## What changed

- **New package `packages/web-query`:** stale-time table, key factory, client and retry rule, what a write drops (this tab and others), `QueryProvider` with the session context (user, store, role), `useScopedQuery`. TanStack Query 5.108.4.
- **Seller portal:** one cache per user, store and role in the store layout. `useDashboardFetch` keeps its interface and runs on it (`useStoreQuery(kind, url)` for B3). Any write through `useStoreFetch` drops the store's cache. Refresh button and sign-out updated. The home-made `dashboard-data-context.tsx` is deleted.
- **Admin console:** one cache per admin and level. `useAdminFetch` runs on it and keeps nothing yet (B5 adds a kind per view). `useAdminMutation` drops the cache. Sign-out clears it.
- README for the package and one row in the root README.

## What a user notices

- **Inventory is read on every visit.** The 5-minute stale stock found in B1 is gone.
- Categories are kept 5 minutes and discounts 10 seconds, and any write in the store drops both.
- A read that fails with a server error or no connection is tried twice more, so the error message appears about 3 seconds later than before.
- The admin console behaves as before.

## Changes from the B1 design

1. **No per-mutation list of affected keys.** Any write drops the whole cache of that store or admin. It cannot be forgotten; the price is some extra reads after a write. `useStoreMutation` was not needed.
2. **Nothing on screen is re-read by itself** (no refetch on window focus or reconnect, and another tab's write leaves the open screen alone). The screens hold forms and typed counts and show a loading state while they read, so a background read would throw typing away. A second tab gets fresh data when it next opens the page or presses refresh. B3 and B5 can switch this on for plain lists. This matters for gate V-03.
3. The role is not part of the key; a role change replaces the cache.

## Checks

| Check | Result |
|---|---|
| Tests, every workspace | 5,186 of 5,187 pass. The one failure is `brand-rename.test.ts` in the seller backend: the same untracked `00_CONTEXT.txt` line as `check:brand` below. A clean checkout does not have that file |
| New tests | 10 in `web-query`, 2 in the seller portal. No existing test changed |
| Type check | all 27 workspaces pass |
| Lint (seller portal, the portal that has it) | clean |
| Guards | 6 pass. `check:brand` fails here only on the untracked `sprint-12-prompts/00_CONTEXT.txt` (old name on line 5); no tracked file is flagged |
| Production build | seller portal and admin console. The other three apps have no source change and were not rebuilt |

**Browser, production build, seller portal** (12 pages): no application or hydration error in the console. The only errors were product images refused, because the local image server was not started.

| Behaviour | Seen |
|---|---|
| Return to Inventory | read again |
| Return to Categories | not read; the Refresh button reads it |
| Discounts within 10 s / after 11 s | not read / both lists read |
| Save a stock count, then open Categories | read again |
| Save in a second tab, then open Categories in the first | read again |

The stock count used for this was put back to what it was.

**Admin console** (12 pages): no application or hydration error. Orders, products, support, seller plans and traffic answered 503 because they read through the seller backend, which is not part of the admin server set; they end on their error message after three tries. So those lists were not seen with data. Sign-out works.

**Not checked in a browser:** the storefront (no code of it changed), seller sign-out, a role change.

## For later batches

- Writes that skip the two shared paths do not drop the cache: raw `fetch` in the seller portal (account, billing, onboarding) and, in admin, retention, sync retry, email retry and the support screens. Nothing they change is cached today. B3 to B5 must route them or call `invalidateKinds`.
- The strict "never an old figure" rule works in the hooks only; server pages are unchanged.

## Open questions

- **D4** from B1 (refuse an order whose total changed) is still open.
- Is change 2 above acceptable for V-03, or should lists refresh when a tab gets focus? (Recommended: switch it on per list in B3 and B5.)
