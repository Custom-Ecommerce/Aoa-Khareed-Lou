# Sprint 17, batch B8: theme pictures (decision 4) and legal text drafts (decision 7)

Date: 2026-12-27. Branch: `sprint-17-decisions`. Result: both parts are built, tested and re-tested in Chrome. Nothing was published.

## Decision 4: a picture for every theme on /themes
| Piece | What |
|---|---|
| Pictures | One each for Stiletto, Milli, Rang and Noor: the top of the home page of a real test store, 1280 x 800, webp, 42 to 121 KB, no people, with alt text |
| Where | `apps/storefront/public/themes/<theme>-home.webp`; how they were made is in `SOURCES.md` in the same folder |
| Your own picture | A picture uploaded in Site content always wins, on the list and on the theme's page. Remove it and the shipped one is back |
| No jumping | The picture's place is reserved before it loads. The card now has the same shape as the picture (16:10, was 4:3), so no side is cut off |
| Share links | Not changed: the picture shown when a link is shared still comes only from an uploaded picture |

## Decision 7: drafts of the four legal texts
| Piece | What |
|---|---|
| Texts | `docs/legal/DRAFT_terms.md`, `DRAFT_privacy.md`, `DRAFT_refunds.md`, `DRAFT_cookies.md`, in plain language, written from what the product does today |
| Open places | Marked in the text: `[COMPANY NAME]`, `[ADDRESS]`, `[SUPPORT EMAIL]`, `[OWNER DECIDES ...]`, `[LAWYER ...]` and others |
| Script | `scripts/site-content/import-legal-drafts.mjs` saves them as unpublished drafts in Site content. Without `--apply` it only says what it would do. It never publishes, and it leaves a page alone that already has text. How to run it: `docs/setup/SETUP.md` |
| Safety | Date and version stay empty, so the console refuses to publish until you fill them in |

**These are drafts, not legal advice.** A lawyer must read them. The first line of each text says it is a draft; delete that line before publishing. The console does not check for it, or for places still in brackets.

## Tests
Before: 5,684. After: **5,696**, all passing (5,456 node tests, 162 mobile tests, 78 check files).

New, 12 tests: seller backend 4 (theme pictures: files and sizes, and the drawn pages), admin backend 8 (the import script, on stand-in tables).

- **Seen to fail first:** the 4 picture tests, on the old source. The 8 import tests could at first only fail at loading, because the script did not exist yet.
- **Old tests changed:** none. The title of one old test in `marketing-redesign.test.ts` says "no bundled screenshot". It still passes, but the wording is now out of date.
- The boundaries guard got two reviewed entries, because the storefront has no test runner and its test lives in the seller backend.

## Chrome retest (Browser 1, Laptop-A, production build of the storefront)
| Step | Result |
|---|---|
| /themes and the four theme pages, 375 px and 1280 px, light, shipped pictures | pass: all load, layout shift 0.001 at most, no sideways scroll |
| A picture set for Noor in Site content | pass: it wins on the list and on Noor's page, the other three keep theirs |
| The same pages in dark | pass, but with the test picture on Noor. The shipped Noor picture was not seen in dark |
| Import script: dry run, `--apply`, `--apply` again | pass: nothing written, 4 saved, 4 left alone |
| /legal/terms, /legal/privacy, /legal/refunds, /legal/cookies after the import | pass: "This page is not published yet" |
| Draft text on the home page, in the sitemap, in the public API, in a preview without a token, or as a file address | pass: nowhere |
| Browser console | one React message (#418) on the first load after a server start, not seen again. The same was noted in Sprint 16 |

- **375 px was a frame inside the page,** not a real phone. The pages were checked by a script, and I looked at screenshots.
- **The test picture was written straight into the throwaway database.** The upload button of the console was not used.
- **The list of failed requests was not recorded.** The pictures themselves were checked by loading them.
- **Pictures:** `reports/proof/B8/` (4).
- **Throwaway database:** three test stores had their colour changed for the pictures, and Noor its test picture; all were put back. The four unpublished drafts and their log entries are still there.
- **Email:** none was sent.

## Commits and files
- 38a72ca0 pictures, the rule which picture wins, tests
- a465cfc5 the four drafts, the import script, tests, SETUP.md
- 0aeac171 shape of the theme card

Main files: `content/marketing/themes.ts`, `theme-card.tsx` and `theme-detail-body.tsx` (storefront); `scripts/lib/legal-drafts-run.mjs`; tests `theme-pictures.test.ts` (seller backend) and `legal-drafts-import.test.ts` (admin backend).

## Final checks
Run after the last change of the source, on 0aeac171.
- **Type-check:** 27 of 27.
- **Tests:** every workspace, no failure.
- **Guards:** all 10 pass. **Lint:** storefront clean.
- **Production build:** the storefront passes. It is the only app whose source changed. The two backends only got tests and were not built.

## Bugs
None found in the existing code.

## Not done, reason
- Publishing the legal texts: yours to approve in Sprint 18.
- The older `public/themes/*-desktop.webp` and `*-mobile.webp` files are used by no page. They were left in place.
- The code graph was not updated, as in B3 to B7.

## Questions for the owner
The product or you have not decided these yet, and the drafts need an answer:
1. When does a seller get money back for a paid plan?
2. How and when does a seller pay the commission they owe? What percentage do you want to name? On a new database, Cash on Delivery commission is 0.
3. Who answers a request to delete an account or see personal data, and within how many days? There is no delete button; the draft says a person handles it.
4. How long are backups kept? Orders are never deleted automatically.
5. Who pays the return delivery of a faulty product?
6. What is the limit of the platform's liability? This one is for the lawyer.

## For the owner to check in Sprint 18
- Give the four drafts to a lawyer, then fill in every place in brackets.
- On the real database, run the import first without `--apply`, read the output, then with it.
- In the console, for each text: delete the DRAFT line, set date and version, read it once more, publish.
- Look at /themes on a real phone, in light and dark. Upload your own pictures if you prefer them, and try one real upload with the real picture account.
