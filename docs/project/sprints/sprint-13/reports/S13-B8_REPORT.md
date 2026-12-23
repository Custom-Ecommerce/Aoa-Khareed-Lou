# S13-B8 Final check and verification: report

Branch `sprint-13-refactor`. 2 local commits (not pushed). The owner's own files (`versions/`, root `index.html`, `.claude/`, the untracked prompt files in `sprint-13-prompts/`) were not touched or staged. The B1 Part E method was repeated as written: same PC, one workspace at a time, wall-clock seconds, Docker with mongo-verify up, servers only through `dev-throwaway.mjs`, one server set at a time. Scratch scripts were kept outside the repo.

## Summary

- **All checks are green:** 5,314 tests with 0 failures (no flaky test failed, nothing re-run), 27/27 type-checks, lint 0/0, the 7 guards plus B5's 3, and 5/5 builds.
- **The browser gates pass at 375 px** in headless Edge on production builds:
  - the seller portal, the admin console and the storefront COD order journey, with 0 console errors, no 5xx and no horizontal overflow;
  - a real COD order was placed and confirmed.
- **V-04 is partly met.** Test, type-check and build times are better, and the total `.next` size is smaller. Two storefront marketing pages and the backends' shared JS are +1 kB each (see V-04).
- **Source fixes:** none were needed. **Doc fixes:** SETUP.md Part B (V-07, commit 6fe8765).
- **Not done:** the check on a real Android phone (no device).

## Gate table

| Gate | Result | Evidence |
|---|---|---|
| V-01 build and CI-style checks green, tests ≥ 5,259 | **Met** | `pnpm install --frozen-lockfile` was up to date. CI stages run locally: all guards, `check:boundaries`, `check:route-exports` and `check:size`, type-check of 27/27, the tests of every workspace (5,314, 0 failures) and 5/5 `next build`. The mobile `export:android` step (V2) was not run. |
| V-02 behaviour unchanged at 375 px | **Met (browser); Android not done** | `b8-proof/v02-*.json` and the `375-*.png` files; details below |
| V-03 removed or moved files reviewed | **Met** | Since `bb32381`, the only deleted files are the 7 split test files. Every test name is in the split files with the same count (40/44/77/91/76/68/49). `templates.ts` is still the entry point and re-exports every old public name. A script compared the exported names of all 122 changed source files before and after: no name was lost. |
| V-04 bundle, build and test times equal or better | **Partly met** | Table below; `b8-proof/v04-*.txt` |
| V-05 every approved change has before / after proof | **Met** | `b6-proof/` has the proof for CO-165/185 (`pakistan-days-BEFORE/AFTER`, also with `TZ=UTC`), CO-171 (`farooq-http-BEFORE/AFTER`) and CO-161/167/168/169/208 (6 Stiletto screens BEFORE/AFTER, the audit JSON, the token pairs, newsletter focus). Re-checked live in B8: `/themes/farooq` answers 404 with `no-store`, and `/themes/stiletto` answers 200 and is cached. The void TODOs stay owner-only, so they have no proof. |
| V-06 each lint rule fails on a deliberate violation | **Met** | `b8-proof/v06-violations.txt`; details below |
| V-07 a new developer can follow SETUP.md | **Met after the doc fix** | Findings below |

## V-02 details (production builds, throwaway database, headless Edge 159, 375 × 812, phone emulation, light)

- **Seller portal (seller backend + portal):**
  - `/login` and `/signup`, then, as the demo owner, `/stores` and 17 store pages: home, orders, products, products/new, inventory, customers, analytics, earnings, POS, online store, store settings, discounts, returns, reviews, team, billing and account.
  - Every page answered 200, with its own heading, `overflowX` 0, 0 console errors and 0 server 5xx.
  - **The order detail page, which B3 split:** 3 orders were opened. Each shows its number, "Confirm order", "Cancel order" and "Add note". The cancel dialog opens with "Cancel order ORD-…?" and fits the width. Nothing was confirmed.
- **Storefront (seller backend + storefront):**
  - COD journey on `demo-store.localhost:3000`: home, then a product (the first one was out of stock, so the add button was disabled, as it should be), add to cart, cart, checkout (COD preselected), fill name, phone, address and city, then "PLACE ORDER (COD)".
  - Result: `/orders/ORD-TGKP7X9H` "ORDER CONFIRMED!", Rs. 2,750 + Rs. 200 delivery = Rs. 2,950, Cash on Delivery, the address shown. 0 errors at every step (`375-order-1…7-*.png`).
  - Also checked: marketing `/`, `/pricing`, `/themes`, `/themes/stiletto`, `/features`, and the store pages collections, products, search, track and favourites. All 200, no overflow, 0 errors.
- **Admin console (admin backend + frontend):** login, then overview, sellers, stores, orders, products, commission, subscriptions, subscription payments, support, settings, site content and audit. All 200, 0 errors, no overflow.
- **"Unchanged"** rests on three things: these runs, the pin and golden tests added before each move (B2, B3), and the equal page sizes. There was no pixel diff against a `main` build: building both trees again did not fit this batch.

## V-04 numbers (B1 → B8)

| | B1 | B8 |
|---|---:|---:|
| Tests | 5,259 | **5,314** (+55), 0 failures |
| Test time (sequential, 23 workspaces) | 666 s | **526 s** (seller backend 191, admin backend 167, storefront-data 33, contracts 15 …) |
| Type-check (27, warm) | 223 s | **145 s** |
| Builds: sb / portal / ab / af / sf | 101 / 78 / 57 / 51 / 56 = **343 s** | 85 / 69 / 57 / 53 / 57 = **321 s** |
| `.next` KB without cache | 28,943 / 21,502 / 12,618 / 10,678 / 17,880 = 91,621 | 28,923 / 21,502 / 12,622 / 10,678 / 17,748 = **91,473** |
| First Load JS shared | 101 / 103 / 102 / 103 / 104 kB | **102** / 103 / **103** / 103 / 104 kB |
| Portal pages (home, orders, analytics, POS, products, login, signup) | 169 / 177 / 180 / 198 / 224 / 135 / 154 | **equal** (login 3.21 → 3.19 kB, analytics 12.8 → 12.7 kB) |
| Admin pages (/, commission, sellers, stores, orders, login) | 236 / 252 / 249 / 235 / 232 / 122 | **235 / 251** / 249 / **234** / 232 / 122 |
| Storefront `/`, `/pricing`, `/themes`, store pages, middleware | 116 / 109 / 112 / 448 / 38.2 | **117** / 109 / **113** / 448 / **37.8** |
| Files over 800 lines | 9 | **0** |

**Deviations from "equal or better":**
- Storefront `/` (116 → 117 kB) and `/themes` (112 → 113 kB). B6 measured `/themes/[slug]` at 113 kB both before and after its own change, so it appeared earlier.
- Seller backend shared JS 101 → 102 kB (pages router 95.2 → 97 kB) and admin backend 102 → 103 kB. B4 explained these as the React 19.2.9 move and they are already decision 12.
- Admin frontend build +2 s and storefront +1 s, inside the noise (the total is −22 s).

I did not fix the storefront +1 kB. The likely cause is the same React move: the page's own size (4.09 kB) is unchanged, and so is the shared figure (104 kB). Proving it needs a build of an older commit, and undoing the React move would drop the security fix. It is listed for the owner (decision 12 is widened).

## V-06 (repeated in B8; every violation was removed, and `git status` is clean after)

| Rule | Violation | Result |
|---|---|---|
| Storefront to seller code | `apps/storefront/lib/__b8_violation.ts` imports `../../seller/frontend/lib/role-access` | `check:boundaries` exit 1 "the storefront must never import seller or admin code" |
| Package to app | `packages/contracts/src/__b8_violation.ts` imports `@markaz/storefront/lib/x` | exit 1 "a package must never import an app" |
| App to app | admin backend lib imports `../../../../seller/backend/src/lib/plan` | exit 1 "no app imports another app" |
| Route helper export | `export function helperForTests` added to the seller `api/health/route.ts` | `check:route-exports` exit 1 |
| Size | an 850-line file | `check:size` exit 0 with a warning (by design); `--strict` exit 1 |
| TS strictness | `__b8_strict.ts` | contracts type-check exit 2: TS2366, TS6133, TS2532 (noUncheckedIndexedAccess), TS2375 (exactOptionalPropertyTypes) |

Clean again: boundaries OK (2,740 files), route-exports OK (675 files), size OK (2,688 files, none over 800).

## V-07 (SETUP.md followed as a new developer; fixed in 6fe8765)

Checked and correct:
- Node ≥ 22 (`.nvmrc` 22, seller backend engines).
- `pnpm install`.
- Every `.env.example` exists.
- The app ports match the `dev` scripts.
- The root scripts in the Run table exist.
- The `create-admin` script and its form.
- The deploy-script commands (B7 dry-ran them).
- The smoke script: it was run against the running apps and gave **7 of 7 passed**.

Wrong or missing, now fixed:
1. Part B said a throwaway database may be named with `throwaway` **or** `test` and that then no `--i-know-this-is-real` is needed. Only `bootstrap-admin-data` and the smoke script accept `test`. `ensure-indexes` and the other Step 5 scripts accept only `throwaway`. Part B now says so.
2. Part B never said **in what order** to start the apps, or **where** to open a store locally. Added "The first local run, in order":
   - the seller backend first;
   - the ports and URLs;
   - `http://<store>.localhost:3000` when `ROOT_DOMAIN` is empty (checked live with `demo-store.localhost:3000`);
   - signup on the portal;
   - with `EMAIL_PROVIDER=log`, the verification e-mail stays in the `notificationoutbox` collection and only its subject is logged, so going live needs that link or `mark-sellers-verified --apply`;
   - the admin login;
   - the smoke script;
   - the first-compile "Temporarily unavailable".
3. The "Must be set to start" table did not say that `SELLER_AUTH_SECRET` and `ADMIN_AUTH_SECRET` need 32+ characters (the apps throw without that). Added.
4. `pnpm dev` starts six dev servers at once. Added a note for small machines.

## Not done, reason

- **V-02 on a real Android phone:** no phone or emulator in this session. Phone emulation in Edge at 375 px was used instead.
- **No pixel diff against a `main` build** (see V-02): two more full build sets did not fit.
- **The storefront +1 kB on `/` and `/themes` was not fixed** (see V-04).
- **The mobile `export:android` CI step (V2)** was not run: mobile is out of scope and untouched.

## Found but not touched

- `node scripts/smoke/run.mjs` prints "7 of 7 passed" and then Node 24 on Windows ends with a libuv assertion (`!(handle->flags & UV_HANDLE_CLOSING)`, exit 3221226505). The checks pass. The exit code would be wrong in a Windows CI.
- The admin-backend tests print many expected "buffering timed out after 10000ms" lines (stub paths). They add about 10 s each to the run time.

## Files and commits

- `6fe8765` (1): `SETUP.md` Part B.
- (2): this report, `sprint-13-prompts/S13-PR-TEXT.md`, `sprint-13-prompts/reports/b8-proof/` (sweep JSONs, the order journey, 11 screenshots at 375 px, the V-06 log, the timings) and the progress line.

## Decisions for the owner

Carried forward (still open):

1. Void TODOs: A, B or C (B6 report)? Default: nothing changes.
2. Declared `server-only`, `playwright`, `@axe-core/playwright` (B4 2061b7b): keep, or revert?
3. lucide-react and tailwind-merge are left on their own lines. Align them later with a screenshot check?
4. React target 19.2.9: confirm.
5. Commission CSV guard: use the shared `csvCell`, or keep its own?
6. ProductForm slug preview differs from the server for accented names: fix it, or leave it?
7. Storefront stats day keys at the CO-165 switch: B6 kept the old UTC rows (no migration). Rewrite them?
8. CO-196 is stale, CO-226 is done, and CO-171 is done with a pin test: for the tracker owner. CO-161, 165, 167, 168, 169, 185 and 208 have their proof in `b6-proof/`.
9. `"sideEffects": false` on `@markaz/contracts`, or keep the portal and POS copies?
10. `return-actions.ts` refund-cap message without thousands separators: change it, or leave it?
11. **Upgrade `next` 15.5.27 to 15.5.29 or later before launch (critical advisory): which batch or sprint?**
12. Accept +1 to +1.8 kB on the two backends' own pages (React 19.2.9). **B8 adds: also +1 kB on storefront `/` and `/themes`?**
13. Flaky `storefront-events` "flood … 429": add it to CO-214? (It passed in B8.)
14. Remaining strict flags: plan them for a later sprint?
15. Give the storefront its own test runner, so the 20 boundary exceptions can go?
16. Move the seller capability matrix into a package the portal may depend on?
17. ESLint flat config migration: which sprint?
18. Stiletto header at 375 px with 44 px icons, and the 12 px taller checkout header: accept, or tighten later?
19. `--form-border` and the platform promo banner's "Shop now" are below the target: new carry-over rows?
20. CO-228 removal after launch (B7 evidence)?
21. Add a root script `migrate:admin-levels`?
22. Refresh the route and capability maps each sprint, or add a generator with a check?
23. The root `package.json` description ("Payload CMS admin"): correct it?

New from B8:

24. Gate V-02 on a real Android phone: who runs it, and when (before the merge or in Sprint 16)?
25. The smoke script's exit-time crash on Windows with Node 24: fix it (close the fetch dispatcher before exiting), or accept it because CI runs on Linux?
