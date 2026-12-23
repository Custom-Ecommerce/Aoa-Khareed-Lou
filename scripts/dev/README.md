# scripts/dev: local dev tools of the owner's PC

Old path: `sprint-15-prompts/tools/` (moved here on 2026-12-23, repo reorganize R1). An old prompt that says `sprint-15-prompts/tools/<file>` means `scripts/dev/<file>`.

Only this README is in git (`.gitignore`: `scripts/dev/*`, `!scripts/dev/README.md`). The tools hold this PC's absolute paths and a local test admin login
(`b9c-admin.json`), so they stay local. Run them from the repo root.

## The working scripts

| Script | What it does |
|---|---|
| `dev-throwaway.mjs` | Starts ONE app against the local throwaway database only: `node scripts/dev/dev-throwaway.mjs <seller-backend\|seller-portal\|storefront\|admin-backend\|admin-frontend> [dev\|build\|start]`, or `make-admin`, or `run <dir> <command>`. Reads the database from `verify/env.txt` and refuses anything that is not a local database with `throwaway` in its name. |
| `stop-servers.sh` | Stops whatever listens on the five app ports (3000, 3002, 4001, 4010, 4020): `bash scripts/dev/stop-servers.sh`. |
| `run-checks.sh` | Every check that needs no server: type-check and lint of every workspace, all tests, every guard. Prints a summary. |
| `build-all.sh` | Builds the five web apps one at a time (starts the seller backend for the storefront build, stops everything at the end). |
| `sum-tests.cjs` | Sums the test counts per workspace from a saved `pnpm -r run test` log: `node scripts/dev/sum-tests.cjs <log>`. |
| `set-platform-font.sh` | Sets or clears the platform font pairing in the throwaway database. |
| `reset-site-content.mjs` | Empties the two Site content collections of the throwaway database so the seed can run again. |
| `seed-detail-records.mjs` | Adds one article, page, ticket and customer record to the demo store (throwaway database). |
| `media-https.mjs` | Serves the example stores' local pictures at https://localhost:4100, read-only. |
| `brand-raster.mjs` | Draws the brand SVGs into PNG and ICO files (headless Edge on port 9333); see `brand/README.md`. |
| `contrast.mjs`, `tokens.mjs`, `usage.mjs` | Colour contrast helpers and a read-only count of colour utility classes. |

## Scratch tools of Sprint 15 phases (kept for history)

Screenshots, probes and proofs of earlier phases, most of them in headless Edge on port 9333: `shoot*.mjs`, `jobs-*.mjs` and `jobs-*.json` (screenshot job lists),
`res-*.json` and `routes-*.json` (their results), `film-*`, `frames-p6.mjs`, `hero-previews.mjs`, `looks-*.mjs`, `*-proof.mjs`, `cls-*.mjs`, `dbg-*.mjs`, `hyd-p10.mjs`,
`kb-p9.mjs`, `kb-p10.mjs`, `lh-p9.mjs`, `lh-p10.mjs`, `trace-p10*.mjs`, `measure-*.mjs`, `wrap-check.mjs`, `pics-p8.mjs`, `nav-*.mjs`, `p4-*.mjs`, `e2e-*.mjs`,
`audit-pages-p7.mjs`, `site-content-run.mjs`, `site-theme-proof.mjs`, `chips-proof.mjs`, `clear-cookies.mjs`, `contact-sheet.mjs`, `sheet.mjs`, `swatch.mjs`, `palettes.*`,
`to-webp.mjs`, `make-theme-previews.mjs`, `report-table.mjs`, `probe*.js*`, `check-all-p*.sh`, `font-*.m*s`. Their output folders moved to `docs/project/sprints/sprint-15/`.
