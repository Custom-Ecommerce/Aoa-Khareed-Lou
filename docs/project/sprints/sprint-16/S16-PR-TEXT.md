# Title

Sprint 16: full end-to-end testing of version 1 (EP-41), 118 bugs fixed

# Body

Branch `sprint-16-testing` → `main`. Local commits only; the owner pushes and opens the PR.

## Summary

Version 1 was tested on every page, for every role, with bad input and under load. Every bug found was fixed in this branch.

- **Next.js 15.5.31**, the patched 15.5 line.
- **118 bugs fixed:** 4 P0, 9 P1, 50 P2, 55 P3.
- **New test tools** in `scripts/test/`: test data, security sweep, payload script, random clicking, and a local email outbox. No email can leave the computer while it is on.
- **No new features.** Payment gateways and mobile apps are not part of version 1.

## The bugs to know about

- **P0 (053)** An admin account could sign in on the seller side and read any store.
- **P0 (069, 070)** A page on another site could act for a signed-in seller.
- **P0 (074)** One sign-in request could stop a backend for everybody.
- **P1 (038, 044)** Shops showed and searched only the newest 24 products; the Stiletto search box did nothing.
- **P1 (084, 090)** A reload after Place order could create a second order; a refund sent again was recorded twice.
- **P1 (003, 071, 072)** The platform's own name could be taken as a store address; security headers were missing; unsafe picture files were passed on.
- **P1 (079, 080)** Shops loaded full-size pictures and the scripts of all four themes.

The full list with commits and tests is in `docs/project/sprints/sprint-16/BUGS.md`.

## What reviewers may notice

- The shade over the Stiletto hero picture is darker, so the words can be read. A person icon that did nothing is gone.
- The app has a small new collection, `planlocks`. It needs no migration.
- Security headers are new on the portal, seller backend and storefront. These apps can no longer be shown inside a frame on another site.

## Numbers

| | Sprint 13 | now |
|---|---:|---:|
| Tests | 5,314 | **5,547**, 0 failures |
| Type-check | 27/27 | **27/27** |
| Lint | 0 / 0 | **0 / 0** |
| Production builds | 5/5 | **5/5** |
| Scripts of a shop page | about 450 kB | **145 kB** plus its own theme |

**Checklist, 284 tests:** 160 PASS, 87 FIXED, 8 OWNER, 12 OWNER-DECISION, 16 DEFERRED-S17, 1 NA.

## How it was verified

- In a real Chrome, at phone and desktop width, light and dark, on production builds and a throwaway database.
- By script: every route against every role, 4,093 bad inputs, load, and scheduled jobs. All 114 pages were opened with the right logins.
- Nearly every bug has a regression test; the exceptions are named in the final report.
- Phone width was a 375 px frame, not a real phone.

## After merging

1. Run `ensure-indexes --apply`. This branch adds six indexes.
2. Set `TRUSTED_PROXY_HOPS` and `CLIENT_ADDRESS_SIGNING_SECRET`; leave `EMAIL_TRANSPORT` unset.
3. Read the owner list, the launch list and the decisions in `docs/project/sprints/sprint-16/reports/S16-FINAL_REPORT.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
