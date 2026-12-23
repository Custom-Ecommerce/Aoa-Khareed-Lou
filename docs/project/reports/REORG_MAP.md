# Repo reorganize (R1): old path -> new path

Decided by the owner on 2026-12-23. The root keeps only code and config; documentation and project files live under `docs/`.
Tracked files move with `git mv` (history kept); untracked or ignored folders move with a plain `mv`. Nothing is deleted.

| Old path | New path | In git? | Files (before) |
|---|---|---|---|
| `SETUP.md` | `docs/setup/SETUP.md` | tracked | 1 |
| `docs/ARCHITECTURE.md`, `docs/ROUTE_MAP.md`, `docs/CAPABILITY_MAP.md` | `docs/architecture/` | tracked | 3 |
| `docs/api-v1.md`, `docs/mobile-api-v1.md`, `docs/mobile-performance.md` | `docs/api/` | tracked | 3 |
| `docs/themes/` | `docs/themes/` (stays) | tracked | 22 |
| `docs/README.md` | `docs/README.md` (stays, rewritten as the index) | tracked | 1 |
| `index.html` (tracker) | `docs/project/tracker/index.html` | tracked | 1 |
| `versions/` | `docs/project/tracker/versions/` | tracked | 19 |
| `csv-files/` | `docs/project/tracker/csv-files/` | ignored | 58 |
| `sprint-9-prompts/` | `docs/project/sprints/sprint-9/` | ignored (local exclude) | 73 |
| `sprint-10-prompts/` | `docs/project/sprints/sprint-10/` | ignored (local exclude) | 23 |
| `sprint-11-prompts/` | `docs/project/sprints/sprint-11/` | ignored (local exclude) | 832 |
| `sprint-12-prompts/` | `docs/project/sprints/sprint-12/` | tracked | 13 |
| `sprint-13-prompts/` | `docs/project/sprints/sprint-13/` | tracked (73) + ignored logs (10) | 83 |
| `sprint-15-prompts/` (without `tools/`) | `docs/project/sprints/sprint-15/` | ignored (local exclude) | 3516 |
| `sprint-15-prompts/tools/` | `scripts/dev/` | ignored (`.gitignore`, except `scripts/dev/README.md`) | 161 |
| `S678_AUDIT_REPORT.txt`, `S8-B3_REPORT.txt`, `VERIFY_REPORT.txt` | `docs/project/reports/` | ignored (`*_REPORT.txt`) | 3 |

Stay where they are: `README.md`, `CLAUDE.md`, `.github/`, `.claude/`, `.gitattributes`, `.gitignore`, `.nvmrc`, `package.json`, `pnpm-lock.yaml`,
`pnpm-workspace.yaml`, `turbo.json`, `apps/`, `packages/`, `themes/`, `scripts/`, `brand/`, `docs/`, and the ignored tool output `verify/` and `graphify-out/`.

Counts before the move: 3807 tracked files; 4676 untracked or ignored files in the folders that move (csv-files 58, sprint-9 73, sprint-10 23,
sprint-11 832, sprint-15 3677 of which tools 161, sprint-13 logs 10, loose reports 3).
