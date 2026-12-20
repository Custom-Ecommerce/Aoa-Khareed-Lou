# @markaz/web-query

The one client data layer of the seller portal and the admin console (TanStack Query 5). Memory only.

| File | What it holds |
|---|---|
| `src/stale.ts` | The stale-time table: every kind of data and how long it may be shown |
| `src/keys.ts` | The only key builder. Keys hold the user and store (admin: id and level); everything else is hashed |
| `src/client.ts` | Client defaults and the retry rule |
| `src/invalidate.ts` | What a write drops, in this tab and in other tabs (what is on screen is left alone) |
| `src/react.tsx` | `QueryProvider`, the session context and `useScopedQuery`. Import from `@markaz/web-query/react` |

Rules: any write through `useStoreFetch` (seller) or `useAdminMutation` (admin) drops the whole cache of that store or admin,
so pages keep no list of affected keys. A write made any other way calls `invalidateKinds`. POS and checkout are never cached.
