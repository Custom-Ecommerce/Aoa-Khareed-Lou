# S13-B6 Approved visible fixes: report

Branch `sprint-13-refactor`. 3 work commits plus 1 report commit, all local (not pushed). The owner's own files (`versions/`, root `index.html`, `.claude/`, the untracked prompt files in `sprint-13-prompts/`) were not touched or staged.

## Summary

- **(1) Pakistan days (CO-165, CO-185): done.** Analytics, the dashboard counters, the storefront visit counters and the admin traffic chart now count Pakistan days (Asia/Karachi, UTC+5). A Pakistan day starts at 19:00 UTC the day before. All of them use the B2 helper `@markaz/contracts/pakistan-day`.
- **(2) Stiletto (CO-161, 167, 168, 169, 208): done.**
  - Every light pair that missed AA now passes.
  - Checkout errors went from 2.8:1 to 6.1:1. A new token keeps the old red where it sits on the black boxes.
  - Every control on the 5 audited pages has a 44 px touch area at 375 px.
  - The newsletter inputs show a 2 px outline on keyboard focus.
  - `check:contrast` passes.
- **(3) farooq (CO-171): done.** It already answered 404 (B1). Now it is no longer built ahead as a cached 404 page: it answers exactly like a theme that never existed. A pin test holds it.
- **Void TODOs:** owner-only, nothing changed. The options are below.
- **Numbers:** tests 5,314 (B5: 5,304, so +10: 9 Pakistan-day tests and 1 farooq pin), 0 failures; 27/27 type-checks; 7/7 guards plus the 3 from B5; lint 0 warnings / 0 errors (turbo 10/10); 2 apps built (seller-backend, storefront).

## (1) Pakistan days: what changed

| Place | Before | After |
|---|---|---|
| `lib/analytics.ts` `periodStart`, `dayKeys`, the `$dateToString` day of the day/status pipeline | UTC midnight, UTC day labels | Pakistan midnight; Pakistan day labels; `$dateToString` with `timezone: '+05:00'` |
| `lib/dashboard-numbers.ts` (mobile dashboard: orders today, revenue this month, sales today and this week) | **the server's own midnight** (`new Date(y, m, d)`), so it depended on the machine's time zone | Pakistan day start and Pakistan month start (`pakistanDayStartOf`, `pakistanDayStart`) |
| `lib/storefront-stats.ts` `statDay` (visit, product-view and order counters) | UTC day | Pakistan day |
| `lib/admin-traffic.ts` `trafficDays` (admin overview, 14 days) | UTC days | Pakistan days |

- The web home page already asked the order list for Pakistan days (`pakistanToday`). Its "sales" figures come from the analytics route, so they follow now too. The seller portal's own date display was already in Pakistan time and was not changed.
- Comments in contracts (`analytics.ts`, `admin-traffic.ts`, `mobile-data.ts`) and in the traffic route now say "Pakistan day". These are comments only; no schema changed.

**Tests.** New `apps/seller/backend/test/pakistan-days.test.ts` (9 tests) covers:
- 18:59:59.999 UTC and 19:00 UTC, and 00:30 in Pakistan while UTC is still on the day before;
- the dashboard one minute before and after midnight in Pakistan, on the last day of a month;
- the counter day labels and the traffic days.

The in-memory aggregation runner (`test/helpers/aggregate.ts`) now applies a `+HH:MM` time zone in `$dateToString`, as MongoDB does. It refuses any other zone.

**Existing tests changed, because they pinned the old UTC day (the approved change, never weakened):**
- `analytics.test.ts`: the period start is `2026-10-26T19:00Z`, not `2026-10-27T00:00Z`, and the 90-day start likewise. The old reference implementation stays word for word. Its fixture times are 20:30 in Pakistan, so the UTC and Pakistan days agree and the equality test still holds. A comment says so.
- `storefront-events.test.ts`: the day boundary test uses 18:59 / 19:01 UTC (was 23:59 / 00:01 UTC). Its `today()` helper is the Pakistan day.
- `mobile-data.test.ts`: the aggregate stub groups by Pakistan day, like the real pipeline.

**Proof** (`reports/b6-proof/`):
- `pakistan-days-BEFORE.txt`: the new tests run on the old code fail with the UTC answers, for example "today" is `2026-11-25 3,900 Rs` instead of `2026-11-26 2,500 Rs`, and the traffic days end on the 25th instead of the 26th.
- `pakistan-days-BEFORE-server-in-UTC.txt`: the same run with `TZ=UTC`. This PC is already in Asia/Karachi, so here the dashboard's server-local midnight hid the bug. On a UTC server it gives `2026-11-30T00:00Z` instead of `2026-11-30T19:00Z`.
- `pakistan-days-AFTER*.txt`: everything passes, on this PC and with `TZ=UTC`.

**Stored counter rows (decision 7).** No data was rewritten (no migration, as the default). Rows written before the switch keep their UTC day label. On the day of the deploy, the visits between 19:00 and 24:00 UTC of the day before may be split between two labels. The rows expire through their TTL (400 days).

## (2) Stiletto: what changed

**Light tokens** (`themes/stiletto/src/styles/tokens.css`; the dark values are unchanged). Each line says why:

| Token | Used for | Before → after (ratio) |
|---|---|---|
| `--status-error-text` | checkout field errors and red borders on white | 0.711 → 0.52: **2.8 → 6.1:1** (CO-168) |
| `--status-error-on-band` (+ `-hover`), **new** | error words on the black order summary and the cart drawer | the old red: 7.6:1 on black (dark mode 9.2:1) |
| `--showcase-card-muted` | "Out of stock", size boxes on cards | 0.719 → 0.43: **1.65 → 7.7:1** (CO-208) |
| `--stock-indicator-text` | "Only a few left" | 0.596 → 0.5: 3.6 → 5.4:1 |
| `--discount-badge-text` | the discount badge | 0.577 → 0.52: 4.0 → 5.0:1 |
| `--form-disabled-text` | the struck-out old price, disabled fields | 0.714 → 0.54: 2.4 → 4.8:1 |
| `--icon-muted` | small muted icons (3:1 needed) | 0.714 → 0.6: 2.5 → 3.9:1 |

- "Verified buyer" (`--status-positive-text`) was already AA since S11 (5.4:1).
- Components: the checkout helper lines went from `/50` to `/70` (3.5 → 7:1, CO-208 "helper text") and the payment line on the black box from `/40` to `/70` (3.7 → about 10:1). The 7 uses on the black summary and the drawer now use `--status-error-on-band`.

**Touch targets (CO-167):**
- Icon buttons are `size-11 md:size-9`: 44 px on phones, unchanged from `md` up. This is the admin console's own rule (`admin-p9.test.ts`). It covers the Button `icon` and `lg` sizes, the Favourites link, the card favourite button, "view details", the magnifier, option buttons and the note field.
- Small controls with nothing tappable next to them get `tap-44`: a new 17-line Tailwind utility in `stiletto.css`, a centred `::after` of at least 44 × 44 px, so nothing moves. These are the drawer close button, quantity −/+, remove, card titles, "Write a review", "Have a code?", "View product" and the discount "Remove".
- Footer, hero and logo links get `min-h-11`. The 3 footer links lost their `gap-5`, so the spacing stays close to before. Social icons are `size-11` with `gap-1`.
- The tab buttons get `pt-2.5` on phones. A `::after` would be clipped by their scrolling row.
- The checkout checkbox stays 16 px, but its label (the whole row) is now 44 px tall and toggles it.

**Newsletter focus (CO-169):** the three footer newsletter inputs had `focus-visible:ring-0` and only a colour change on a 1 px bottom line. They now get `focus-visible:outline-solid outline-2 outline-offset-2 outline-current`, a 2 px bone outline on the black band.

**Proof** (`reports/b6-proof/`, headless Edge at 375 px, light mode, demo-store on a production storefront build, throwaway database):
- `stiletto-375-*-BEFORE.png` / `-AFTER.png`: home, product, collections, checkout, checkout errors, cart.
- `stiletto-375-audit-BEFORE.json` / `-AFTER.json`: a probe of every visible text and control.
  - Before: 10 real text failures (checkout errors 2.77:1, helper text 3.54:1, payment line 3.66:1, "Out of stock" 1.65:1 and 2.37:1) and 94 controls listed under 44 px. 5 of those 94 are not Stiletto's: the platform banner's "Shop now" on 4 pages and one screen-reader-only radio.
  - After: 0 real text failures and 0 real controls under 44 px. The 2 contrast entries left are false readings (the header logo over the hero picture, and the screen-reader-only "Cart"). The 2 tap entries left are the checkbox inside its 44 px label and a 1 px screen-reader-only radio.
- `stiletto-token-pairs-BEFORE/AFTER.txt`: 22 token pairs × light/dark, worked out with the repo's own `contrastRatio`. Before: 6 light failures. After: 0.
- `stiletto-375-newsletter-focus-BEFORE/AFTER.png` + `.json`: the newsletter box is drawn only in Theme Lab (sample content), never on a live store. So the proof puts the footer email input, with exactly the classes `Input` + `cn()` give it (old from HEAD, new from the working tree), into the live footer and focuses it with Tab. Before: `outline: none`, ring 0 px. After: `solid 2px` in the band colour.
- `check:contrast` OK. The Stiletto check files (7/7, including the dark-mode AA check) pass.

## (3) farooq (CO-171)

- `themes/[slug]/page.tsx` `generateStaticParams` returned every manifest slug, so farooq (coming soon), perfecto and minimal (archived) were **built ahead as cached 404 pages** (`x-nextjs-prerender`, `s-maxage=60`).
- It now returns `galleryThemes()`, the same list the page finds themes in. The build now pre-renders 4 theme pages instead of 7.
- Before/after (`farooq-http-BEFORE.txt` / `-AFTER.txt`):
  - `/themes/farooq` and `/themes/perfecto` stay **404**, now with `Cache-Control: private, no-cache, no-store` like `/themes/no-such-theme`.
  - `/themes/stiletto` and `/themes` stay 200, cached as before.
- Pin test: `marketing-redesign.test.ts` "CO-171 …". It checks that farooq, perfecto and minimal are not gallery themes, that static params come from `galleryThemes()`, that `THEME_SLUGS` is not used, and that an unknown theme calls `notFound()`.

## Void TODOs (owner-only, nothing changed)

Where they are:
1. admin backend `app/api/admin/subscription-payments/[id]/void/route.ts`;
2. seller backend `lib/subscription-payment-admin.ts` `voidPayment`;
3. seller backend `app/api/internal/subscription-payments/void/route.ts`.

Today the admin route needs `payments.void`, which only the **owner** admin level has. So every void, open or confirmed, is already owner-only (pinned in `admin-levels.test.ts`). The seller backend trusts the signed call from the admin backend. The options:

- **A:** keep it as it is and delete the three stale TODO comments (comment only, no behaviour change).
- **B:** let finance void *open* (requested/claimed) payments, while confirmed ones stay owner-only (a new capability split: a behaviour change).
- **C:** also send the admin level in the signed call and check it in the seller backend (defence in depth: a change only for a forged or old caller).

## Numbers (B1 method)

| | B5 | **B6** |
|---|---:|---:|
| Tests | 5,304 | **5,314**, 0 failures (no flaky test failed, nothing re-run) |
| Test time (sequential) | 483 s | **504 s** |
| Type-check | 27/27 | **27/27, 0 errors, 154 s** |
| Guards | 7/7 + 3 | **7/7 + 3 (boundaries, route-exports, size) OK** |
| Lint | 0/0 | **0 warnings / 0 errors (turbo 10/10)** |
| Builds | 5/5 | **2 touched apps**: seller-backend 82 s, storefront 61 s (exit 0) |
| Storefront first-load JS | shared 104 kB, store pages 448 kB, `/themes/[slug]` 113 kB, middleware 37.8 kB | **equal** (before and after builds of this batch compared) |

Tests per workspace: seller backend 2,462 (+10), contracts 622, seller portal 452, admin backend 439, admin frontend 390, db-schemas 200, auth 199, platform-kit 165, notifications 76, mobile-kit 74 (Jest), design-tokens 55, seller mobile 55 (Jest), billing 35, admin mobile 33 (Jest), api-compat 21, web-query 19, sync-core 17. Check files (not counted): storefront-data 41/41, stiletto 7/7, theme-lab 7/7, rang 3/3, milli 2/2, noor 2/2.

## Not done, reason

- **No HTTP response proof of the analytics days through the real route.** The route needs a seller session. The proof is the route's own library code, run at fixed instants before and after the change (outputs above). The mobile dashboard route itself is covered by `mobile-data.test.ts`.
- The probe covered 5 Stiletto pages on demo-store (home, product, collections, checkout, cart). It did not cover tracking, order confirmation, reviews with real reviews, the search drawer or dark mode. Dark tokens were not changed, and the dark AA check passes.
- Only the two apps this batch touched were built: seller-backend and storefront. The contracts change is comments only.

## Found but not touched

- The platform promo banner's "Shop now" (`mz-pb__button`, 66 × 17 px, storefront code, not Stiletto) is under 44 px.
- Admin date filters still say "UTC days": `admin-orders.ts`, `admin-referrals.ts`, `admin-audit-export.ts` and contracts `admin-referrals.ts`. These are from/to filters, not "today / this week / this month" counters, so they are outside CO-165/185.
- `--status-error-text-hover` (light and dark) is no longer used by any component. The drawer now uses `--status-error-on-band-hover`. It was kept so the token set does not change shape.
- Header at 375 px: with 44 px icons, the right-hand icon group now sits close to the centred logo (see `stiletto-375-home-top-AFTER.png`). The checkout header is 12 px taller because its logo link is 44 px. Worth a visual review by the owner.
- `--form-border` (0.872 on white, about 1.5:1) is below 3:1 for a field's edge. That pair was not in the CO rows, so it was not changed.

## Files and commits

- Commits: b20a672 (1) Pakistan days · 528f8f8 (2) farooq · c1d0427 (3) Stiletto · (4) this report and the progress line.
- Changed (1): seller backend `lib/{analytics,dashboard-numbers,storefront-stats,admin-traffic}.ts`, `app/api/internal/traffic/route.ts` (comment), contracts `{analytics,admin-traffic,mobile-data}.ts` (comments), tests `analytics`, `mobile-data`, `storefront-events`, `helpers/aggregate`. New: `test/pakistan-days.test.ts`.
- Changed (2): storefront `app/(marketing)/(live)/themes/[slug]/page.tsx`, seller backend `test/marketing-redesign.test.ts`.
- Changed (3): Stiletto `styles/{tokens,stiletto}.css` and 13 components (brand, checkout, featured tabs, footer, cart drawer, header, hero, gallery, product info, reviews, button, favourite button, product card).
- New: `sprint-13-prompts/reports/b6-proof/` (25 files) and this report. The audit scripts were kept outside the repo.

## Decisions for the owner

Carried forward (still open):
1. Void TODOs: A, B or C (above)? Default: nothing changes.
2. Declared `server-only`, `playwright`, `@axe-core/playwright` (B4 2061b7b): keep, or revert?
3. lucide-react and tailwind-merge are left on their own lines. Align them later with a screenshot check?
4. React target 19.2.9: confirm.
5. Commission CSV guard: use the shared `csvCell`, or keep its own?
6. ProductForm slug preview differs from the server for accented names: fix it, or leave it? (Not in the B6 approved list, so not done.)
7. Storefront stats day keys at the CO-165 switch: **B6 kept the old UTC rows as they are (the default, no migration).** Rewrite them?
8. CO-196 is stale, CO-226 is done, and CO-171 is now done with a pin test: for the tracker owner. CO-161, 165, 167, 168, 169, 185 and 208 have their proof in `b6-proof/`.
9. `"sideEffects": false` on `@markaz/contracts`, or keep the portal and POS copies?
10. `return-actions.ts` refund-cap message without thousands separators: change it, or leave it? (Not approved for B6, so not done.)
11. Upgrade `next` 15.5.27 to 15.5.29 or later before launch (critical advisory): which batch or sprint?
12. Accept +1 to +1.8 kB on the two backends' own pages (React 19.2.9)?
13. Flaky `storefront-events` "flood … 429": add it to CO-214?
14. Remaining strict flags: plan them for a later sprint?
15. Give the storefront its own test runner, so the 20 boundary exceptions can go?
16. Move the seller capability matrix into a package the portal may depend on?
17. ESLint flat config migration: which sprint?

New from B6:

18. **Stiletto header at 375 px** with 44 px icons, and the 12 px taller checkout header: accept, or tighten the header gaps in a later batch?
19. `--form-border` and the platform promo banner's "Shop now" are below the target, but outside the approved rows: add them as new carry-over rows?
