# S13-B9 Two small owner decisions: report

Branch `sprint-13-refactor`. 1 work commit plus 1 report commit, both local (not pushed). The owner's own files were not edited or staged. No application code and no dependency changed.

## Summary

- **Root `package.json` description** (decision 23): it now says "AoaKhareedLou: multi-tenant online-store platform for sellers in Pakistan (pnpm + turbo monorepo of Next.js apps)."
- **New root script `pnpm migrate:admin-levels`** (decision 21): it runs the existing `scripts/migrate-admin-levels.mjs` through the contracts package with `--import tsx`, like the other deploy scripts. The script file itself was not changed.
- **`SETUP.md`**: row 3 of the deploy table names the root script, and the Admin levels section no longer sends the reader to the general form. `docs/ARCHITECTURE.md` never mentioned this script, so it was not changed.
- **One check is red in the working folder, and not because of this batch:** `check:brand` and its seller backend test fail on the untracked file `sprint-13-prompts/R1_REORGANIZE.txt` (see below). The committed tree passes.

## Proof of the script

| Run | Result |
|---|---|
| `node sprint-15-prompts/tools/dev-throwaway.mjs run . pnpm migrate:admin-levels` | **exit 0**: "admin accounts: 2, already with a level: 2, to become owner: 0", "dry run: nothing was changed" |
| Database name without `throwaway` (a closed local port, no real database) | exit 1, refused before connecting: "Add --i-know-this-is-real to run on it. Nothing was changed." |
| The same with `-- --apply` | exit 1, the same refusal |
| The same with `-- --i-know-this-is-real` | the flag reaches the script: it goes past the name rule and fails only on the closed port |

`--apply` was never run against a database that answers.

## Docs checks

The B7 checker was a one-off kept outside the repo, so it was written again for this batch. It covers `SETUP.md`, `README.md` and `docs/*.md`: 134 relative links, 72 in-page anchors and 141 paths in backticks.

- No broken link and no broken anchor.
- 8 paths do not exist as written, all on purpose: the "scripts that pointed to missing files" history table, and `scripts/create-admin.mjs` / `scripts/check-tokens.mjs`, which are named relative to their app folder.
- Every root script named in `SETUP.md`, `README.md` and `docs/ARCHITECTURE.md` exists.

## Numbers (B1 method, one workspace at a time)

| | B8 | **B9** |
|---|---:|---:|
| Tests | 5,314 | **5,314** (no test added, changed or removed); 1 fails in the working folder, see below |
| Test time (sequential) | 526 s | **533 s** (no source change; noise) |
| Type-check | 27/27, 145 s | **27/27, 0 errors, 154 s** |
| Lint | 0/0 | **0 warnings / 0 errors** (turbo 10/10, from cache) |
| Guards | 7/7 + 3 | **7/7 + 3** before the new file appeared; `check:brand` is red in the working folder after it |
| Builds | 5/5 | **0**: no app was touched |

Check files (not counted): storefront-data 41/41, stiletto 7/7, theme-lab 7/7, rang 3/3, milli 2/2, noor 2/2.

**Seller backend, first run: 2 of 2,462 tests failed. The suite was re-run once: 1 failed.**

1. `storefront-events.test.ts` "a flood from one address to one store is 429 …" answered 200. This is the flake already listed as decision 13. It passed on the re-run.
2. `brand-rename.test.ts` "the repository is clean …" failed in both runs, only because of `sprint-13-prompts/R1_REORGANIZE.txt`:
   - The file appeared while the tests were running. `check:brand` had passed a few minutes earlier with this batch's edits in place (3,100 files).
   - Its lines 10 and 49 spell out the full path of the backup folder, and the parent folder's name is the old word the guard looks for.
   - It is the owner's untracked file, so it was not edited, and the guard was not loosened.
   - `check:brand` run in a fresh clone of commit `63ea050` (without the untracked files): **OK**.

## Not done, reason

- **A green `check:brand` in the working folder:** it needs a change to the owner's file (decision 26).
- **No build:** no app source changed.

## Files and commits

- `63ea050` (1): `package.json` (the description and one script line), `SETUP.md` (two lines).
- (2): this report and the progress line.

## Decisions for the owner

Done in this batch: 21 (root script) and 23 (description).

Carried forward (still open, same numbers):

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
13. Flaky `storefront-events` "flood … 429": add it to CO-214? (It failed once in B9 and passed on the re-run.)
14. Remaining strict flags: plan them for a later sprint?
15. Give the storefront its own test runner, so the 20 boundary exceptions can go?
16. Move the seller capability matrix into a package the portal may depend on?
17. ESLint flat config migration: which sprint?
18. Stiletto header at 375 px with 44 px icons, and the 12 px taller checkout header: accept, or tighten later?
19. `--form-border` and the platform promo banner's "Shop now" are below the target: new carry-over rows?
20. CO-228 removal after launch (B7 evidence)?
22. Refresh the route and capability maps each sprint, or add a generator with a check?

From B8:

24. Gate V-02 on a real Android phone: who runs it, and when (before the merge or in Sprint 16)?
25. The smoke script's exit-time crash on Windows with Node 24: fix it (close the fetch dispatcher before exiting), or accept it because CI runs on Linux?

New from B9:

26. `sprint-13-prompts/R1_REORGANIZE.txt` turns `check:brand` red. Write the backup folder on lines 10 and 49 without the full path (for example "a folder `_backup-before-reorg` next to the repo") **before that file is committed**, otherwise CI fails.
