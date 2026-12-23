# Sprint 16 T2: Next 15.5.31 upgrade (CO-236)

Date 2026-12-23, computer Laptop-A (Chrome "Browser 1", as in `verify/sprint-16/BROWSER.txt`), branch `sprint-16-testing`.

**Result for gate V-07: DONE. `next` is on 15.5.31, the patched 15.5 line.** Nothing was reverted.

## Version chosen and why
- `npm view next@15.5 version` lists 15.5.26, 15.5.27, 15.5.28, 15.5.29 and 15.5.31. **15.5.31 is the highest 15.5.x**, so I used it. I did not jump to 16.
- 15.5.31 includes the fixes the Sprint 13 audit asked for:
  - GHSA-2464-fhr4-w9xw (critical, image optimizer with SVG) and GHSA-p3m5-59mp-jv5r (high, Server Actions DoS), both fixed in 15.5.28.
  - The three medium advisories fixed in 15.5.29.
- `eslint-config-next` 15.5.31 also exists, so it moved to the same version. No `@next/*` package is declared in any package.json.
- I did not need the web release notes: the Sprint 13 B4 report already lists the advisories, and the registry shows 15.5.31 as the newest 15.5 release.

## What changed
- **package.json:** `next` `^15.5.27` → `^15.5.31` in the 6 Next apps (seller backend, seller portal, admin backend, admin frontend, storefront, theme lab) and the 4 themes (milli, noor, rang, stiletto; each declares it twice). `eslint-config-next` changed the same way in seller backend, seller portal and storefront. That is 17 lines in 10 files.
- **pnpm-lock.yaml** (210 lines added, 202 removed):
  - `next`, `@next/env`, `@next/eslint-plugin-next`, `@next/swc-*` and `eslint-config-next` moved to 15.5.31.
  - **One indirect change, expected:** next 15.5.31 raised its optional `sharp` range from `^0.34.3 || ^0.35.4` to `^0.34.3 || ^0.35.5`. That moved `sharp` from 0.35.4 to 0.35.6 (with its `@img/sharp-*` 0.35.6 and `@img/sharp-libvips-*` 1.3.5 binaries) and added `semver` 7.8.6, a dependency of sharp. sharp is next's own image library, so this counts as next's sub-dependency.
  - The `eslint-import-resolver-typescript` and `eslint-plugin-import` entries were only re-keyed (their peer suffix changed); no version changed.
  - No other package changed. The peer warnings pnpm printed (typescript-eslint parser 8.70.1 vs 8.71.1, lucide-react vs React 19) were the same before.
- **Docs:** SETUP.md and the architecture docs do not name a Next patch version, so none were changed. The context says "Next.js 15.5", which is still true.

## Checks (on commit b10392b; no source changed after it)
- **Install:** `pnpm install` finished in 67 s with 8 packages downloaded.
- **Type-check:** `pnpm -r run type-check` passes in all **27/27** workspaces.
- **Tests (every workspace, `pnpm -r --workspace-concurrency=1 run test`):** **5,390** tests and checks, **0 failed**. This is the same count as T1 (baseline 5,314). No flaky re-run was needed.
  - seller-backend 2,467; contracts 622; seller-portal 452; admin-backend 439; admin-frontend 390; db-schemas 200; auth 199; platform-kit 165; notifications 85; design-tokens 55; billing 35; api-compat 21; web-query 19; sync-core 17.
  - Jest: mobile-kit 74, seller-mobile 55, admin-mobile 33.
  - Check files: storefront-data 41, stiletto 7, theme-lab 7, rang 3, milli 2, noor 2.
- **Guards:** all 10 green (claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports, size).
- **Builds:** all 5 production builds pass, run one at a time, and each reports "Next.js 15.5.31".
  - Build times: seller-backend compiled in 34.6 s, admin-backend 13.4 s, seller-portal 42 s, admin-frontend 20.6 s, storefront 31.1 s.
  - During prerender, seller-portal, admin-frontend and storefront log `fetch failed ECONNREFUSED`, because the backends are not running during a build. This also happened in Sprint 13 (S13-B2 log), so it is not new. Every build exits 0.

### Bundle sizes (First Load JS)
| page / app | before (Sprint 13) | 15.5.31 |
|---|---|---|
| storefront `/` (marketing home) | 117 kB | **117 kB** |
| storefront `/themes`, `/themes/[slug]` | 113 kB | **113 kB** |
| storefront `/tenant/[tenantKey]/*` | 449 kB | **449 kB** |
| storefront shared by all | n/a | 104 kB, middleware 37.8 kB |
| seller-portal shared | n/a | 103 kB, middleware 34.4 kB |
| admin-frontend shared | n/a | 103 kB, middleware 34.3 kB |
| seller-backend shared (app / pages) | 101 / 95.2 kB (S13-B2) | 102 / 96.9 kB |
| admin-backend shared | 102 kB (S13-B2) | 103 kB |

The storefront pages did not grow. The backends grew by about 1 kB, and Sprint 13 also had the React 19.2.9 update after B2, so none of this is a problem.

## Behaviour checks (production builds, own Chrome tab, viewport 1280 x 585)
All were tested with seller A in store A1 (`s16-a1-basics`, milli theme) unless another store is named.

| check | result |
|---|---|
| (a) Price change in the seller portal, shown on the storefront within 60 s | **PASS**. "Sock Basket Gift Set (Edition 4)" went from Rs 2,999 to 2,799, saved at 17:18:38Z. The storefront product page showed Rs. 2,799 at 17:18:46Z (about 8 s), through the backend's revalidation purge. |
| (a) Checkout uses the new price at once | **PASS**. Checkout showed 2,799 + 200 delivery = 2,999. I then changed the price to 2,899 and opened checkout about 2 s after the save: it showed 2,899 and a total of 3,099. The server quote `POST /api/storefront/cart/quote` returned `unitPrice 2899`, `total 3099`. The price was set back to 2,999 afterwards. |
| (b) Checkout page is fresh | **PASS**. `/checkout` on the store host sends `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`, and the price change above showed at once. |
| (c) Middleware and domain routing | **PASS**. `Host: s16-a1-basics.localhost:3000` and the real `s16-a1-basics.localhost:3000` both return 200 "S16 A1 Basics", rewritten to `/tenant/s16-a1-basics/...` (header `x-middleware-rewrite`). An unknown subdomain gives 307 to `/store-not-found`. A direct `/tenant/...` path from outside gives 404, by design (middleware line 77). The tenant path is reachable only through the host rewrite. |
| (d) Product pictures (next/image) | **PASS**. The optimizer works on 15.5.31: a local marketing picture returned 200 image/webp (12 KB). Store pictures through the optimizer from the media host: store B1 (stiletto, which uses next/image) loaded 12 of 17 in Chrome with 0 failed (the other 5 are lazy, off-screen slides), and the remote `/_next/image` returned 200 webp (4 KB). This needs the host allowed; see the environment note below. Store A1 (milli) pictures load directly, 5 of 5 visible, 0 broken. |
| (e) Revalidation endpoint with the shared secret | **PASS**. With the right secret: 200 `{revalidated:true,count:2}`. Wrong secret: 401. No secret: 401. Bad tag `../etc`: 400 INVALID_TAG. Empty body: 400 MISSING_TAGS. The secret was read from the launcher by script and never printed. |
| (f) Marketing site and portal login with no console errors | **PASS, with one note.** The portal `/login` and dashboard have 0 console errors, and so do the store pages (A1 product and checkout, B1 home). The marketing `/` had 0 errors on the 2nd and 3rd load. On the very first cold load after the server started, it showed React #418 (T1 saw this on 15.5.27 too) plus three "Failed to fetch RSC payload … falling back to browser navigation" prefetch errors for /features, /themes and /pricing. They did not happen again. I checked the RSC payloads: every client module they reference is in the loaded chunks. This is handed to T3 (test 2.1); see below. |

## Results per result type (RESULTS.csv)
T2 has no checklist ids (its result is gate V-07), so RESULTS.csv was not changed. All T2 checks: PASS 6, FIXED 0, NA 0, OWNER 0, DEFERRED-S17 0, OWNER-DECISION 0, OPEN 0.

## Bugs
- **0 found / 0 fixed** in T2's scope. Nothing was added to BUGS.md.
- **Found outside T2, not touched** (none blocks T2, and none is proven a bug yet; for the owning batch to decide):
  1. **For T3 (2.1):** on the first cold load of the marketing `/` after the server starts, there is React #418 and three RSC prefetch fall-backs ("e[a] is not a function"). It could not be reproduced on reload. T1 saw #418 on 15.5.27, so it is not caused by the upgrade. Test it with a fresh server and a fresh Chrome profile, or with the production hydration probe.
  2. **For T6 / T7:** the platform announcement banner on the stores (data from the throwaway database, not code, because check:brand is green) still uses the old product name in its "Winter Sale" text. T7 (admin banners) or T6 should check where that row comes from.
  3. **Environment note for T6:** the throwaway launcher does not allow the seed's media host, so on store B1 (stiletto) every `/_next/image` picture gets 400 "url parameter is not allowed".
     - The storefront only allows `res.cloudinary.com` plus `SITE_CONTENT_IMAGE_HOSTS`, which is empty there.
     - Starting the storefront with `SITE_CONTENT_IMAGE_HOSTS=localhost` and `NODE_EXTRA_CA_CERTS=<repo>/verify/example-stores-cert/cert.pem` fixes it; I proved this in this batch.
     - Production uses Cloudinary, so this is a test-setup gap only. See decision 3.

## Files
- **Changed:** apps/admin/backend, apps/admin/frontend, apps/seller/backend, apps/seller/frontend, apps/storefront, apps/theme-lab, themes/milli, themes/noor, themes/rang and themes/stiletto `package.json`; `pnpm-lock.yaml`.
- **New:** this report.
- **Updated:** PROGRESS.txt (one line).
- **Logs (git-ignored):** `verify/sprint-16/t2/` (type-check, tests, guards, build and server logs).

## Commits
- b10392b chore(deps): next 15.5.31 security patch (CO-236)
- the next commit holds the docs: this report and PROGRESS.txt

## Not done, reason
- No new advisory review was done for December 2026. I relied on 15.5.31 being the newest 15.5 release and on the Sprint 13 advisory list.
- Bundle sizes for seller-portal and admin-frontend have no recorded earlier number, so the table lists them without a comparison.
- The 60-second expiry without a purge was not timed separately. The purge path showed the price in about 8 s, and the build lists the ISR revalidate time as 1 m.

## Decisions for the owner
Carried forward from T1:
1. **Start servers through the outbox wrapper or the launcher?** Recommendation: B, add `EMAIL_TRANSPORT: "outbox"` to the launcher's `closed` block. Until then the batches use `scripts/test/throwaway.mjs`.
2. **Test viewport on Laptop-A:** 1280 x 585 real window, and 375 px through the iframe harness. Recommendation: A, accept this for Sprint 16.

New:

3. **Allow the seed's media host for next/image in the throwaway setup?** Without it, store B1 (stiletto, which uses next/image) shows no product pictures in local tests.
   - Option A: the owner adds `SITE_CONTENT_IMAGE_HOSTS: "localhost"` and `NODE_EXTRA_CA_CERTS` (the example-stores cert) to the launcher's storefront entry.
   - Option B: T6 sets both variables in its own shell when it starts the storefront (what T2 did).
   - **Recommendation: A**, so every batch sees the same pictures. It changes nothing in production.
