# Documents

Since the repo reorganize (R1, 2026-12-23) the repository root keeps only code and config; every document and project file is under `docs/`.
The full old path -> new path list: [project/reports/REORG_MAP.md](project/reports/REORG_MAP.md).

## What is where

| Path | What it is | State |
| --- | --- | --- |
| [../README.md](../README.md) | What the platform is, apps, packages, running and checks | current |
| [setup/SETUP.md](setup/SETUP.md) | The deploy step by step (accounts, environment variables per app, database and indexes, first-deploy steps, domains and purge settings, jobs), local development, how each feature works | current (reordered by deploy steps in Sprint 13) |
| [architecture/ARCHITECTURE.md](architecture/ARCHITECTURE.md) | Apps, packages, ports, data flow, the caching layer, what is V1 and what is V2 | current (Sprint 13) |
| [architecture/ROUTE_MAP.md](architecture/ROUTE_MAP.md) | Every page and API route of the five web apps, with methods | current (2026-12-23 snapshot) |
| [architecture/CAPABILITY_MAP.md](architecture/CAPABILITY_MAP.md) | Admin levels and seller roles, and what each route needs | current (2026-12-23 snapshot) |
| [api/api-v1.md](api/api-v1.md) | The read-only public API for store owners' tools (the seller portal serves a word-for-word copy) | current |
| [api/mobile-api-v1.md](api/mobile-api-v1.md) | The frozen API of the two Android apps | current |
| [api/mobile-performance.md](api/mobile-performance.md) | Speed budgets and release checks of the seller app | current; the device measurements are still open |
| [themes/THEME_STANDARD.md](themes/THEME_STANDARD.md) | The rules every store theme follows | rules current; **outdated introduction** (it speaks of the new Milli as Theme Lab only; all four themes are live) |
| [themes/B9_PLAN.md](themes/B9_PLAN.md) | The approved plan that connected the four themes (2026-11-30) | **outdated**: a plan, since carried out. Kept for its decisions D-130 to D-132 |
| `themes/{milli,noor,rang,stiletto}/` | Design briefs, asset lists, data maps and polish plans of each theme | **outdated**: working notes from building the themes |
| `project/tracker/index.html` | The owner's project tracker (open in a browser); `project/tracker/versions/` holds its version pages and backlogs, `project/tracker/csv-files/` (local, not in git) its source data | the owner's files |
| `project/sprints/sprint-12/`, `project/sprints/sprint-13/` | Sprint prompts, progress lines and batch reports (in git) | history |
| `project/sprints/sprint-9/`, `project/sprints/sprint-10/`, `project/sprints/sprint-11/`, `project/sprints/sprint-15/` | Older sprint prompts, reports and screenshots (local only, not in git) | history |
| `project/reports/` | Reorganize map and report (in git); older loose reports `project/reports/S678_AUDIT_REPORT.txt`, `project/reports/S8-B3_REPORT.txt`, `project/reports/VERIFY_REPORT.txt` (local only) | history |
| [../scripts/dev/README.md](../scripts/dev/README.md) | The local dev tools (throwaway launcher, stop servers, checks); old path `sprint-15-prompts/tools/` | current |
| [../brand/README.md](../brand/README.md) | The logo and brand source files | current |
| [../scripts/smoke/README.md](../scripts/smoke/README.md) | The smoke script for running apps | current |

Nothing has been deleted. Folders that stay in the root on purpose: `verify/` and `graphify-out/` (ignored tool output).
