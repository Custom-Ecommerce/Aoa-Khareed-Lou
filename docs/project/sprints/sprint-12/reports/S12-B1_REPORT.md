# S12-B1: Measure and design (read-only)

Date 2026-12-19. Branch `sprint-12-caching` from `main` at 018af20 (PR #9 is in). No application file changed, no dependency added.

## 0. Headline findings

1. **`useStoreFetch` is not a data hook, so a wrapper cannot cache behind it.** It returns a plain `fetch` with `x-store-id` added. 59 seller files call it, for reads and writes, and each holds its own `useState` + `useEffect`. The real data hook, `useDashboardFetch`, is used by 3 files only. Owner decision 2 ("caller files do not change shape") holds for those 3 and nearly holds for the admin console; it does not hold for the rest of the seller portal (decision D1).
2. **The seller portal already shows stale stock today.** `useDashboardFetch` keeps answers for 5 minutes and a return visit does not refetch. Inventory, Categories and Discounts can be 5 minutes old after a counter sale, an online order or a product edit (reproduced for Inventory and Categories, Part C). The Inventory page saves absolute counts, so an old figure can become a wrong stock number (B7).
3. **The storefront cannot meet "60 s worst case" by changing numbers.** Catalog reads are kept 600 s and the store record 300 s. Next.js time-based revalidation also serves the old copy once after the window ends and refreshes behind it, so a quiet store can show data far older than the window when a purge fails.
4. **The purge side is much better than the plan assumed.** Every seller-backend write that changes a store page already purges. The gaps are 4 platform-level admin routes (B6 below).
5. **A client cache does not change a first page load**, and 3 of the 10 pages (seller Home, Orders, Products) are server components that no hook touches. Speed gains show on in-app navigation, so Part C measures that too.

## Part A. How data is fetched today

Paths are under each app's `app/`. "S/" = `(dashboard)/s/[storeId]/`. "Cache" = the home-made `dashboard-data-context`.

### A0. What every seller store page does besides its own data

| Where | Calls | Shape | How often |
|---|---|---|---|
| Server, layouts | `/api/users/me` → `/api/workspace` → `/api/stores/:id?depth=1` | waterfall of 3 (the first two memoised per render) | hard load; `users/me` + `workspace` again for every server page navigated to |
| Server, root layout | `/api/storefront/v1/platform-theme` | 1 | hard load |
| Client, `AlertBell` | `alerts/unread-count` | 1 | mount, then every 60 s |
| Client, `DashboardSidebar` | `contactMessages?status=new&limit=1` | 1 | **every pathname change**, then every 60 s |

### A1. Seller portal (51 pages)

| Page | Own calls | Parallel / waterfall | Repeats and navigation | Cache |
|---|---|---|---|---|
| S/ (Home, server) | `orders?limit=1` x3 (all, today, month), `orders` delivered since 1st (limit 1000), recent orders, low stock, products count, abandoned carts, contact messages, plan usage, readiness (not live only) | parallel, after the layout chain | unread contact count read here and again by the sidebar; a live store also re-asks `readiness` from the browser (`initial` is null) | no |
| S/orders (server) | `orders?…` | 1 | every navigation and filter | no |
| S/orders/[id] | `orders/:id`, then `settings` + `customers/:key/addresses` | **waterfall** (2 levels) | refetch of the order after every action; `settings` on every order opened | no |
| S/products (server) | `products?…` | 1 | every navigation | no |
| S/analytics | `analytics?period=` | 1 | every visit and every period switch | no |
| S/inventory | `inventory?…`; `inventory/history` on open | 1 + on demand | **not refetched within 5 min** | yes |
| S/categories | `categories?limit=200` | 1 | not refetched within 5 min | yes |
| S/discounts | `discounts`, `discounts?archived=true` | parallel | not refetched within 5 min | yes |
| S/products/new | `categories?limit=200` | 1 | every visit | no |
| S/products/[id] | `products/:id`, then `categories` | **waterfall** | every visit | no |
| S/products/import | none (POST) | - | - | no |
| S/online-store | `settings`, `proxy/themes`, `storePages`; then per tab `readiness`, `products?featured=1`, `products?limit=1` | parallel, then **waterfall** | tabs refetch when reopened | no |
| S/store (settings) | `settings`; `proxy/themes` on Theme tab | 1 + on demand | every visit | no |
| S/customers | `customers?…`; `export` on click | 1 | every visit | no |
| S/customers/[key] | `customers/:key`, then `addresses` | **waterfall** | every visit | no |
| S/abandoned-carts | list per tab and page | 1 | every switch | no |
| S/returns | list per tab and page | 1 | every switch | no |
| S/reviews | `reviews?limit=100` | 1 | every filter | no |
| S/earnings | `earnings?…`, `commission` | parallel | every filter | no |
| S/billing | `subscription`, `plans`, `instructions`, `plan-usage` | parallel | every visit | no |
| S/account | `account/me`, `account/notification-prefs` | parallel | every visit | no |
| S/broadcast | history, customers | parallel | every page | no |
| S/team, S/api-keys, S/blocklist, S/referrals, S/domain | one list or record each | 1 | every visit and after each write | no |
| S/inbox | `contactMessages` list; detail on click | 1 + on demand | every visit | no |
| S/support, S/support/[id] | `tickets`, `tickets/:id` | 1 | every visit | no |
| S/support/new, S/blog/new, S/pages/new | none | - | - | no |
| S/blog, S/blog/[id], S/pages, S/pages/[id] | list or record | 1 | every visit | no |
| S/media | `proxy/media?page=` | 1 (usage on demand) | every visit | no |
| S/orders/print | `orders/print?ids=` | 1 | every visit | no |
| S/pos | `pos/context`; product search, shifts, sales | context then on demand | **never to be cached** | no |
| S/pos/receipts/[saleId] | receipt | 1 | every visit | no |
| `(dashboard)/page`, `stores`, `stores/new` (server) | `users/me`, `workspace` | waterfall of 2 | every visit | no |
| accept-invite | `team/invite`, `account/me` | parallel | once | no |
| signup | plans (server), `team/invite` | parallel | once | no |
| login, forgot-password, reset-password, verify-email, unsubscribe | POST only | - | - | no |

### A2. Admin console (27 pages)

Every dashboard page: the layout calls `/api/admin/me` on the server (`readSession` is **not** memoised, so Overview, Account and Users call it twice per render). Every view below uses `useAdminFetch` (28 files, 32 calls): no cache, refetch on every visit, filter change and after each write.

| Page | Calls | Shape |
|---|---|---|
| / (Overview) | `overview`, then `overview/traffic` (the card mounts only after the first answer) | **waterfall** |
| commission | rates (default view); history, payouts, payout history per tab; report and details on demand | 1 per tab |
| sellers | `sellers`, then `sellers/plans?ids=`; store limit on dialog | **waterfall** |
| stores, stores/[id], orders (+ order dialog), products, reviews, audit, referrals, subscriptions, subscription-payments, support, contact, users | one list or record each | 1 |
| sync | outbox, failed emails | parallel |
| settings, settings/appearance, platform-banner, site-content, site-content/[key] | one record each | 1 |
| retention | POST only | - |
| account | server session only | - |
| login, forgot-password, reset-password, accept-invite | POST only | - |

### A3. Storefront

All reads are server-side. `cart` and `checkout` are client screens that price through the same-origin BFF.

| Read | Tags | Kept for |
|---|---|---|
| Store by slug / handle / domain (every store page) | `store-resolve:<key>` or `domain-resolve:<host>` | 300 s |
| Product lists (`/products?page=&limit=48`) | `store:<id>:products`, `:static` | 600 s (search 60 s) |
| Categories | `:categories`, `:products`, `:static` | 600 s |
| One product | `:product:<slug>`, `:settings`, `:products`, `:static` | 600 s |
| Product reviews | `:product:<slug>` | 600 s |
| Articles, static pages, footer links | `:static` | 600 s |
| Platform banner | none: in-process copy, stale-while-revalidate, up to 6 h stale | 60 s fresh |
| Marketing: site content, platform theme, plans, card availability | `site-content*`, `platform-theme`, `public-plans`, `platform-payments` | 60 s |
| Cart quote, order, order lookup/track, returns, reviews submit | none (`no-store`) | never |

| Page | Data reads | Shape |
|---|---|---|
| Store home | store → categories + products + 3 articles; layout: footer pages, articles, banner (+ chrome for some themes) | product pages of 48 are read **one after another** (up to 5) |
| Product | store → product → reviews | **waterfall** |
| Collection | store → categories + whole catalogue, then filtered in memory | same sequential paging |
| Cart, checkout | store; then `cart/quote` from the browser | quote always fresh |

### A4. Counts and the migration each pattern needs

| Pattern | Seller | Admin | Migration |
|---|---|---|---|
| `useDashboardFetch` | 3 files, 4 calls | - | Same interface, Query inside. No caller change |
| `useAdminFetch` | - | 28 files, 32 calls | It has no key (a closure plus deps), so caching needs one extra `key` argument per call. Without it two views with equal deps would collide |
| `useStoreFetch` | 59 files, 71 calls of the hook | - | Transport only. Reads move to `useStoreQuery`, writes to `useStoreMutation`: about 41 files with reads (POS excluded) |
| `useDashboardData` | 2 files (`use-dashboard-fetch`, `RefreshButton`) | - | Delete the context; `RefreshButton` invalidates the store's queries |
| raw `fetch(` | 24 files, 36 calls (15 client files) | 7 files, 8 calls | Auth forms stay. `account` and `SubscriptionSection` reads move. Server reads stay |
| `useEffect` | 71 files, 114 calls | 23 files | Only the data ones go (19 seller files have a fetch directly inside one; more call a `load()`) |
| Server-component reads | Home, Orders, Products, layouts | layouts | Stay server-side (decision D3) |

The plan's "63 files" matches the files that mention either hook.

## Part B. Mutations, purge gaps, money

### B5. Invalidation table

Key kinds in **bold** are money or stock.

Seller portal:

| Mutation | Must invalidate |
|---|---|
| Order status, tracking, cancel, payment, notes, confirmation | **order detail**, **order lists and counts**, **home tiles**, **analytics**, **earnings**, **commission**, customer list and detail, alerts. Cancel also **inventory, products, POS search** |
| POS sale, void, refund, shift (POS itself uncached) | **orders**, **inventory**, **products**, **analytics**, **earnings**, **home**, customers |
| Return approve, reject, receive, refund | returns list, **order detail**, **order lists**, **earnings**, **home**; receive also **inventory, products** |
| Product create, edit, delete, restore, duplicate, publish, unpublish, import, featured | **product lists (all tabs, trash)**, **product detail**, **inventory**, categories, **home counts**, plan usage, readiness, featured list, media usage |
| Inventory adjust, variant edit | **inventory + history**, **product list and detail**, **home low stock** |
| Category create, edit, move, delete | categories, **product lists and detail**, product form options |
| Discount create, edit, archive | discounts (active and archived) |
| Store settings, payment settings, theme, look, content, branding | settings, store record (the layout needs `router.refresh()`), readiness, online store, WhatsApp template |
| Go live | readiness, store record, home |
| Domain connect, verify, disconnect, redirect | domain, store record, readiness |
| Media upload, rename, delete | media list, usage |
| Page, article create, edit, delete, from template | that list and record, online store page list |
| Review reply, edit | reviews, product detail |
| Team invite, role, disable, enable, remove, resend | team; own role change → clear all |
| Blocklist add, remove (also from customer page) | blocklist, customer detail |
| Customer note | customer detail |
| Abandoned cart contacted, remove | carts, **home** |
| Broadcast send | broadcast history |
| Inbox read, close, reply | inbox, unread count, home |
| Ticket create, reply, close | ticket list and record |
| Alert read, read all | unread count, alert list |
| Subscription claim, cancel, downgrade, payment request | subscription, plans, plan usage |
| API key create, revoke | api keys |
| Account name, email, password, prefs, sessions | account, session context |
| Create store | workspace (server: `router.refresh()`) |
| Sign in, sign out, accept invite, store switch | **clear everything** |
| Manager PIN, preview token, broadcast preview | nothing |

Admin console:

| Mutation | Must invalidate |
|---|---|
| Store status | store detail, stores list, overview, audit, sync outbox |
| Seller status, store limit | sellers, seller plans, stores, overview, audit |
| Product takedown, restore, delete, permanent delete | products, overview, audit |
| Review hide, unhide | reviews, audit |
| Commission default or store rate | rates, history, store detail, **commission report**, audit |
| Payout create, finish, void | **balances, payout history, report, store detail, overview**, audit |
| Subscription payment confirm, reject, void | **payments**, seller plans, overview, audit |
| Plan create, update, archive | plans, seller plans, audit (and the pricing page, see B6) |
| Settings, platform banner, appearance, site content | that record, audit |
| Admin user invite, level, disable, enable | users, audit; own level → clear all |
| Sync retry, email retry, retention run | outbox or failed emails or retention, overview, audit |
| Ticket reply, status | tickets list and record |
| Sign in, sign out, password flows | **clear everything** |

### B6. Storefront purge gap list

**Purged today** (all through `lib/revalidate.ts`, after the response):

| Seller-backend write | Tags |
|---|---|
| Product create, edit, delete, restore, publish, unpublish, import, price, stock, inventory adjust, admin moderation, review publish/reply/hide | `:product:<slug>`, `:products`, `:categories` |
| Stock taken or given back: online order, POS sale/void/refund, cancel (also card expiry and rejected confirmation), return received | same, only when shoppers see a difference (sold out, or "only N left" at 5 or fewer). Counts above 5 are never sent to the browser, so this is correct |
| Category create, edit, delete | `:categories`, `:products` |
| Settings, theme, look, content, fonts, tax, delivery, branding, go-live, domain connect/verify/disconnect | `:settings`, `:static`, `store-resolve:<slug and handle>`, `domain-resolve:<host, old and new>` |
| Published page or article create, edit, delete | as above |
| Admin store status (synced to the seller) | as above (the admin outbox runs on a 1-minute cron) |
| Admin site content publish/unpublish, platform appearance | `site-content*`, `platform-theme` |

The slug cannot change after creation. Draft-only writes (duplicate, page from template, demo data), media rename, discounts and account suspension change nothing a shopper sees.

**No purge (4):**

| Route (admin backend) | Shows where | Today's bound |
|---|---|---|
| `PUT /api/admin/storefront-banner` | every store page | 60 s copy, served stale once after that |
| `POST /api/admin/subscription-plans` | pricing and marketing pages | 60 s, stale once |
| `PATCH /api/admin/subscription-plans/[id]` | same | same |
| `POST /api/admin/subscription-plans/[id]/archive` | same | same |

`public-plans` and `platform-payments` are also missing from `ALLOWED_TAG_PATTERNS`, so they cannot be purged at all (card availability is an environment switch, so it has no write route). With `STOREFRONT_URL` or `REVALIDATE_SECRET` unset every purge is silently skipped (CO-53).

### B7. Money and stock safety

- **The order endpoint re-reads price and stock on the server: yes.** `placeOrder` prices from `Product.find` at that moment (no client price is on the wire), checks stock, then takes it with one conditional write per line (`stockQuantity >= qty`). Store status, COD/card availability and the blocklist are read fresh too. POS does the same.
- The cart quote is `no-store`, and Place order is off until the server has priced the cart for the typed city.
- A cached page can show an old price or "in stock". It cannot cause an order at the old price or for stock that is gone.
- **One gap, not caused by caching:** the order carries no "total I was shown". If the price changes between the quote and the click, the shopper is charged the new price without being told. See decision D4.
- **Seller side, caused by caching today:** the Inventory page saves an absolute number (`setTo`). The server's compare-and-set protects against a sale that lands during the save, not against a figure that was already old on screen. A seller who sees 10 (really 8, two sold) and adds 5 new pieces types 15 and gets 15, not 13. With finding 2 the screen can be 5 minutes old, so B3 must refetch Inventory on every visit. The mobile stock count already refuses a changed product by revision; the web page does not.

## Part C. Baseline for the ten pages

Production builds, throwaway database (existing data, nothing seeded), store `bilal-basics` (theme Milli, 8 products, 48 orders). Median of 3 runs.

**First load** (empty HTTP cache, signed in)

| Page | Requests | Weight KB | TTFB ms | Main content ms | LCP ms | Browser API calls (repeated / waterfall) | Backend calls (repeated / waterfall, longest chain) |
|---|---|---|---|---|---|---|---|
| Seller Home | 49 | 450 | 232 | 401 | 456 | 3 (0 / 0) | 19 (4 / 18, 5) |
| Seller Orders | 56 | 507 | 109 | 538 | 356 | 2 (0 / 0) | 8 (2 / 7, 6) |
| Seller Order detail | 55 | 500 | 124 | 858 | 888 | 5 (0 / 2) | 13 (5 / 12, 7) |
| Seller Products | 62 | 456 | 106 | 531 | 404 | 2 (0 / 0) | 8 (2 / 7, 5) |
| Seller Analytics | 53 | 589 | 105 | 705 | 312 | 3 (0 / 0) | 9 (3 / 8, 5) |
| Admin Overview | 38 | 362 | 61 | 593 | 644 | 2 (0 / 1) | 4 (1 / 2, 3) |
| Admin Commission | 44 | 375 | 42 | 623 | 496 | 1 (0 / 0) | 2 (0 / 1, 2) |
| Store Home | 50 | 3486 | 56 | 148 | 680 | 1 (0 / 0) | 1 (0 / 0, 1) |
| Store Product | 48 | 2180 | 46 | 159 | 644 | 2 (1 / 0) | 3 (1 / 2, 2) |
| Store Collection | 46 | 1351 | 42 | 148 | 544 | 1 (0 / 0) | 1 (0 / 0, 1) |

**Return visit** (in-app: leave the page, come back). This is where a client cache can show.

| Page | Main content ms | Requests | Browser API calls | Backend calls |
|---|---|---|---|---|
| Seller Home | 245 | 3 | 2 | 16 |
| Seller Orders | 415 | 2 | 1 | 5 |
| Seller Order detail | 151 | 5 | 4 | 8 |
| Seller Products | 424 | 10 | 1 | 5 |
| Seller Analytics | 186 | 3 | 2 | 4 |
| Admin Overview | 113 | 3 | 2 | 3 |
| Admin Commission | 82 | 2 | 1 | 1 |
| Store Home | 72 | 6 | 0 | 0 |
| Store Product | 72 | 2 | 1 (view event) | 1 |
| Store Collection | 58 | 1 | 0 | 0 |

### What the numbers say

- **Every browser API call in the seller portal costs two backend calls:** the proxy asks `/api/users/me` first, then the real one. `users/me` runs up to 5 times in one page view. So each call a cache removes saves two.
- **Request counts are mostly not data:** JavaScript, images and Next link prefetches (4 to 22 per page). A data cache will not move "requests per page" much. Judge V-02 on API and backend calls.
- **Home, Orders and Products barely change if they stay server pages.** On a return visit their only browser call that a cache can drop is the sidebar's unread count (and, on Home, `readiness`).
- **Waste seen, cheap to fix in B3 to B5:** Home of a live store calls `readiness` from the browser though nothing needs it; the sidebar reads the unread count on every page change (on Home the server has just read it); Admin Overview calls `/api/admin/me` twice.
- **Waterfalls:** Order detail (order, then settings and addresses); Admin Overview (overview, then traffic).
- **The storefront is already fast** (content reads come from the Next cache after the warm-up). Its job in this sprint is freshness, not speed. Its weight is images.
- **Stale stock, reproduced:** on a return to Inventory or Categories within 5 minutes the portal made no data call at all.
- Overview's traffic call answered 503 in this setup because it is read from the seller backend, which is not running during the admin set. Keep it the same in B7.

### Method (repeat exactly in B7)

1. Machine: the owner's 8 GB Windows PC, Node 24.18.0, headless Edge 159 at 1366x900, no throttling. Times under about 100 ms apart are noise.
2. Build all five apps one at a time with `dev-throwaway.mjs <app> build`, then rebuild the storefront with `SITE_CONTENT_IMAGE_HOSTS=localhost`.
3. One set at a time. A counting proxy (appendix) listens on the backend's normal port and forwards to the backend started on another port:
   - portal: proxy 4001 to 4002; `dev-throwaway.mjs run apps/seller/backend pnpm exec next start --port 4002`; `seller-portal start`
   - storefront: the same proxy and backend; `storefront start` with `SITE_CONTENT_IMAGE_HOSTS=localhost` and `NODE_EXTRA_CA_CERTS=<repo>/verify/example-stores-cert/cert.pem`; `node scripts/serve-example-stores-media.mjs`
   - admin: proxy 4010 to 4011; `dev-throwaway.mjs run apps/admin/backend pnpm exec next start --port 4011`; `admin-frontend start`
4. Edge: `--headless=new --remote-debugging-port=9333 --ignore-certificate-errors`, its own profile folder. Run the appendix script with one config per set.
5. Accounts: the example-store owner of `bilal-basics` (from the example-store seed scripts); the admin owner made by `dev-throwaway.mjs make-admin`.
6. Each page: one warm-up load, then 3 loads in a new tab with the HTTP cache cleared; wait until nothing is in flight for 2.5 s (at most 30 s). Each figure is its own median.
7. Figures: requests = everything except `data:` URLs; weight = bytes on the wire; TTFB = navigation `responseStart`; main content = first moment the page's test below is true; browser API calls = fetch/XHR to `/api/` (not RSC); backend calls = proxy log lines in the window; repeated = same method and URL again; waterfall = started after another had finished.
8. Return visit: `next.router.push` to the "away" page, wait, push back, wait. Away: portal `/s/<store>/account`, admin `/account`, store `/cart`.

| Page | Path | Main content test |
|---|---|---|
| Seller Home | `/s/<store>` | `main` text includes "Recent orders" |
| Orders | `/s/<store>/orders` | `main a[href*="/orders/6"]` |
| Order detail | `/s/<store>/orders/6b1519c00324132ab4be6550` | `main` text includes "ORD-KPY44ATH" |
| Products | `/s/<store>/products` | `main a[href*="/products/6"]` |
| Analytics | `/s/<store>/analytics` | `main` text includes "From visit to order" |
| Admin Overview | `/` | `main time[datetime]` |
| Commission | `/commission` | `main a[href^="/stores/"]` |
| Store Home | `http://bilal-basics.localhost:3000/` | `.tenant-boundary a[href^="/products/"]` |
| Product | `/products/lace-underwire-bra` | `.tenant-boundary h1` includes "Lace" |
| Collection | `/collections/innerwear` | as Store Home |

`<store>` = `6b1a712d0324132ab4be56e7`.

## Part D. Design (not built)

### D10. Shared web query module

**Where:** a new small package `packages/web-query` (`@markaz/web-query`). Not inside `platform-kit`: that package is zod-only and imported by the three backends and the mobile apps, and putting React and TanStack Query there would carry them into server code. `mobile-kit` is React Native and persists to disk, so only the retry idea is reused. `@tanstack/react-query` at exactly 5.108.4.

```
client.ts      createWebQueryClient()
retry.ts       shouldRetry: a status below 500 is final; otherwise up to 2 retries
keys.ts        the only key factory
stale.ts       the one table below
invalidate.ts  invalidate(client, kinds); each mutation must name its kinds
session.tsx    SessionContext { user: {id, name, email}, store: {id, slug, status} | null, role }
provider.tsx   QueryProvider (one client per scope, held in useState)
```

**Defaults:** `retry: shouldRetry`, mutations `retry: false`, `refetchOnWindowFocus`, `refetchOnReconnect` and `refetchOnMount` on, memory only, no persister.

**Keys:** `['seller', userId, storeId, kind, ...parts]` and `['admin', adminId, level, kind, ...parts]`. `createKeys(scope)` is the only builder; pages never type a key. Invalidation matches the prefix up to `kind`. Free-text searches can hold a phone number or a name, and a customer key is derived from a phone, so `parts` takes a hash of those, never the text.

**Stale times:**

| Class | Kinds | staleTime | gcTime (kept after leaving) |
|---|---|---|---|
| live | order detail, inventory, product detail | 0 | 0 |
| money and stock | order lists and counts, product lists, earnings, commission, payouts, balances, analytics, returns, carts | 10 s | 10 s |
| lists | customers, reviews, articles, pages, media, team, blocklist, tickets, inbox, audit, sellers, stores | 60 s | 5 min |
| settings | settings, themes, plans, domain, categories, platform settings, site content | 5 min | 30 min |
| counters | unread alerts, unread messages | 60 s, polled | 5 min |
| never | POS, checkout, cart quote, preview tokens, exports, API key secrets | not through Query | - |

TanStack shows the cached copy while it refetches. That would flash old money, so for the first two classes `gcTime` equals `staleTime`: coming back later shows the skeleton, never yesterday's figure. The settings class needs every related mutation to invalidate, and focus refetch covers the second tab. For two tabs side by side, add a `BroadcastChannel` that carries kind names only.

**Sign-out, store switch, role change:** the provider is keyed `userId:storeId:role` (admin `adminId:level`), so a change makes a new empty client; `queryClient.clear()` also runs before the sign-out redirect and on any 401.

**Wrappers:**
- `useDashboardFetch(url)`: same return shape (`data, loading, error, errorCode, offline, refetch`), `useQuery` inside, the same redirects for the same error codes. The kind comes from one `kindOfUrl` table; an unknown URL falls in "live", so a forgotten entry is slow, not stale.
- `useStoreFetch()`: unchanged, still the transport. New `useStoreQuery(kind, url)` and `useStoreMutation({ invalidates })`.
- `useAdminFetch(fetcher, deps, kind)`: same return shape; the key is `kind` + `deps`.
- Optimistic updates only for toggles and notes.

### D11. Server and client pages together (Next 15, React 19)

- Server pages stay server components and keep `cache: "no-store"`. No Query there. After a mutation they are refreshed with `router.refresh()`. `experimental.staleTimes` stays off: it would reuse old RSC money.
- Client pages do no server prefetch today and will do none, so there is no `HydrationBoundary` and no double fetch. Where the server already hands down a value (`PlanBanner`, `OnboardingChecklist`) it becomes `initialData` with the server's timestamp.
- CO-222 (one unreproduced hydration error on a Milli page): the cache is memory-only and empty on the server and on the first client render, so server and client markup stay the same as today. The storefront gets no TanStack Query and no change to its markup. After each batch: production build, main pages, console read.

### D12. Storefront

- **Tags:** keep the current set. Per store `:static :settings :categories :products`, per product `:product:<slug>`; theme config and settings live in the store record, so `store-resolve`, `domain-resolve`, `:settings` and `:static` cover them. Add `public-plans` to the allowed tags.
- **Who purges what:** as in B6, plus the 3 plan routes purge `public-plans`. The banner is an in-process copy a tag cannot reach: give it a 30 s fresh time and a 60 s hard maximum instead of 6 h.
- **The 60 s worst case:** lower numbers are not enough (finding 3). Add a time window to the cached request's key (a header such as `x-mz-window: floor(now / 60 s)`), so a copy from an older window is a miss and is fetched before the page renders. Tags still purge at once. Cost: at most one blocking backend read per URL per minute, and more cache entries (B6 batch checks disk growth). Proof in B6: a production build, a price changed with no purge, a request after 61 s shows the new price.
- **Headers and CDN:** store pages read cookies and headers (preview, colour mode, banner closed) and are per host, so they stay `private, no-store`; no CDN caching of HTML. `sitemap.xml` and `robots.txt` are `s-maxage=300, stale-while-revalidate=600`; they list products, so lower to 60 and confirm. Images keep long caching on their versioned addresses; any CDN rule must vary by host.
- **Sold-out from a cached page:** unchanged and already safe (B7): quote says out of stock, the order's conditional write refuses.

### D13. Risks and estimate

| Risk | Handling |
|---|---|
| A forgotten invalidation leaves a stale list | `invalidates` is required by type; a test walks every mutation against the B5 table |
| Old money flashes from the client cache | `gcTime = staleTime` for money classes |
| 60 s bound still not held | window key, proven by test in B6 |
| Editing ~41 seller files with no component tests | small batches, browser checks per batch, B8 gates |
| Personal data in keys | hash in the factory, test for it |
| New workspace package: lockfile, `transpilePackages`, CI and deploy | B2 does it first and builds all apps |
| V-02 shows little on first load | agree now that in-app navigation counts (finding 5) |
| 8 GB machine, under 1 GB free during this batch | one server set, builds one at a time |
| Plan says Node 22; this PC has Node 24.18 | note only; CI decides |

**Estimate: 31 points, not 20.** B2 5, B3 8, B4 5, B5 5, B6 3, B7 2, B8 3. The difference is mostly finding 1. Keeping to 20 would mean moving only `useDashboardFetch` and the admin console and leaving the seller portal's 59 `useStoreFetch` files as they are, which drops decision 2's "all pages".

## Decisions needed from the owner

- **D1.** May the ~41 seller files that read through `useStoreFetch` be edited to use `useStoreQuery`? (Recommended. The alternative, caching inside `fetch`, would serve old answers right after a save.)
- **D2.** For money and stock, is "skeleton, never an old figure" right? (Recommended. It means those pages get little faster.)
- **D3.** Keep Home, Orders and Products server-rendered? (Recommended: less risk. The price: their numbers in V-02 improve only by the sidebar and readiness calls.)
- **D4.** Should the order be refused when the total differs from the one shown? (Separate story; it adds a new refusal to the order endpoint.)

## Appendix: measuring scripts (no secrets; the configs hold the test logins and are not included)

`count-proxy.mjs`

```js
// Counts server-to-backend calls: listens on the port the front ends call and forwards to the real backend.
// Logs time, method, path and duration only (no headers, no bodies). node count-proxy.mjs <logfile> 4001:4002 [4010:4011]
import { createServer, request } from "node:http";
import { appendFileSync } from "node:fs";

const [log, ...pairs] = process.argv.slice(2);
for (const pair of pairs) {
  const [listen, target] = pair.split(":").map(Number);
  const server = createServer((req, res) => {
    const start = Date.now();
    const url = new URL(req.url, "http://x");
    for (const key of ["t", "token", "phone", "email"]) if (url.searchParams.has(key)) url.searchParams.set(key, "x");
    const done = (status) => appendFileSync(log, JSON.stringify({ port: listen, start, end: Date.now(), method: req.method, path: url.pathname + url.search, status }) + "\n");
    const up = request({ host: "127.0.0.1", port: target, method: req.method, path: req.url, headers: req.headers }, (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
      answer.on("end", () => done(answer.statusCode));
    });
    up.on("error", () => {
      res.statusCode = 502;
      res.end();
      done(502);
    });
    req.pipe(up);
  });
  // Both loopback families, like the real server.
  server.listen(listen, () => console.log("proxy " + listen + " -> " + target));
}
```

`measure.mjs`

```js
// Sprint 12 baseline. node measure.mjs <config.json> <out.json>
// Needs headless Edge already listening on 9333. Each page: one warm-up load, then 3 runs with an empty HTTP cache. The median of each figure is reported.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [configPath, outPath] = process.argv.slice(2);
const config = JSON.parse(readFileSync(configPath, "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IDLE_MS = 2500;
const CAP_MS = 30000;

async function connect() {
  const target = await (await fetch("http://127.0.0.1:9333/json/new?about:blank", { method: "PUT" })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    } else if (d.method) for (const l of listeners) l(d);
  };
  const send = (method, params = {}) =>
    new Promise((res) => {
      const i = ++id;
      pending.set(i, (d) => res(d.result ?? { error: d.error }));
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
  const close = async () => {
    await fetch("http://127.0.0.1:9333/json/close/" + target.id);
    ws.close();
  };
  return { send, evaluate, listeners, close };
}

/** Records every request from now on; idle() waits until nothing has been in flight for IDLE_MS. */
function recorder(page) {
  const requests = new Map();
  let last = Date.now();
  const listener = ({ method, params }) => {
    if (method === "Network.requestWillBeSent") {
      if (params.request.url.startsWith("data:")) return;
      last = Date.now();
      const headers = Object.fromEntries(Object.entries(params.request.headers).map(([k, v]) => [k.toLowerCase(), v]));
      requests.set(params.requestId, {
        url: params.request.url, method: params.request.method, type: params.type, start: params.timestamp, end: null, bytes: 0, status: 0,
        prefetch: headers["next-router-prefetch"] !== undefined, rsc: headers["rsc"] !== undefined,
      });
    } else if (method === "Network.responseReceived") {
      const r = requests.get(params.requestId);
      if (r) { r.status = params.response.status; r.type = params.type; }
    } else if (method === "Network.loadingFinished" || method === "Network.loadingFailed") {
      const r = requests.get(params.requestId);
      if (r) { r.end = params.timestamp; r.bytes = params.encodedDataLength ?? 0; r.failed = method === "Network.loadingFailed"; last = Date.now(); }
    }
  };
  page.listeners.push(listener);
  return {
    async idle() {
      const began = Date.now();
      for (;;) {
        const inflight = [...requests.values()].filter((r) => r.end === null).length;
        if ((inflight === 0 && Date.now() - last > IDLE_MS) || Date.now() - began > CAP_MS) return;
        await sleep(100);
      }
    },
    stop() {
      page.listeners.splice(page.listeners.indexOf(listener), 1);
      return [...requests.values()];
    },
  };
}

/** How many calls, how many repeated, how many started only after another had finished, and the longest such chain. */
function shape(calls, key) {
  const sorted = [...calls].sort((a, b) => a.start - b.start);
  const seen = new Map();
  for (const c of sorted) seen.set(key(c), (seen.get(key(c)) ?? 0) + 1);
  let sequential = 0;
  const depth = [];
  sorted.forEach((c, i) => {
    let d = 1;
    for (let j = 0; j < i; j += 1) if (sorted[j].end !== null && sorted[j].end <= c.start) d = Math.max(d, depth[j] + 1);
    depth.push(d);
    if (d > 1) sequential += 1;
  });
  return { calls: sorted.length, repeated: [...seen.values()].reduce((n, v) => n + v - 1, 0), sequential, chain: depth.length ? Math.max(...depth) : 0 };
}

const serverCalls = (from, to) =>
  !existsSync(config.proxyLog) ? [] : readFileSync(config.proxyLog, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((c) => c.start >= from && c.start <= to);

const short = (url) => url.replace(/^https?:\/\/[^/]+/, "").replace(/_rsc=[^&]+/, "_rsc").slice(0, 140);

function figures(records, from, to) {
  const api = records.filter((r) => (r.type === "Fetch" || r.type === "XHR") && !r.rsc && /\/api\//.test(r.url));
  const rsc = records.filter((r) => r.rsc);
  const server = serverCalls(from, to);
  return {
    requests: records.length,
    bytes: records.reduce((n, r) => n + r.bytes, 0),
    api: shape(api, (r) => r.method + " " + r.url),
    rsc: rsc.length,
    prefetch: rsc.filter((r) => r.prefetch).length,
    server: shape(server, (r) => r.port + " " + r.method + " " + r.path),
    apiList: api.map((r) => r.method + " " + short(r.url)),
    serverList: server.sort((a, b) => a.start - b.start).map((r) => r.method + " " + r.path.slice(0, 140) + " " + (r.end - r.start) + "ms " + r.status),
    failed: records.filter((r) => r.status >= 400).map((r) => r.status + " " + short(r.url)),
  };
}

// Set before any page script: the first moment the page's own "main content" test is true, and the largest contentful paint.
const probe = (ready) => `
  window.__ready = null; window.__lcp = null;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  const test = () => { try { if (window.__ready === null && (${ready})) window.__ready = performance.now(); } catch {} };
  new MutationObserver(test).observe(document, { subtree: true, childList: true, characterData: true });
  const tick = () => { test(); if (window.__ready === null) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
`;

async function hardLoad(spec) {
  const page = await connect();
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Network.enable");
  await page.send("Network.clearBrowserCache");
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: probe(spec.ready) });
  const rec = recorder(page);
  const from = Date.now();
  await page.send("Page.navigate", { url: spec.url });
  await rec.idle();
  const timing = await page.evaluate(`(() => { const n = performance.getEntriesByType("navigation")[0]; return { ttfb: n.responseStart, ready: window.__ready, lcp: window.__lcp, path: location.pathname, errors: null }; })()`);
  const records = rec.stop();
  const result = { ...figures(records, from, Date.now()), ...timing };
  return { page, result };
}

/** Leaves the page by an in-app navigation and comes back the same way: what a seller sees when moving around the console. */
async function returnVisit(page, spec) {
  const go = async (path) => {
    const rec = recorder(page);
    const from = Date.now();
    const started = await page.evaluate(`(() => { window.__ready = null; const t0 = performance.now(); const test = () => { try { if (location.pathname + location.search === ${JSON.stringify(path)} && (${spec.ready})) { window.__softReady = performance.now() - t0; return; } } catch {} if (performance.now() - t0 < 25000) requestAnimationFrame(test); }; window.__softReady = null; if (!window.next?.router) return false; window.next.router.push(${JSON.stringify(path)}); setTimeout(() => requestAnimationFrame(test), 0); return true; })()`);
    await rec.idle();
    const records = rec.stop();
    return { started, records, from, to: Date.now() };
  };
  await go(spec.away);
  const back = await go(spec.path);
  const ready = await page.evaluate("window.__softReady");
  return back.started ? { ...figures(back.records, back.from, back.to), ready } : null;
}

const median = (values) => {
  const v = values.filter((x) => typeof x === "number").sort((a, b) => a - b);
  return v.length ? v[Math.floor((v.length - 1) / 2)] : null;
};
const pick = (runs, path) => median(runs.map((r) => path.split(".").reduce((o, k) => o?.[k], r)));

// Sign in once per origin with the project's own local test accounts.
for (const login of config.logins ?? []) {
  const page = await connect();
  await page.send("Page.enable");
  await page.send("Page.navigate", { url: login.origin + "/login" });
  await sleep(3000);
  const body = login.bodyFile ? readFileSync(login.bodyFile, "utf8") : JSON.stringify(login.body);
  const creds = JSON.parse(body);
  const status = await page.evaluate(`fetch(${JSON.stringify(login.path)}, { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify({ email: creds.email, password: creds.password }))} }).then((r) => r.status)`);
  console.log("sign-in " + login.origin + " " + status);
  await page.close();
}

const out = {};
for (const spec of config.pages) {
  spec.url = spec.origin + spec.path;
  const warm = await hardLoad(spec);
  await warm.page.close();
  const runs = [];
  const returns = [];
  for (let i = 0; i < 3; i += 1) {
    const { page, result } = await hardLoad(spec);
    runs.push(result);
    if (spec.away) returns.push(await returnVisit(page, spec));
    await page.close();
  }
  const summary = {
    ttfb: Math.round(pick(runs, "ttfb")), ready: Math.round(pick(runs, "ready") ?? -1), lcp: Math.round(pick(runs, "lcp") ?? -1),
    requests: pick(runs, "requests"), kb: Math.round(pick(runs, "bytes") / 1024), rsc: pick(runs, "rsc"), prefetch: pick(runs, "prefetch"),
    api: { calls: pick(runs, "api.calls"), repeated: pick(runs, "api.repeated"), sequential: pick(runs, "api.sequential"), chain: pick(runs, "api.chain") },
    server: { calls: pick(runs, "server.calls"), repeated: pick(runs, "server.repeated"), sequential: pick(runs, "server.sequential"), chain: pick(runs, "server.chain") },
  };
  const back = returns.filter(Boolean);
  if (back.length) {
    summary.return = {
      ready: Math.round(pick(back, "ready") ?? -1), requests: pick(back, "requests"), kb: Math.round(pick(back, "bytes") / 1024),
      rsc: pick(back, "rsc"), api: pick(back, "api.calls"), server: pick(back, "server.calls"),
    };
  }
  out[spec.name] = { summary, path: runs[2].path, apiList: runs[2].apiList, serverList: runs[2].serverList, failed: runs[2].failed, returnApiList: back.at(-1)?.apiList, returnServerList: back.at(-1)?.serverList };
  console.log(spec.name, JSON.stringify(summary));
  writeFileSync(outPath, JSON.stringify(out, null, 1));
}
```
