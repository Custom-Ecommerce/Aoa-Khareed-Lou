# @markaz/web-query

The one client data layer of the seller portal and the admin console (TanStack Query 5). Memory only.

| File | What it holds |
|---|---|
| `src/stale.ts` | The stale-time table: every kind of data and how long it may be shown |
| `src/keys.ts` | The only key builder. Keys hold the user and store (admin: id and level); everything else is hashed |
| `src/client.ts` | Client defaults and the retry rule |
| `src/invalidate.ts` | What a write drops, in this tab and in other tabs (what is on screen is left alone) |
| `src/react.tsx` | `QueryProvider`, the session context and `useScopedQuery`. Import from `@markaz/web-query/react` |
| `src/session-check.ts` | The `x-mz-session` header: who an answer was made for, and in which role. Safe to import on the server |

Rules: any write through `useStoreFetch` (seller) or `useAdminMutation` (admin) drops the whole cache of that store or admin,
so pages keep no list of affected keys. A write made any other way calls `invalidateKinds`. POS and checkout are never cached.

When the cache is cleared: the signed-in user, store or role changes; the provider goes away; sign-out (`useSignedOut`, or
`announceSignedOut` where there is no provider), which also clears every other tab; a sign-in or sign-up as someone else in
another tab (`announceSignedIn`, which leaves the tabs of the same account alone); and an answer whose `x-mz-session` header
names another user or role (`useSessionCheck`). The last one needs a request to happen: until then a list still fresh can be shown.

Tab focus: `useScopedQuery(..., { refreshOnFocus: true })` for plain lists only, never for a screen with a form, editor or typed input.

A server-read first answer (S12-B7): `useScopedQuery(..., { seed: { data, readAt } })` starts a query from an answer the server already read for this very
document, so the page arrives with its content instead of an empty shape. It is used only when the cache has no entry for the key. For the page's own
first render the seed counts as fresh from that moment; a copy of a payload the browser replays later (the back button) keeps the age the server gave it
(`seedUpdatedAt`) and is read again at once. The seller portal reads on the server only for the document request itself (`apps/seller/frontend/lib/server-seed.ts`:
`Sec-Fetch-Dest: document`), never for a move between pages, which the cache answers.
