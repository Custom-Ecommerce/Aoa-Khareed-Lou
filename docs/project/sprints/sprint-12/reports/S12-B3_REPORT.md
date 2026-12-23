# S12-B3: Seller portal lists and detail pages

Date 2026-12-20. Branch `sprint-12-caching`. No backend or storefront source changed.

## Gate V-05: nothing cached survives (done first)

Production build, one browser, two stores, two roles (owner in one, manager in the other), 24 checks, all pass.

| Event | Cache afterwards |
|---|---|
| Switch store, and switch back | empty; the first store is read again |
| Leave for All stores | empty |
| Role changed (manager to support) while signed in | empty; the screen redraws as support |
| Sign-out, with a second tab on the other store | empty in both tabs, both on the sign-in page; Back stays signed out |
| Another account signs in from a second tab | empty on the first tab's next request; it then says "No access to this store" |

**Gaps found by reading the code, fixed before any page moved:**

1. Sign-out did not reach other tabs.
2. A role change was not noticed while moving inside the portal (the server layout is not re-read), so the old role's cache stayed.
3. Another account signing in on the same browser left the first tab's cache in place.
4. "Sign out then sign in" on accept-invite told no other tab.

The fix: the portal's proxy adds a header `x-mz-session` (user id and role) to its answers; a different value clears the cache and re-reads the layout.
Sign-out is broadcast to every tab. A provider that goes away clears its cache. No response body changed, and the backend is untouched.

**One limit:** 2 and 3 are noticed on the next request. A list still inside its stale time can show for the moment before that answer arrives. The backend
refuses any action the new role may not take, as before.

## What moved onto the layer

Home, orders, order detail, products, product editor (and its categories), customers, customer detail, inventory stock history (the inventory list already was),
and the order page's two side panels.

- **Home, Orders and Products were server-rendered; this replaces decision D3** (your B3 list names them). `page.tsx` still checks the session and role and draws
  the header and filters; the figures and rows are read in the browser. Two portal routes are new: `/api/dashboard/home` (the same reads the page made, in one
  request) and `/api/dashboard/orders`.
- **Tab-focus refresh:** on for the orders, products and customers lists. Off everywhere else, including Home (a dashboard, not a list).
- **Failed reads:** loading state during the three tries, then a message with "Try again". A 4xx shows at once after one try.
- **Saves:** every write on these pages goes through `useStoreFetch`, which drops the store's cache; the page that saved reads again. A half-typed note survives a tab focus.
- Customer detail has its own kind (`customerDetail`): read afresh on every opening, because it holds a form.

## What a user notices

- Home, Orders and Products now open with a skeleton and then fill in, where they used to arrive complete. That is the price of moving them.
- From the code, not measured: each first view of those three costs one extra session check in the backend, because the page and the data route both check.
- Home of a live store no longer asks for the go-live readiness it never showed.

## Checks

| Check | Result |
|---|---|
| Tests, every workspace | 5,205 of 5,205 pass (5,043 `node:test` and 162 Jest), after the last source edit |
| Type check, all workspaces | all 27 pass |
| Lint (seller portal; the admin console has no lint script) | clean |
| Guards | all 7 pass |
| Production builds | seller portal and admin console pass |
| Browser, cache clearing (seller) | 24 of 24 |
| Browser, moved pages: console, focus, 503, 4xx, saves | all pass |
| Browser, 12 main pages and the B2 cache flows | console clean, all pass |
| Browser, admin sign-out with two tabs | all pass |

After the seller portal's browser runs, one line of source changed: the message for a network failure went back to "Could not reach the server. Please try again."
Tests, type check and lint ran after it; the portal build and browser runs did not repeat.

**New tests:** 6 in `web-query` (clearing and focus refresh), 3 for the session header and 9 for the moved pages in the seller portal.

**Changed existing tests (3), each still asserting the same thing at the new place:** categories retry (`catalogue-wave2`), customer not found on 404 or 400
(`portal-wave3`), the Home table on a phone (`role-access`, now reads `HomeView.tsx`).

**Added:** `react-test-renderer` (a dev dependency of `web-query`).

## Open

- **D4** (refuse an order when the total changed) is still unanswered; not built.
- **Admin (B5):** a change of an admin's level is not noticed until a reload. The admin proxy does not stamp its answers yet.
- **B4:** the account and subscription screens still write and read with plain `fetch`.
- The sidebar still reads the unread message count on every page change.
- The throwaway database now has one extra membership (the example seller as manager of a second example store), added for the role check.
