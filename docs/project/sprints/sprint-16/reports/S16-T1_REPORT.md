# Sprint 16 T1: preflight and test setup

Date 2026-12-23, computer Laptop-A, branch `sprint-16-testing`. An earlier try of T1 (log `reports/logs/T1_try1.log`) stopped at the Chrome step because it could not tell the two connected browsers apart. This run uses Browser 1, as the owner named it in the runner note.

## Counts per result (RESULTS.csv, 284 tests)

| result | count |
|---|---|
| PASS | 0 |
| FIXED | 0 |
| NA | 0 |
| OWNER | 7 |
| DEFERRED-S17 | 14 |
| OWNER-DECISION | 0 |
| OPEN | 0 |
| TODO (for later batches) | 263 |

T1 has no checklist rows of its own. It created the file and pre-marked the OWNER and DEFERRED-S17 rows.

Tests per batch: T3 33, T4 28, T5 27, T6 29, T7 37, T8 19, T9 13, T10 20, T11 24, T12 17, T13 37 (total 284).

- **OWNER (7):** 0.8 Firefox, 0.9 Android on mobile data, 0.10 Safari or iPhone, 9.7 low-end Android, 10.3 random taps on Android, 12.7 screen reader, 12.9 Edge, Firefox and Safari (the Chrome part is tested in the batches).
- **DEFERRED-S17 (14):** 7.11 (real domain and DNS) and 14.2 to 14.14 (deploy day). 14.1 stays TODO for T13, because the open-items audit can be checked in the repo.
- **NA-simulated: 0.** Every checklist line about email ("arrives", "read each one") can be checked in the simulated outbox, so none was marked NA. The real-inbox lines (14.10, 14.11) are already DEFERRED-S17. The note on 13.2 says that dark mode inside a real mail client is Sprint 17.
- Notes were added to 0.2, 0.6, 0.11 to 0.15 and 13.2 so T13 knows what T1 prepared.

## Chrome preflight: PASS
- `list_connected_browsers` showed Browser 1 (36059a39…) and Browser 2 (98bb8acf…). Both run Windows and both are marked local.
- I selected Browser 1, as the runner note says. The choice is saved in `verify/sprint-16/BROWSER.txt`, which is git-ignored.
- I opened my own tab on https://example.com, read "Example Domain" and closed the tab.
- **Marketing home** (`http://localhost:3000/`, storefront production start): it loaded and the hero was visible.
  - `read_console_messages` works and showed one **React #418 hydration error** on the home page.
  - This is not a T1 test. It is noted below for T3.
- **Window size limit on this laptop.** `resize_window` cannot reach 1366 x 800 or 375 x 812. The window stays at 1296 x 688 because the screen is 1280 x 672 CSS px at 150% scaling, so the page viewport is 1280 x 585.
  - Chrome also cannot make a window narrower than about 500 px.
  - **Workaround for phone width, proven:** in my own tab, load an iframe of 375 x 812 with the page in it, using `javascript_tool`. `innerWidth` was 375, the h1 rendered, and `scrollWidth` was 360, so nothing scrolled sideways.
  - The storefront sends no X-Frame-Options and no CSP frame-ancestors, so the iframe loads.
  - Later batches should use this harness for 375 px, and report 1280 x 585 as the desktop viewport (or 1366 / 1920 widths inside the iframe).
- The extension only opens http and https pages, not file://. To view an outbox email in Chrome, serve `verify/outbox` on localhost. Any browser opens the files directly.

## Email audit and what changed
**Before T1**
- Every email of both backends goes through `@markaz/notifications`. `enqueueNotification` writes an outbox row and sends it, and `flushOutbox` sends rows that are due.
- Both use `providerFromEnv()`: seller `lib/notifications.ts` and the `internal/notifications/flush` route, admin `lib/admin-account.ts` and its flush route.
- Env names used: `EMAIL_PROVIDER` (resend | smtp | log, empty means log), `EMAIL_FROM`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASS`.
- With no key and the launcher's `EMAIL_PROVIDER=log`, nothing is sent. The message stays only in the outbox collection (status skipped) and is not readable as a file.
- The storefront and the seller portal import only `@markaz/notifications/whatsapp`. No other code makes a Resend or SMTP provider, or loads nodemailer.

**Added**
- **Transport `outbox`** in `packages/notifications/src/providers/file-outbox.ts`:
  - It is chosen with `EMAIL_TRANSPORT=outbox`, which is checked **before** `EMAIL_PROVIDER` and every key.
  - Each email becomes two files in `EMAIL_OUTBOX_DIR` (default `<repo>/verify/outbox`, git-ignored): `<time>-<seq>-<rand>-<subject>.html` and a `.json` with to, subject, links, text and `sent: false`.
  - The row status is `skipped` and the provider is `outbox`.
  - Any other non-empty `EMAIL_TRANSPORT` gives the unconfigured provider: it fails and retries, and never sends.
  - When `EMAIL_TRANSPORT` is empty, behaviour is unchanged.
  - No SDK and no key were added.
- **`scripts/test/throwaway.mjs`** runs the owner's launcher (`scripts/dev/dev-throwaway.mjs`, unchanged) with only `EMAIL_TRANSPORT=outbox` and `EMAIL_OUTBOX_DIR` added. Later batches should start servers with `node scripts/test/throwaway.mjs <app> <build|start>` (same arguments as the launcher).
- **Tests:** 9 in `packages/notifications/test/file-outbox.test.ts`.
  - The outbox wins over full Resend and SMTP settings.
  - Unknown values are refused.
  - The files are checked, and a stubbed `fetch` is never called.
  - A guard test scans every non-test source in `apps/` and `packages/`: only the provider files and `select.ts` can make a Resend or SMTP provider, load nodemailer or name the Resend address. `select.ts` checks `EMAIL_TRANSPORT` first.
- **Proof**, with servers in production start and the outbox on:
  - Seller backend: `POST /api/auth/forgot-password` for seller-a gave file `…-aoakhareedlou-reset-your-password.json` (to seller-a@example.test, link `http://localhost:3002/reset-password?token=…`).
  - Admin backend: `POST /api/admin/password/forgot` for admin-finance gave `…-aoakhareedlou-admin-reset-your-password.json` (link to `localhost:4020`).
  - The seed's own 417 emails also landed as files (order received, new order, confirmed, on its way, delivered, return requests, staff invite, low stock).
  - All recipients are on example.test. 838 files are now in `verify/outbox`.
- The `.env.example` files were **not** edited, because this project never edits sample env files (see check-brand). `EMAIL_TRANSPORT` and `EMAIL_OUTBOX_DIR` are read through the env parameter, so `check:env` does not need them listed. They are documented here and in `throwaway.mjs`.

## Seed (`scripts/test/seed-sprint16.mjs`, plan in `scripts/test/lib/sprint16-seed-plan.mjs`)
Run it with: `node scripts/test/throwaway.mjs run apps/seller/backend node --import tsx ../../../scripts/test/seed-sprint16.mjs`. One run takes about 90 s.

- **Safety:** it refuses unless the database is local and its name contains "throwaway".
- **Idempotent:** I ran it twice, and users, stores, products, orders, reviews, members, media, tickets and blocked contacts gave identical counts (20/15/166/290/34/8/118/9/1 for the whole database).
- **Sellers:** seller A on **Growth** (seller-a@example.test) and seller B on **Free** (seller-b@example.test). Both emails are verified.
- **Team on A1:** manager, staff, support and cashier. Each was invited through `inviteMember`, which queues a real invite email to the outbox, and accepted through `acceptInvite`.
- **Admins:** owner, finance, operations and customer_support (admin-*@example.test).
- **Blocked phone:** 03009990001 on A1, through the blocklist route.
- **Stores** (all active, pictures from the Sprint 15 example-stores images, stored in `verify/example-stores-media` and served by `scripts/serve-example-stores-media.mjs` at https://localhost:4100):

| store | theme | products | categories | discounts | orders | returns | reviews | customers | contact | tickets |
|---|---|---|---|---|---|---|---|---|---|---|
| A1 s16-a1-basics | milli | 32 | 3 | 2 | 24 | 5 | 3 | 14 | 2 | 1 |
| A2 s16-a2-beauty | rang | 32 | 5 | 2 | 22 | 5 | 2 | 12 | 2 | 1 |
| A3 s16-a3-attar | noor | 32 | 4 | 2 | 22 | 5 | 2 | 14 | 2 | 1 |
| B1 s16-b1-time | stiletto | 10 | 3 | 2 | 20 | 5 | 1 | 14 | 2 | 1 |

Every store has orders in every state: 3 pending (new), 2 confirmed, 2 processing (packed), 3 dispatched (shipped), delivered, 2 cancelled and 2 returned.

- **Credentials:** they are in `verify/sprint-16/ACCOUNTS.json` (git-ignored), with one password each for sellers, team and admins. They were never printed and are reused on the next run.
- **Test pictures** for 0.15 are in `verify/sprint-16/test-pictures`: normal.jpg, ten-mb.jpg, picture.png, picture.webp, pdf-renamed.jpg and zero-byte.jpg.
- **Deviation 1:** seller B has **10 products, not 30+**. The Free plan allows 10, and seeding more would make a state that the product rules cannot produce.
- **Deviation 2:** the team sits on store A1. Seats are counted per store: Growth gives 3 staff seats, and the cashier holds a cashier seat.
- **Deviation 3:** the database also still holds the older demo and example-stores data from Sprints 9 to 15. It was left alone; the new data uses the `s16-` slugs.
- **Deviation 4:** ten-mb.jpg is a JPEG padded to 10 MB with zero bytes.

## Bugs
None were found or fixed in T1's own scope (0/0).

Found outside T1, not touched:

- **React #418 hydration error** on `/` (storefront production build, console of the marketing home). It belongs to T3 (test 2.1). It may be caused by a browser extension, so T3 should check it in a tab with the extensions off, or with the existing prod hydration probe.

## Files
- **New:**
  - `packages/notifications/src/providers/file-outbox.ts`
  - `packages/notifications/test/file-outbox.test.ts`
  - `scripts/test/throwaway.mjs`
  - `scripts/test/seed-sprint16.mjs`
  - `scripts/test/lib/sprint16-seed-plan.mjs`
  - `apps/seller/backend/test/sprint16-seed-plan.test.ts`
  - `docs/project/sprints/sprint-16/BUGS.md`, `RESULTS.csv`, `PROGRESS.txt`, this report
- **Changed:** `packages/notifications/src/providers/select.ts`, `src/index.ts`, `src/types.ts` (a comment).
- **Git-ignored:** `verify/sprint-16/BROWSER.txt`, `ACCOUNTS.json`, `tools/` (checklist parser and RESULTS generator), `test-pictures/`, and `verify/outbox/`.

## Commits
- 847f41a feat(notifications): simulated email outbox for testing (EMAIL_TRANSPORT=outbox)
- 8685421 test(setup): Sprint 16 throwaway seed and outbox launcher wrapper
- the next commit holds the docs: this report, RESULTS.csv, BUGS.md and PROGRESS.txt

## Checks (after the last source edit)
- **Type-check:** `pnpm -r run type-check` passes in all 27 workspaces. `pnpm typecheck` (turbo) could not start: the turbo binary fails with `spawn UNKNOWN` on this PC. This is a tool problem, not the code; T13 should run the turbo form or use `pnpm -r`.
- **Tests:** every workspace has **5,390** tests and checks, **0 failed** (baseline 5,314).
  - Counted from the `pnpm -r run test` log with `scripts/dev/sum-tests.cjs`; node test counts, jest totals and check files are added together.
  - notifications went from 76 to 85 (+9) and seller-backend gained +5 (2,467 now).
  - No flaky re-run was needed.
- **Guards:** all 10 green (claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports, size).
- **Lint:** seller-backend has 0 warnings and 0 errors. notifications has no lint script.
- **Builds:** seller-backend and admin-backend production builds pass, one at a time. The first seller-backend build failed because a regex match group can be undefined under the app's strict index typing; that was fixed before the commit. The storefront, seller-portal and admin-frontend builds were not needed, because they only import `@markaz/notifications/whatsapp`, which did not change.
- **Knowledge graph:** `python -m graphify update .` fell back to sequential mode and hit my 5-minute limit. graphify-out is git-ignored, so nothing depends on it.
- **Servers:** stopped with `scripts/dev/stop-servers.sh`. My Chrome tabs are closed.

## Not done, reason
- I could not get a 1366 x 800 or 375 x 812 window, because the screen is smaller and Chrome has a minimum window width. The iframe workaround is described above.
- I did not open an outbox HTML file in Chrome, because the extension cannot open file:// addresses. The files can be opened directly.

## Decisions for the owner
No earlier batch reports exist. New ones:

1. **Start servers through the outbox wrapper or the launcher?** The owner's launcher (`scripts/dev/dev-throwaway.mjs`, git-ignored, which this project must not edit) does not set `EMAIL_TRANSPORT`. Without the wrapper, emails are still never sent (`EMAIL_PROVIDER=log` and the keys are blanked), but they are not written as files either.
   - Option A: later batches use `node scripts/test/throwaway.mjs …`.
   - Option B: the owner adds `EMAIL_TRANSPORT: "outbox"` to the launcher's `closed` block.
   - **Recommendation: B**, so every way of starting a server writes the files. Until then the batches use the wrapper.
2. **Test viewport on Laptop-A.** The largest real window is 1280 x 585 CSS px, and phone widths only work through the 375-px iframe harness.
   - Option A: accept this for Sprint 16.
   - Option B: lower Windows display scaling to 100% for the testing days, which gives a real 1366 x 800 window.
   - **Recommendation: A**, and note the viewport in every result.
