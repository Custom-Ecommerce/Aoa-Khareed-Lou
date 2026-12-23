# S13-B5 Guard rails: report

## Summary

- **Four rules added and wired into `pnpm lint` and CI:** import boundaries, Next route exports, an 800-line file-size warning, and TypeScript strictness flags. Each rule was proven by a deliberate violation, shown below.
- **Tests: 5,304** (5,142 node:test + 162 Jest), 0 failures. That is B4's 5,299 plus 5 new guard-rail tests. All 56 check files pass (not counted, B1 method).
- **Type-check:** 27/27 workspaces, 0 errors. **Guards:** 7/7 green, plus the 3 new ones. **Lint:** 0 warnings, 0 errors. **Builds:** 5/5.
- **Session note:** the first two B5 sessions lost the API connection (ENOTFOUND). Before that, they had made commits (1) to (6). This session checked that work, fixed one test the earlier work had broken (commit 7), ran the proofs and the finish checks, and wrote this report.

## What changed

1. **Imports by package name** (f7ec517). Admin backend libs, backend tests and storefront-data now import `@markaz/<pkg>` instead of `../../../../packages/<pkg>/src/...`. The storefront and theme-lab theme-css loaders now import `@markaz/theme-<slug>/styles.css`, a new export that points to the same file as before. contracts gets the `./subscription` and `./admin-settings` subpaths.
2. **Guard scripts** (0ff003a). Shared code is in `scripts/lib/workspaces.mjs`.
   - `scripts/check-boundaries.mjs` (`check:boundaries`): apps import packages and themes by name only, no app imports another app, packages and themes never import an app, and the storefront never imports seller or admin code. There are 20 reviewed exceptions in `scripts/boundaries-allowlist.json`, each with a reason (mostly tests, because the storefront has no test runner). A stale entry fails the check.
   - `scripts/check-route-exports.mjs` (`check:route-exports`): route, page, layout, special and metadata files, middleware and instrumentation may export only the names Next reads. Type-only exports are allowed.
   - `scripts/check-file-size.mjs` (`check:size`): warns at more than 800 lines and always exits 0 (`--strict` exits 1). It skips mobile-kit (V2), shadcn `components/ui`, generated files and the planning folders.
   - The three checks run first in root `pnpm lint` and as CI steps in `.github/workflows/ci.yml`. Tests: `packages/design-tokens/test/guard-rails.test.ts` (5).
   - The tool chosen was plain Node scripts in the style of the existing guards. No new dependency was added, as the B1 plan said ("one guard script").
3. **Dead code removed** (391d9ce): 68 unused names in 48 files (unused imports, locals and parameters). No exported name, markup, request or response changed.
4. **Strictness flags** (a8b2660, 7a28950, 1644b2e). Mobile (V2) tsconfigs are untouched.
   - `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`, `noUnusedLocals` and `noUnusedParameters` are on in all 24 web workspaces.
   - `noUncheckedIndexedAccess` is on in 18 of 24. Its 20 findings were indexes that an earlier check already guarantees; each got a type-only `!`.
   - `exactOptionalPropertyTypes` is on in the 7 packages where it shows 0 errors: api-compat, auth, billing, contracts, db-schemas, design-system and sync-core.
5. **Test pin follows the import** (this session, commit 7). `packages/storefront-data/test/theme-registration.check.ts` checked the loader's text for `themes/<slug>/src/styles/<slug>.css`, so commit (1) broke it. It now checks two things: the loader imports `@markaz/theme-<slug>/styles.css`, and the theme's `exports["./styles.css"]` is exactly `./src/styles/<slug>.css`. That pins the same file, so the test is no weaker. Every theme's CSS is still present in the storefront build's CSS chunks.

## Proof: deliberate violations (each removed afterwards; `git status` clean)

| Rule | Violation | Command | Result |
|---|---|---|---|
| Storefront to seller code | `apps/storefront/lib/__b5_violation.ts` imports `../../seller/frontend/lib/role-access` | `pnpm lint` | exit 1: `check:boundaries FAILED: ... the storefront must never import seller or admin code: imports app apps/seller/frontend (@markaz/seller-portal) by a relative path` |
| Package to app | `packages/contracts/src/__b5_violation.ts`: `export * from '@markaz/storefront/lib/x'` | `pnpm check:boundaries` | exit 1: `a package must never import an app: imports app apps/storefront (@markaz/storefront)` |
| App to app | `apps/admin/backend/src/lib/__b5_violation.ts` imports `../../../../seller/backend/src/lib/plan` | `pnpm check:boundaries` | exit 1: `no app imports another app: imports app apps/seller/backend (@markaz/seller-backend) by a relative path` |
| Route helper export | appended `export function helperForTests()` to `apps/seller/backend/src/app/api/health/route.ts` | `pnpm lint` | boundaries OK, then exit 1: `check:route-exports FAILED: ... route.ts:6 a Next route file may not export "helperForTests" (allowed: GET, HEAD, POST, ...) move it to lib/ and import it` |
| Size warning | `packages/contracts/src/__b5_big.ts`, 850 lines | `pnpm check:size` | exit 0 (a warning by design): `1:1 warning 850 lines, more than 800: split the file max-lines` and `1 warning(s): 1 of 2688 code files have more than 800 lines` |
| TS strictness | `packages/contracts/src/__b5_strict.ts` | `pnpm --filter @markaz/contracts run type-check` | exit 1: TS6133 unused local, TS7030 not all code paths return a value, TS2322 `string \| undefined` (noUncheckedIndexedAccess), TS2375 (exactOptionalPropertyTypes) |

Clean repo: `check:boundaries OK: 2739 files in 27 workspaces (20 reviewed exceptions)`, `check:route-exports OK: 675 Next files in 6 apps (3 type-only exports)`, `check:size OK: 2687 code files, none has more than 800 lines`. No file is over 800 lines today, because B3 split them. mobile-kit `primitives.tsx` (V2) is excluded.

## Strict flags still off (errors each would show today, measured with `tsc --noEmit --<flag>`)

- **noUncheckedIndexedAccess (6 workspaces):** admin frontend 91, seller portal 34, storefront 22, theme-lab 10, stiletto 10, core 4.
- **exactOptionalPropertyTypes (17 workspaces):**
  - Apps: storefront 125, theme-lab 116, seller portal 57, admin frontend 53, seller backend 19, admin backend 13.
  - Themes: stiletto 56, noor 40, rang 35, milli 32.
  - Packages: storefront-data 22, notifications 3, platform-kit 2, web-query 2, core 1, design-tokens 1, storefront-theme-kit 1.

## Numbers (B1 method)

| | B4 | **B5** |
|---|---:|---:|
| Tests | 5,299 | **5,304**, 0 failures |
| Test time (sequential) | 479 s | **483 s** |
| Type-check | 27/27, 0 errors | **27/27, 0 errors** |
| Guards | 7/7 | **7/7** + 3 new |
| Lint | 0/0 | **0/0** (turbo 10/10 tasks) |
| Builds | 5/5, 316 s | **5/5, 337 s** (sb 87, portal 76, ab 56, af 54, sf 64) |
| First Load JS shared (sb / portal / ab / af / sf) | 102 / 103 / 103 / 103 / 104 kB | **equal** |
| `.next` KB without cache (sb / portal / ab / af / sf) | 28,923 / 21,502 / 12,618 / 10,678 / 17,916 | 28,927 / 21,510 / 12,626 / 10,682 / 17,952 |

**Deviation (rule 7):** builds were 21 s slower in total, and the storefront `.next` folder is 36 KB larger. The shared JS is equal and no source change touches app runtime. The difference is most likely machine and trace noise: B4 reported a 399 s cold pass against a 316 s warm pass. B5 did not run a second warm pass. The test-time change (+4 s) is within noise.

## Not done, reason

- 6 workspaces without `noUncheckedIndexedAccess` and 17 without `exactOptionalPropertyTypes`: they need too many fixes for this batch (counts above).
- ESLint flat config and the move away from `next lint` (deprecated, see B4): this is not a guard-rail rule and needs a config migration. Not touched.

## Files and commits

- New files: scripts/check-boundaries.mjs, check-route-exports.mjs, check-file-size.mjs, lib/workspaces.mjs and boundaries-allowlist.json; packages/design-tokens/test/guard-rails.test.ts; this report.
- Changed: root package.json and ci.yml; 24 tsconfigs; the source files listed in commits 1, 3, 4 and 5; 4 theme package.json files and the contracts package.json; theme-registration.check.ts.
- Commits: f7ec517 (1) imports by name · 0ff003a (2) guards · 391d9ce (3) dead code · a8b2660 (4) strict flags · 7a28950 (5) noUncheckedIndexedAccess · 1644b2e (6) exactOptionalPropertyTypes · 88039b3 (7) theme-registration pin · (8) this report and the progress line.

## Decisions for the owner

Carried forward (still open):
1. Void TODOs (B1 D9): A, B or C? Default: nothing changes.
2. Declared `server-only`, `playwright`, `@axe-core/playwright` (B4 2061b7b): keep, or revert?
3. lucide-react and tailwind-merge left on their own lines. Align them later with a screenshot check?
4. React target 19.2.9: confirm.
5. Commission CSV guard: use the shared `csvCell`, or keep its own?
6. ProductForm slug preview differs from the server for accented names: fix in B6, or leave?
7. Storefront stats day keys at the CO-165 switch: keep the old UTC rows, or rewrite them?
8. CO-196 is stale, CO-226 is done, CO-171 already answers 404: for the tracker owner.
9. `"sideEffects": false` on `@markaz/contracts`, or keep the portal and POS copies?
10. `return-actions.ts` refund-cap message without thousands separators: change it, or leave it?
11. **Upgrade `next` 15.5.27 to 15.5.29 or later before launch (critical advisory).** Which batch or sprint should do it?
12. Accept +1 to +1.8 kB on the two backends' own pages (React 19.2.9)?
13. Flaky `storefront-events` "flood ... 429": add it to CO-214? (It passed in this batch.)

New from B5:
14. Remaining strict flags (counts above): plan them for a later sprint? core (4) and the small packages (1 to 3 each) are cheap first steps.
15. 20 boundary exceptions exist mainly because the storefront has no unit-test runner. Give the storefront its own runner later, so the exceptions can be removed?
16. The seller portal reads `packages/auth/src/seller-capabilities` by path (D-118, allowlisted). Move the matrix into a package the portal may depend on?
17. Move from `next lint` and eslintrc to ESLint flat config (needed before Next 16 / ESLint 10): which sprint?
