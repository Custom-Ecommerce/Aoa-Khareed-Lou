# S13-B7 Docs: report

Branch `sprint-13-refactor`. 2 doc commits plus 1 report commit, all local (not pushed). The owner's own files (`versions/`, root `index.html`, `.claude/`, the untracked prompt files in `sprint-13-prompts/`) were not touched or staged. **No source code changed in this batch**, so no behaviour can have changed.

## Summary

- **New `docs/ARCHITECTURE.md`:** apps and ports, packages and who uses them, the import rules, the data flow (browsers, the BFFs, the two backends, the one shared database, the signed calls each way, purges), how a store is found from the host, the Sprint 12 caching layer (three layers: the storefront data cache with tags + the 60 s window, in-process copies, the portals' browser cache), what is V1 and what is V2, and the checks that keep the shape.
- **`SETUP.md` reordered as deploy steps.** Part A is the deploy in the order a person does it:
  1. accounts and services;
  2. environment variables per app (one table per app), the values that must match across apps, and what the variables mean;
  3. database and indexes;
  4. deploy order;
  5. first-deploy steps: the carry-over P0 list (CO-24, 25, 26, 27, 28, 115, 210, 211), the 10 data scripts in order with commands, the first admin, the console steps;
  6. domains, `STOREFRONT_URL` and `REVALIDATE_SECRET`, CDN headers, custom-domain variables;
  7. scheduled jobs;
  8. checks after a deploy.

  Part B is local development. Part C explains each feature. Every earlier section was kept (see "Nothing lost" below).
- **New `docs/ROUTE_MAP.md`:** all 113 pages and 509 API route files of the five web apps, with their methods, plus a short guide per app.
- **New `docs/CAPABILITY_MAP.md`:** the admin matrix (34 capabilities × 4 levels) and the seller matrix (54 capabilities × 5 roles) generated from `packages/auth`, the settings groups, all 259 entries of the seller route map, and the capability each of the 84 admin backend route files passes to `authorizeAdmin`.
- **CO-228: nothing removed** (owner decision 5). The evidence is listed below.
- **Numbers:** 5,314 tests (unchanged: docs only), 0 failures; 27/27 type checks; 7/7 guards plus the 3 from B5; lint 0 warnings and 0 errors; 0 builds (no app source touched).

## Commands checked against the repo

- **Every path in the docs was checked** by a script that tests every path inside backticks and every relative link (195 checks).
  - The only paths that do not exist are on purpose: the "scripts that pointed to missing files" history table (`tools/...`, `scripts/check-tokens.ts`, `scripts/create-admin.ts`), the mobile `eas.json` / `app.json` (named relative to the app folder; they exist) and `google-services.json` (an owner file, never in git).
  - All 70 in-page anchors of SETUP.md resolve.
- **Deploy scripts run as dry runs** against the throwaway database (mongo-verify, through `dev-throwaway.mjs run`). They are read-only and print counts only. All exit 0:
  - `pnpm migrate:commission-index` (state done)
  - `pnpm ensure:indexes` (145 present, 0 missing, 0 conflicting)
  - `pnpm backfill:phone-key`, `pnpm migrate:product-channels`, `pnpm migrate:old-themes`, `pnpm report:reserved-slugs`, `pnpm seed:site-content`, `pnpm bootstrap:admin` (each: 0 to write)
  - `migrate-admin-levels` with tsx (0 to change)
  - `mark-sellers-verified` (dry run)
- **Not run, because they write:** `create-admin`. Its variables (`MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`) and `--force` were checked in the script instead.
- **Also run:** the type-check, test, lint and guard commands of the Run table. The builds were not run (see Numbers).

## Docs corrected (the repo had moved past them)

1. **`node scripts/migrate-admin-levels.mjs` fails** with `ERR_MODULE_NOT_FOUND`, because the script imports TypeScript. It now uses the general `pnpm --filter @markaz/contracts exec node --import tsx ...` form, which was run and works.
2. The pricing page no longer reads `apps/storefront/content/marketing/pricing.ts` (the file is gone). It now reads the real plans (`/api/storefront/v1/plans`, the `public-plans` tag, `apps/storefront/lib/plan-view.ts`).
3. About and contact without a page no longer come from `apps/storefront/lib/content-pages.ts` (the file is gone). They are built from the store's own settings (S11-B9d2, `settingsPageOf`).
4. The analytics page, the storefront counters and the admin overview count **Pakistan days** (B6, CO-165). They were still written as UTC days. Referral caps are still UTC, as the code is.
5. "Seller frontend, admin frontend: no secrets" was wrong. Both need `CLIENT_ADDRESS_SIGNING_SECRET` (the Per-IP section already said so).
6. Team: "until S8-B3 sweeps a route, a member gets `NOT_OWNER_YET`" is out of date. Every route is mapped now; the doc says `CAPABILITY_DENIED`, and `NOT_OWNER_YET` only for routes that are owner-only on purpose. The `cashier` role is added.
7. The subscription-payment runbook now says owner and finance confirm, and only the owner voids (the matrix). It used to say "any admin, until S6-B6".
8. The theme preview path is now the folder (`milli`, `noor` and `rang` are `.webp`), and farooq is marked as answering 404 (CO-171).
9. Two deploy scripts that SETUP never mentioned were added to the ordered list: `migrate-product-channels` and `seed-site-content`.

## Nothing lost (V-03)

- Every line of the old SETUP.md was compared with the new file: 122 of 841 lines are not word for word.
- I checked each of those 122. Each one is:
  - a renamed heading,
  - a cross-reference that is now a link,
  - a command now written once in the general form, or
  - one of the corrections above.
- No section or fact was dropped.
- Three comments in code refer to SETUP sections by name ("deploy notes", "scheduled jobs", "mobile apps"). Those headings still exist.
- `apps/theme-lab/README.md` pointed to "section 15". It now points to the "Theme Lab" section (a doc line).

## CO-228: listed, not removed

| Item | Evidence (2026-12-23) |
|---|---|
| `packages/core` (`cart-store`, `currency`, `whatsapp`, `couriers`, toast) | `git grep "@markaz/core"` outside its own folder, the lockfile and the planning folders: **no importer** |
| `packages/design-system` (one `src/index.ts`) | `git grep "@markaz/design-system"`: **no importer** |
| Old theme editor `apps/seller/frontend/components/dashboard/settings/ThemeTab.tsx` (142 lines) | No component imports it. `test/layer-rest.test.ts:41` reads its source (a cache-layer pin). |
| `.../settings/ThemeConfigEditor.tsx` (202 lines) | Imported only by `ThemeTab.tsx`. `test/theme-config-form.test.ts:109` reads its source. |
| `apps/seller/frontend/lib/theme-config-form.ts` (228 lines) | **Still in use**: the live Online store editor (`AppearanceTab`, `ContentTabs`, `FontsSection`, `online-store-form.ts`) imports it. **Not part of a removal.** |

A removal after launch means deleting the two components and the two packages, and dropping or moving the two source-reading test lines. That is the owner's call (decision 5).

## Numbers (B1 method, one workspace at a time)

| | B6 | **B7** |
|---|---:|---:|
| Tests | 5,314 | **5,314**, 0 failures (no flaky test failed, nothing re-run) |
| Test time (sequential) | 504 s | **514 s** (no code changed; normal noise) |
| Type-check | 27/27, 154 s | **27/27, 0 errors, 137 s** |
| Guards | 7/7 + 3 | **7/7 + 3** (boundaries 2,740 files; route-exports 675 files; size: none over 800 lines) |
| Lint | 0/0 | **0 warnings / 0 errors** (turbo 10/10, all cached: no source changed) |
| Builds | 2 | **0**: no app source was touched (docs and one README only), so there was nothing to rebuild; bundles are unchanged |

**Tests per workspace:**

| Workspace | Tests |
|---|---:|
| seller backend | 2,462 |
| contracts | 622 |
| seller portal | 452 |
| admin backend | 439 |
| admin frontend | 390 |
| db-schemas | 200 |
| auth | 199 |
| platform-kit | 165 |
| notifications | 76 |
| mobile-kit (Jest) | 74 |
| design-tokens | 55 |
| seller mobile (Jest) | 55 |
| billing | 35 |
| admin mobile (Jest) | 33 |
| api-compat | 21 |
| web-query | 19 |
| sync-core | 17 |

**Check files** (not counted): storefront-data 41/41, stiletto 7/7, theme-lab 7/7, rang 3/3, milli 2/2, noor 2/2.

## Not done, reason

- **No build.** The batch changed Markdown only. Building would only measure the same source again.
- **`create-admin` was not run** (it writes an account). It was checked by reading the script.
- **The route and capability maps are a snapshot** (2026-12-23), made by a one-off script kept outside the repo (no new script or dependency added). The seller route map stays honest through `route-capabilities.test.ts`. The page lists themselves are not checked by a test.
- The message of commit `d574359` says "505 route files". The correct count is **509** (20 + 120 + 223 + 84 + 62); the doc itself is right. History was not rewritten (no amend or rebase).

## Found but not touched

- There is no root `pnpm` script for `migrate-admin-levels` (every other deploy script has one).
- The root `package.json` `description` still says "Payload CMS admin". Payload was removed in Phase 2.
- `apps/seller/backend/vercel.json` has an empty `crons` list. The seller backend's jobs need an outside scheduler (as SETUP says).
- `docs/mobile-performance.md` has CRLF line endings in the working copy.
- `docs/themes/THEME_STANDARD.md` has an outdated introduction (already marked in the docs index).

## Files and commits

- `d574359` (1): new `docs/ARCHITECTURE.md`, `docs/ROUTE_MAP.md`, `docs/CAPABILITY_MAP.md`; `docs/README.md` (index rows).
- `3895331` (2): `SETUP.md` (reordered), `README.md` (links to the new docs), `apps/theme-lab/README.md` (section link).
- (3): this report and the progress line.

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
11. Upgrade `next` 15.5.27 to 15.5.29 or later before launch (critical advisory): which batch or sprint?
12. Accept +1 to +1.8 kB on the two backends' own pages (React 19.2.9)?
13. Flaky `storefront-events` "flood … 429": add it to CO-214?
14. Remaining strict flags: plan them for a later sprint?
15. Give the storefront its own test runner, so the 20 boundary exceptions can go?
16. Move the seller capability matrix into a package the portal may depend on?
17. ESLint flat config migration: which sprint?
18. Stiletto header at 375 px with 44 px icons, and the 12 px taller checkout header: accept, or tighten later?
19. `--form-border` and the platform promo banner's "Shop now" are below the target: new carry-over rows?

New from B7:

20. **CO-228 removal after launch**: remove `packages/core`, `packages/design-system`, `settings/ThemeTab.tsx` and `settings/ThemeConfigEditor.tsx`, and move the two source-reading test lines (evidence above)? `lib/theme-config-form.ts` stays: it is in use.
21. Add a root script `migrate:admin-levels` (the same form as the others), so the deploy table has no exception?
22. Refresh the route and capability maps as part of each sprint's docs step, or add a small generator script with a check?
23. The root `package.json` description ("Payload CMS admin"): correct it in a later batch?
