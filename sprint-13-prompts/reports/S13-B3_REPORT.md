# S13-B3 Split the big files

Branch `sprint-13-refactor`. 8 local commits (not pushed). The owner's own files (`versions/`, root `index.html`, `.claude/`, the untracked prompt files in `sprint-13-prompts/`) were left alone and not staged.

## Summary

- **Files over 800 lines: 9 → 0** (B1 method; mobile-kit excluded, its `primitives.tsx` is V2 and untouched).
- **Notification templates:** a golden test was written and committed **first** (commit 1). It renders every template four ways (all variables, optional ones empty, with a footer, with an own platform name) and also pins the definitions, the key order and the helper outputs. Then `templates.ts` (1009 lines) was moved into `src/templates/` (commit 2). The golden test is byte-identical before and after.
- **Seller order detail page:** 1227 → 532 lines. The dialogs and pure parts moved to `components/dashboard/orders/detail/` (commit 3, code unchanged). Pin tests for the pure parts came after (commit 4; see deviations).
- **Big test files:** the B1 list had **seven** files over 800 lines (the prompt said six). All seven were split into 28 files plus 7 shared `test/support/*-world.ts` files. There are 445 tests before and after, with the same names and the same count per area.
- No public name, route, response, status, message, header, cookie, email or WhatsApp text changed. `packages/mobile-kit` was not touched.

## Numbers (B1 method)

| | B1 baseline | B2 | B3 |
|---|---:|---:|---:|
| Tests | 5,259 | 5,292 | **5,299** (+7 new, 0 failures, no flaky failure) |
| Test time (all workspaces, sequential) | 666 s | 582 s | **485 s** (the split seller-backend files run in parallel processes) |
| Type-check | 27/27, 223 s | 27/27, 197 s | **27/27, 127 s** |
| Guards | 7/7 | 7/7 | **7/7** |
| Lint (seller backend, portal, storefront) | 0/0 | 0/0 | **0/0** |
| Builds | 5/5, 343 s | 5/5, 319 s | **5/5, 322 s** (portal 78, seller-backend 82, admin-backend 56, admin-frontend 50, storefront 56) |
| `.next` KB | 28,943 / 21,502 / 12,618 / 10,678 / 17,880 | 28,915 / 21,494 / 12,618 / 10,674 / 17,876 | 28,919 / 21,506 / 12,622 / 10,674 / 17,908 |
| First-load JS shared | 101 / 103 / 102 / 103 / 104 kB | same | **same** |
| Order detail page | 15.5 kB / 219 kB | 15.5 / 219 | **15.3 kB / 219 kB** |
| Other main pages | see B1 | equal | **equal** (portal home 169, orders 177, products 10.4 kB / 224, analytics 180, POS 198, login 135; storefront `/` 116, store pages 448) |
| Files over 800 lines | 9 | 9 | **0** |

Tests per workspace: seller backend 2,452 (unchanged), contracts 622, seller portal 452 (+5), admin backend 439, admin frontend 390, db-schemas 200, auth 199, platform-kit 165, notifications 76 (+2), mobile-kit 74, seller mobile 55, design-tokens 50, billing 35, admin mobile 33, api-compat 21, web-query 19, sync-core 17. The check-file workspaces (storefront-data, themes, theme-lab) all pass. The `.next` sizes move by a few KB on build noise (the build ids and timestamps differ); every page and shared first-load figure is equal or smaller.

## What changed

**Templates** (`packages/notifications`):
- `src/templates/names.ts` (names, variables, types), `orders.ts`, `account.ts`, `billing.ts`, `team-support.ts` (the texts, unchanged), `catalogue.ts` (`TEMPLATES`), `render.ts` (`TemplateError`, `escapeHtml`, `placeholdersOf`, `templateProblems`, `isTemplateName`, `renderTemplate`), `format.ts` (`formatRupees`, `formatItems`, `paymentMethodLabel`).
- `src/templates.ts` stays the entry point (package export `./templates`) and only re-exports, so the public names are the same. `MULTILINE`, `LINKS` and `PLACEHOLDER` stay private in `render.ts`. The group objects are not exported from the entry point.
- **B1's plan was corrected:** `Object.keys(TEMPLATES)` is **not** in `TEMPLATE_NAMES` order. The golden test found this on its first run. `catalogue.ts` lists the keys one by one in the **current** order, and the fixture pins that order.
- New tests: `test/templates-golden.test.ts`, `test/support/templates-golden.ts`, fixture `test/fixtures/templates.golden.json` (326 KB), and `test/support/write-templates-golden.ts` (regenerates the fixture; run it only on purpose).

**Order detail page** (`apps/seller/frontend`): new files `components/dashboard/orders/detail/{courier-form.ts, cancel-stock.ts, CourierFields.tsx, DispatchDialog.tsx, EditTrackingDialog.tsx, CancelOrderDialog.tsx, MarkCollectedDialog.tsx, AddNoteBox.tsx, OrderTimeline.tsx}`. The page keeps its default export, `OrderDetail`, `Row`, the totals block (so `tax-view.test.ts` still passes), `DetailSkeleton`, `ACTION_LABEL`, `CONFIRM_COPY`, `ActionError` and `ORDER_CHANGED_MESSAGE` (only the page uses it). One import that the move left unused (`useEffect`) was removed. `scripts/claims-allowlist.json`: the courier-names entry now points to `courier-form.ts`, where the courier list now lives. It has the same rule and the same reason; otherwise the entry would be stale and the courier list unexcused.

**Test files** (`apps/seller/backend/test`):
- products (77 tests) → `products-{create-edit,images-publishing,trash-retention,inventory,plan-limit}`.
- store-settings (91) → `store-settings-{patch,readiness,delivery-messages,fraud-returns,domain-stiletto,tax-content-fonts}`.
- storefront-orders (76) → `storefront-orders-{create,stock-validation,store-lookup,variants-tax}`.
- subscription-payments (68) → `subscription-payments-{read-request,claim-downgrade-cancel,admin}`.
- team (49) → `team-{invite-seats,accept-manage,access,settings-cashier}`.
- product-bulk (44) → `product-bulk-{import,export-duplicate,plan-channels}`.
- order-cancel (40) → `order-cancel-{access-status,stock,discount-card}`.

Each prelude (imports, stubs, hooks, helpers) became `test/support/<area>-world.ts` with its declarations exported. Every part file imports it **first**, so the modules load in the same order and every part gets the same `before/beforeEach/afterEach` hooks. The 15 helpers that more than one part uses moved into the world files. The split was done with a TypeScript-AST script outside the repo; it checked that each area's test count was equal.

## Commits

9958b16 (1) golden template test · d6803e7 (2) templates moved · d614172 (3) order page parts moved · b54a962 (4) order page pin tests + focus-refresh scan list · b78e69a (5) test state through setters (edit) · deebe64 (6) test files split (move) · (7) this report · (8) the progress line.

## Deviations

- **Order page pin tests came after the move, not before.** The pure parts were private functions inside a Next page file. Testing them before the move would have meant exporting helpers from the page, which is not allowed. The move commit is a byte-for-byte cut (only `export` keywords and imports were added), and commit 4 pins the moved code.
- `stockNoticeText` went into a pure `cancel-stock.ts`, not into `CancelOrderDialog.tsx` as B1 planned, so a node test can import it without pulling in UI code.
- **Test split needed one edit commit (5).** Tests assigned shared `let`s (`subs = [...]`, `seatLimit = 2` …: 127 sites in 6 files), and an ES import cannot be assigned. Each assignment became a setter call (`setSubs([...])`, `const setSubs = (v) => (subs = v)`), with the same value and the same moment. The script rewrote only assignments that resolve to the shared variable; it skipped shadowed locals. All 445 tests passed after this edit and before the move.
- `layer-pages.test.ts` got 7 more files in its "no focus refresh" list (stronger, nothing removed).

## Not done, reason

- Nothing. The B5 size warning should now report 0 files.

## Found but not touched

- In the moved helpers, the section banners (for example "delivery pricing") went with the helper into the world file. They are now missing above their tests in the part file (cosmetic).
- `test/support/write-templates-golden.ts` overwrites the fixture. A later batch could add a `pnpm` script name for it if the owner wants one.

## Decisions for the owner

Carried forward (unchanged, still open):
1. Void TODOs (B1 D9): A, B or C? Default: nothing changes.
2. Declaring `server-only`, `playwright`, `@axe-core/playwright` in B4: "aligning", or "adding a dependency"?
3. lucide-react and tailwind-merge: leave on their own lines (recommended), or align with a screenshot check?
4. React target for the web apps: 19.2.8 (recommended) or another 19.x patch?
5. Commission CSV guard: use the shared `csvCell`, or keep its own? (B2 kept its own.)
6. ProductForm slug preview differs from the server for accented names: fix in B6, or leave?
7. Storefront stats day keys at the CO-165 switch: keep the old UTC rows, or rewrite them?
8. CO-196 stale, CO-226 done, CO-171 already 404: for the tracker owner.
9. `"sideEffects": false` on `@markaz/contracts` so the portal and POS copies can use the shared rupee/day helpers, or keep the copies?
10. `return-actions.ts` refund-cap message without thousands separators: change it (B6), or leave it?

New from B3: none.
