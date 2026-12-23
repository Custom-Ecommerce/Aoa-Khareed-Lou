# Title

Sprint 12: caching for the seller portal, the admin console and the storefront

# Body

## What this does

Pages in the seller portal and the admin console no longer load everything again each time you return to them, and a change made by a seller is visible in the store within 60 seconds even when the cache purge fails. Checkout never uses cached prices or stock. The mobile apps are unchanged.

## What changed per app

**New package `packages/web-query`**: the one data layer of both web apps (TanStack Query 5). It holds the cache keys (user, store and role are part of every key), how long each kind of data counts as fresh (live 0 s, money 10 s, lists 60 s, settings 5 min), and when the cache is cleared. The cache is in memory only; nothing is written to the browser's storage.

**Seller portal**
- All pages read through the shared layer. Any save clears that store's cache, in every open tab.
- Home, Orders and Products arrive with their content in the first response.
- Plain lists refresh when you return to the tab. Pages with a form do not, so typed text is never lost.
- Sign-out, a sign-in as another account, a store switch and a role change clear the cache in every open tab.

**Admin console**
- The same layer on every page. A refused read (403) clears the cache and re-reads the operator's level, at most once in 30 seconds.

**Storefront**
- Every cached read carries a one-minute time window, so nothing older than 60 seconds is used, purge or no purge.
- `sitemap.xml` and `robots.txt` of a store are kept for 60 seconds.
- On a self-hosted server the storefront cleans its own fetch cache folder.

**Seller backend**
- A Cash on Delivery order is refused with `409 PRICE_CHANGED` and the new total when the price is no longer the one the shopper was shown. The shopper sees "The price changed, please check your order." and must press again. The new field `expectedTotal` is optional: without it (API v1, POS, older pages) nothing changes.

**Admin backend**
- Saving the platform banner, or creating, editing or archiving a plan, now purges the storefront's copy.

**Tests**: the manager PIN test no longer depends on random data.

No database migration.

## Settings

| Setting | Where | |
|---|---|---|
| `FETCH_CACHE_CLEANUP` | storefront | **New, optional.** `off` stops the folder clean-up. Does nothing on Vercel |
| `STOREFRONT_URL` | seller backend and admin backend | Already existed. The admin backend now also uses it for the banner and plan purges |
| `REVALIDATE_SECRET` | storefront, seller backend and admin backend, **the same value** | Already existed. Same new use in the admin backend |
| `TRUSTED_PROXY_HOPS` | storefront, seller portal, admin console | Already existed. `1` on Vercel |

`MOBILE_API_ENABLED` is not touched and stays off by default.

## Deploy steps (SETUP.md section 16)

1. Set `STOREFRONT_URL` and `REVALIDATE_SECRET` on **both** backends and `REVALIDATE_SECRET` on the storefront. If one is missing the store still works, but a change takes up to 60 seconds.
2. Deploy the seller backend before the storefront: the new checkout sends `expectedTotal`, and only the new backend checks it.
3. If a CDN is in front of the storefront: do not cache store pages or `/api/*`, and vary by `Host`.
4. Check: change a product's price in the portal and open its store page. The new price must be there at once. If it takes up to a minute, one of the settings in step 1 is missing or different.

## Results

Time until the main content shows, median of 3, production builds on one PC. Differences under about 100 ms are noise.

| Page | First load | Return visit |
|---|---|---|
| Seller Home | 401 → 361 ms | 245 → 89 ms |
| Seller Orders | 538 → 187 ms | 415 → 114 ms |
| Seller Order detail | 858 → 637 ms | 151 → 95 ms |
| Seller Products | 531 → 179 ms | 424 → 112 ms |
| Seller Analytics | 705 → 669 ms | 186 → 109 ms |
| Admin Overview | 593 → 518 ms | 113 → 59 ms |
| Admin Commission | 623 → 525 ms | 82 → 46 ms |
| Store Home | 148 → 194 ms (slower) | 72 → 89 ms (slower) |
| Store Product | 159 → 240 ms (slower) | 72 → 123 ms (slower) |
| Store Collection | 148 → 170 ms (slower) | 58 → 77 ms (slower) |

Checked locally: 27 type checks, lint, 5,259 tests, 7 guards and 5 production builds pass. All 7 gates were checked in a real browser; two faults were found and fixed. Details: `sprint-12-prompts/reports/S12-B8_REPORT.md`.

## Trade-offs the owner accepted

- The storefront's first load is 22 to 81 ms slower. This is the price of the 60-second guarantee.
- A save clears the whole cache of that store, not only the changed item: simple and safe, a few extra reads.
- An open page is not updated by itself. Lists refresh when you return to the tab; form and money pages when opened again. Another person's browser can show the old value for up to 60 seconds.
- A role change is noticed on the next request. The backend refuses with 403 in any case.
- Settings, Online store and the editors are read fresh every time, so a cached copy cannot overwrite another device's change.

## Not checked

- Phones, slow networks, Safari and other browsers (only desktop Edge). Browsers that do not send `Sec-Fetch-Dest` get Home, Orders and Products with a loading shape first.
- A real CDN in front of the storefront.
- Card payments. The changed-price check covers Cash on Delivery only.
- An admin phone call after the second factor.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
