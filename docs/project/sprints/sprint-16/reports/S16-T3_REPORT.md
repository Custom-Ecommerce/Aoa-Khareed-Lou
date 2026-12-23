# Sprint 16 T3: marketing site, sign-up and onboarding (checklist sections 2 and 3)

Date 2026-12-23 and 24, computer Laptop-A (Chrome "Browser 1"), branch `sprint-16-testing`, production builds.

The first T3 session was cut off by the usage limit after four bug fixes. This session read its log, kept its results and finished the rest. All 11 fixes were retested on rebuilt apps in this session, in Chrome except for two parts: the new email text (008) was read in the outbox file, and the stores for 003 and 004 were created through the portal's API and then looked at in Chrome.

## Counts (33 tests)

| result | count | tests |
|---|---|---|
| PASS | 16 | |
| FIXED | 13 | 2.5, 2.6, 3.1, 3.2, 3.3, 3.5, 3.6, 3.9, 3.10, 3.11, 3.13, 3.14, 3.15 |
| NA | 1 | 2.16 (there is no newsletter form in version 1) |
| OWNER | 1 | 2.3 (the four legal pages say "not published yet") |
| OWNER-DECISION | 2 | 2.4 (no theme preview), 2.17 (no cookie notice) |
| DEFERRED-S17, OPEN | 0 | |

A note for every test is in RESULTS.csv.

## Bugs: 11 found, 11 fixed

| id | severity | what | commit |
|---|---|---|---|
| 001 | P2 | two footer links went nowhere in the Editorial and Playful 3D themes | 96801ed |
| 002 | P2 | sign-up answered only "Invalid request" | dd1ffc7 |
| 003 | P1 | a seller could take the platform's own name as store address | 069d5c8 |
| 004 | P3 | "1 stores" wording | e21232b |
| 005 | P2 | login after a lost session never returned to the page | e6f1e54 |
| 006 | P2 | no request to verify the email right after sign-up | 0af8d4a |
| 007 | P3 | "6 of 6 done. Finish the steps" | d6f8c74 |
| 008 | P3 | link lifetime in English inside the Urdu half of emails | 330df8c |
| 009 | P2 | login answered "Invalid request" for a malformed email | 3b9281d |
| 010 | P3 | "All seats are in use" on a plan with no seats | a891bbf |
| 011 | P2 | "Return to Platform" looped on a suspended or not yet live store | 5fdab4e, 369f96e (test moved) |

Each has a regression test that failed first (named in BUGS.md). No existing test was weakened. One existing test, `plan-store-limit.test.ts`, had its expected text corrected for bug 004.

**The return path (005) is not an open redirect:** only a page of the form `/s/<store id>/...` on the portal itself is followed. Other values are ignored, and tests cover this.

## How it was tested
- **Viewport:** desktop is 1280 wide (this laptop's limit). 375 px uses the iframe method from T1.
- **Theme sweep:** Dusk 12 pages, Editorial and Playful 3D 10 pages each, in light and dark at both widths. Light and dark were set through the site's own theme control. This sweep ran before the fixes; the home page of Editorial and Playful 3D was looked at again after them.
- **Partly by script:** the crawl, the login rate limit, the second session (3.7), the owner's role change (3.16), the go-live refusals (3.12) and the expired links.
- **Emails:** all read in `verify/outbox`. Nothing was sent.
- **React #418 from T1 and T2:** not seen on a cold server start in either session.
- **Test data changed (throwaway database only):**
  - The 10 Site content sections were removed and seeded again, because 7 still held the old product name.
  - Test accounts `t3-*@example.test` and their stores were added. The store `t3-mug-store` is left suspended.
  - Its address was changed by script, because it had taken the reserved name before fix 003.
  - The website theme is back on Editorial, Candyland, Cinzel.

## Not done, reason
- The 8-hour session end was not waited for. Missing and revoked sessions were tested instead.
- The Windows reduced-motion setting was not toggled. The site's own motion choice was used.

## Found, not touched
1. **For T5 or T7:** a cashier sees "Edit" and the row menu on the Products page. The backend refuses the change (403), so it is only misleading.
2. **For T7:** the admin login shows `name@<old domain>` as its example email. The domain is the known placeholder until the owner picks one.
3. **For T6 or T7:** the platform banner on stores still has the old product name. It is saved test data (also noted in T2).
4. **For T12:** email HTML has no charset tag. Real mail carries it in the header, so only a file opened directly can look garbled.
5. **For launch (Sprint 17):** if the live database has Site content saved before the rename, it needs the same clean-up as here.
6. The local, git-ignored session logs contain test passwords. They are for the throwaway database only.

## Checks after the last source edit
- **Tests, every workspace:** **5,410** tests and checks, all passing (T2 had 5,390; the 20 new ones are the regression tests). They are 5,186 node tests, 162 mobile tests and 62 check files.
  - The first full run had one failure: the import guard refused the new test for bug 011, because it imported storefront code from a file that is not a reviewed exception. The test now lives in `marketing-redesign.test.ts`, which already is one (commit 369f96e). No exception was added.
  - After that move, seller-backend (2,471) and design-tokens (55, which holds the import guard) were run again in full and passed. The other workspaces were not run again, because only that one test file changed.
- **Type-check:** all 27 projects clean. Seller-backend was checked again after the move.
- **Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand, boundaries, route-exports and size all pass.
- **Builds, one at a time:** seller-backend, seller-portal, storefront and admin-backend all pass. Admin-backend was built because it uses the changed email package. It was not started or clicked through.

## Decisions for the owner
Carried forward:
1. **Outbox setting in the launcher (T1).** Recommendation: add `EMAIL_TRANSPORT: "outbox"` to the launcher.
2. **Test viewport on Laptop-A (T1).** Recommendation: accept 1280 px and the 375 px iframe.
3. **Seed picture host for next/image (T2).** Recommendation: allow it in the launcher.

New:

4. **Theme previews on /themes (2.4).** Theme pages show text only until you upload pictures.
   - Option A: upload one picture per theme in Site content.
   - Option B: launch with text only.
   - **Recommendation: A.** Sellers choose a theme by its look.
5. **Cookie notice (2.17).** There is none, and no tracking cookies were found on the marketing site.
   - Option A: no notice; the cookie policy page explains the cookies.
   - Option B: a small one-time notice.
   - **Recommendation: A** while there is no tracking. Add a notice before any analytics or ads. Check this with whoever writes the legal texts.
6. **Common passwords (3.1).** The only rule is 8 characters, so "password" is accepted.
   - Option A: keep the rule.
   - Option B: also refuse a short list of the most common passwords.
   - **Recommendation: B**, for T9 (security).
7. **Legal texts (2.3).** Terms, privacy, refunds and cookies must be written and published in Site content before launch.
8. **Pausing a store (3.13).** Only an admin can take a store offline.
   - Option A: keep it so for version 1.
   - Option B: add a pause button for the seller.
   - **Recommendation: A**; B is a new feature.
