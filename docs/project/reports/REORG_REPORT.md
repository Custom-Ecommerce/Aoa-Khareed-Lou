# Repo reorganize (R1): report

Branch `repo-organize` from `main` (`bf1f02c`, Sprint 13 merged: contains `7308250` S13-B8). Local commits only, nothing pushed. 2026-12-23.

## Final map

The full map is in [REORG_MAP.md](REORG_MAP.md). Summary:

| Old | New | How |
|---|---|---|
| `SETUP.md` | `docs/setup/SETUP.md` | git mv |
| `docs/ARCHITECTURE.md`, `ROUTE_MAP.md`, `CAPABILITY_MAP.md` | `docs/architecture/` | git mv |
| `docs/api-v1.md`, `mobile-api-v1.md`, `mobile-performance.md` | `docs/api/` | git mv |
| `index.html`, `versions/` | `docs/project/tracker/` | git mv |
| `csv-files/` | `docs/project/tracker/csv-files/` | mv (ignored) |
| `sprint-12-prompts/`, `sprint-13-prompts/` | `docs/project/sprints/sprint-12/`, `sprint-13/` | git mv (the 10 ignored sprint-13 logs moved with the folder) |
| `sprint-9-prompts/`, `sprint-10-prompts/`, `sprint-11-prompts/`, `sprint-15-prompts/` (without tools) | `docs/project/sprints/sprint-9/`, `sprint-10/`, `sprint-11/`, `sprint-15/` | mv (ignored) |
| `sprint-15-prompts/tools/` | `scripts/dev/` | mv (ignored, only `scripts/dev/README.md` is tracked) |
| `S678_AUDIT_REPORT.txt`, `S8-B3_REPORT.txt`, `VERIFY_REPORT.txt` | `docs/project/reports/` | mv (ignored by `*_REPORT.txt`) |

The root now holds: README.md, CLAUDE.md, .github, .claude, .gitattributes, .gitignore, .nvmrc, package.json, pnpm-lock.yaml, pnpm-workspace.yaml, turbo.json,
apps, packages, themes, scripts, brand, docs, verify (ignored), graphify-out (ignored), plus node_modules/.turbo (ignored) and the owner's untracked `.run-reorg.mjs`.

## Counts before and after

| | Before | After |
|---|---:|---:|
| Tracked files (`git ls-files`) | 3807 | 3810 = 3807 + 3 new (REORG_MAP.md, scripts/dev/README.md, this report). 0 deleted |
| Renames (main..HEAD) | | 113: 107 byte-identical, 6 moved and edited (SETUP.md, ARCHITECTURE.md, ROUTE_MAP.md, sprint-13 00_CONTEXT.txt, README-RUN.txt, run-sprint-13.mjs) |
| csv-files | 58 | 58, identical to the backup (`diff -r`) |
| sprint-9 / 10 / 11 | 73 / 23 / 832 | 73 / 23 / 832, identical to the backup |
| sprint-15 without tools | 3516 | 3516, identical to the backup |
| tools -> scripts/dev | 161 | 161 + README.md; 10 files edited on purpose (paths, below), the rest identical |
| sprint-13 ignored logs | 10 | 10, same md5 |
| loose reports | 3 | 3, same md5 |
| verify/, graphify-out/ | 2060, 513 | not moved |

Backup copy (taken before any move, copy not move): a folder named `_backup-before-reorg` next to the repo, with csv-files, sprint-9/10/11/15-prompts and verify. File counts matched the source.

## Commits

- `6c12323` (0) map and counts before
- `573402b` (a) docs groups and SETUP.md (renames only)
- `78388ad` (b) tracker index.html and versions/ (renames only); csv-files moved alongside
- `1c7c4de` (c) sprint-12 and sprint-13 (renames only); sprint-9, 10, 11, 15 moved alongside
- `17f32fd` (d) tools -> scripts/dev: `.gitignore` and `scripts/dev/README.md` (the tools themselves are ignored)
- (e) loose reports: no commit (all three are ignored files)
- `1aadb8d` (f) references in code, guards and tests
- `58d4bd1` (g) references in docs, docs index, sprint-13 runner
- (h) this report

## Every reference changed

Code, guards, tests (f): `scripts/check-brand.mjs` (SKIP_PREFIX `docs/project/sprints/sprint-15/`, `docs/project/tracker/`; root `index.html` no longer in SKIP_FILE; sprint-12/13 still scanned),
`scripts/check-file-size.mjs` (skips `docs/project/` and `scripts/dev/` instead of `versions/` and `sprint-*`), `scripts/lib/example-stores-catalogue.mjs` (comment),
`apps/seller/backend/test/brand-rename.test.ts` (asserts the new tracker and sprint-15 paths are skipped: same three checks), `apps/seller/backend/test/api-keys.test.ts`, `api-v1.test.ts`
(read `docs/api/api-v1.md`), `apps/seller/frontend/test/api-keys-view.test.ts` (compares the served copy with `docs/api/api-v1.md`), `apps/seller/frontend/lib/api-keys-view.ts` (comment; the URL `/docs/api-v1.md` is unchanged),
comments only: `apps/seller/backend/scripts/mark-sellers-verified.mjs`, `.../api/internal/media/orphans/route.ts`, `.../lib/media-sweep.ts`, `apps/{admin,seller}/mobile/metro.config.js`,
`apps/admin/mobile/src/push.ts`, `apps/seller/mobile/src/{api,perf,push}.ts`, `packages/mobile-kit/src/core/session.ts`, `brand/build-brand.mjs`.

Docs and config (d, g): `.gitignore`, `README.md`, `docs/README.md` (rewritten as the index), `docs/setup/SETUP.md`, `docs/architecture/ARCHITECTURE.md`, `docs/architecture/ROUTE_MAP.md`,
`docs/themes/{milli,noor,rang}/DESIGN_BRIEF.md`, `brand/README.md`, `apps/theme-lab/README.md`, `apps/{admin,seller}/mobile/README.md`, `apps/storefront/public/website/shots/SOURCES.md`,
`docs/project/sprints/sprint-13/run-sprint-13.mjs` (DIR), `README-RUN.txt`, `00_CONTEXT.txt` (one new first line).

Not in git: `.git/info/exclude` (local) now lists `docs/project/sprints/sprint-9/`, `-10/`, `-11/`, `-15/` instead of the old folder names. Tools in `scripts/dev/` with old paths in their code:
`film-build.mjs`, `film-capture.mjs`, `film-capture-pos.mjs`, `jobs-p5d.mjs`, `jobs-p7b-shots.mjs`, `jobs-portal.mjs`, `p4-content.mjs`, `sheet.mjs`, `swatch.mjs`, `font-metrics-p10.mts`.
`package.json` and `.github/workflows/ci.yml` named none of the moved paths (no change needed). `dev-throwaway.mjs`, `run-checks.sh`, `build-all.sh`, `stop-servers.sh` needed no change
(absolute repo root, or `../..` from a folder at the same depth).

## Checks (after the last code edit)

| Check | Result |
|---|---|
| Docs links and anchors (README.md, CLAUDE.md, docs/**/*.md without the history folders) | 29 files, 106 relative links, 72 anchors, 0 broken |
| Backticked paths | no new miss compared with `main`: the remaining ones are package names and app-relative paths that were there before, plus the old names on purpose in REORG_MAP.md and docs/README.md |
| `pnpm install --frozen-lockfile` | exit 0 |
| Type-check | 27/27 workspaces, exit 0 |
| Tests, every workspace | **5,314** (5,152 node + 162 jest), 0 failed; check files 41 + 21 passed. Same as the Sprint 13 baseline. No flaky failure this run |
| Guards | 7/7 (claims, tokens, contrast, page-wrappers, env, motion, brand: 3105 files) + 3 (boundaries 2740 files, route-exports 675, size 2689 files, none over 800) |
| `pnpm lint` | exit 0, turbo 10/10, no warnings |
| Dev launcher | `node scripts/dev/dev-throwaway.mjs seller-backend start`: 200 from `/api/storefront/v1/platform-theme` after about 4 s; stopped with `bash scripts/dev/stop-servers.sh` (port closed afterwards) |
| Storefront build | `node scripts/dev/dev-throwaway.mjs storefront build`: exit 0, 131 s, 28 static pages, first load JS shared 104 kB |

No group had to be reverted.

## Left on purpose

- Text inside moved sprint prompts, reports, csv files and the tracker html is unchanged (history). Their old paths (for example `sprint-15-prompts/tools/...`) are explained by `scripts/dev/README.md` and the new first line of sprint-13 `00_CONTEXT.txt`.
- The tracker html still links to `versions/` the old way, untouched.
- `apps/{admin,seller}/frontend/.env.example` say "see SETUP.md" (bare name): env files are never edited by this project.
- JSON job and result files in `scripts/dev/` (`jobs-*.json`, `res-*.json`) keep their old output paths: they are recorded runs.
- `.claude/launch.json` and `.run-reorg.mjs` (owner's untracked files): not touched. `.run-reorg.mjs` reads the prompt path `sprint-13-prompts/R1_REORGANIZE.txt`, which now lives in `docs/project/sprints/sprint-13/`.
- `verify/` and `graphify-out/` stay in the root, as decided.

## Decisions for the owner

1. `scripts/dev/` is ignored in `.gitignore` (only its README is tracked), because the tools hold this PC's paths and a test admin login. The root README tells new developers to use `dev-throwaway.mjs`, which a fresh clone does not have. Should a clean copy of `dev-throwaway.mjs` and `stop-servers.sh` (without the absolute path) go into git?
2. Old sprint folders 9, 10, 11 and 15 are ignored only through the local `.git/info/exclude`, as before. Move those rules into `.gitignore` so other clones ignore them too?
3. `.run-reorg.mjs` says to delete it after the reorganize: yours to delete.
4. The backup folder `_backup-before-reorg` (next to the repo) can be deleted once you have checked.
