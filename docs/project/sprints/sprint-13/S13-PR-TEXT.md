# Sprint 13: code quality and refactoring (EP-37)

Branch `sprint-13-refactor` → `main`. Local commits only; the owner pushes and opens the PR.

## What this PR does

The code is easier and safer to change, and users see the same thing, except for the approved changes listed below.

- **B2 Shared helpers.** One request-body reader (`@markaz/platform-kit/http-body`). Every old reader keeps its own answer through options. Shared rupee and Pakistan-day helpers are in `@markaz/contracts`. Support pagination uses the shared parser. Pin tests were written first. Error mapping and the CSV guard were **not** merged, because the copies answer differently on purpose.
- **B3 Big files split.** Files over 800 lines went from 9 to 0.
  - The notification templates moved into `src/templates/`, behind a byte-identical golden test.
  - The seller order detail page went from 1,227 to 532 lines.
  - Seven big seller-backend test files became 28 files. The test names and counts are the same.
- **B4 Dependencies aligned.** Each family is in its own commit: mongoose, jose, zustand, the undeclared imports, typescript, @types/node, react (one web version, 19.2.9) and eslint 9.
  - lucide-react and tailwind-merge stay where they are, because moving them is a visible change.
- **B5 Guard rails.**
  - Three new checks: `check:boundaries` (import boundaries), `check:route-exports` (Next route files export only what Next reads) and `check:size` (800-line warning). They run in `pnpm lint` and in CI.
  - Stricter TypeScript flags.
  - 68 unused names removed.
- **B6 Approved visible fixes**, each with before/after proof in `sprint-13-prompts/reports/b6-proof/`:
  - Pakistan days in analytics and dashboard counters (CO-165, CO-185).
  - Stiletto light mode reaches AA (CO-161, CO-208). Stiletto also gets 44 px touch targets (CO-167), readable checkout errors (CO-168) and a newsletter focus ring (CO-169).
  - farooq answers 404 like any unknown theme (CO-171).
- **B7 Docs.**
  - New: `docs/ARCHITECTURE.md`, `docs/ROUTE_MAP.md` and `docs/CAPABILITY_MAP.md`.
  - `SETUP.md` is reordered as deploy steps.
- **B8 Final check.** All gates were verified. SETUP Part B now has the first local run in order (V-07).

Mobile (V2) code was not refactored. `MOBILE_API_ENABLED` stays off. CO-228 removals were not made (owner: after launch).

## Numbers (B1 baseline → B8)

| | B1 | B8 |
|---|---:|---:|
| Tests | 5,259 | **5,314**, 0 failures |
| Test time (sequential) | 666 s | **526 s** |
| Type-check | 27/27, 223 s | **27/27, 145 s** |
| Lint | 0 / 0 | **0 / 0** (+3 guard-rail checks) |
| Guards | 7/7 | **7/7** |
| Builds | 5/5, 343 s | **5/5, 321 s** |
| `.next` total (KB) | 91,621 | **91,473** |
| Files over 800 lines | 9 | **0** |

**Bundle deviation (+1 kB):**
- Storefront marketing `/`: 116 → 117 kB. `/themes`: 112 → 113 kB.
- The two backends' own pages: shared JS 101 → 102 and 102 → 103 kB.

Every seller-portal page, every admin page, the storefront store pages (448 kB) and the shared JS of the three user-facing apps are equal or smaller. The likely cause is the React 19.2.9 security move (B4); this was not proven with a separate build. It is listed for the owner.

## Gates

V-01 to V-07: see `sprint-13-prompts/reports/S13-B8_REPORT.md`. In short:
- **V-02:** 375 px checks in headless Edge passed. 19 seller-portal pages, the order detail page and its cancel dialog, 13 admin pages and 10 storefront pages loaded with 0 console errors and no horizontal overflow. A COD order was placed and confirmed.
- **V-02 on a real Android phone: not done** (no device in this session).
- **V-04:** partly met. Totals and times are better; the +1 kB items above are the exception.
- **V-01, V-03, V-05, V-06 and V-07: met.**

## Decisions for the owner

The open list (23 items) is in the B8 report. The most urgent:
- upgrade `next` 15.5.27 to 15.5.29 or later before launch (critical advisory);
- the void TODO option (A/B/C);
- accept the +1 kB items.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
