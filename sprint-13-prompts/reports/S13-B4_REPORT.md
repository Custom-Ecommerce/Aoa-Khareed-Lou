# S13-B4 Dependency alignment

Branch `sprint-13-refactor`. 8 family commits and 1 report commit, all local (not pushed). The owner's own files (`versions/`, root `index.html`, `.claude/`, the untracked prompt files in `sprint-13-prompts/`) were not touched or staged. No source file changed. Only `package.json` files and `pnpm-lock.yaml` changed.

## Summary

- **8 families aligned, 2 left on their own lines.** Each family had its own commit. After each one: `pnpm install`, type-check of all 27 workspaces, and the tests of every workspace. Every family ended at **0 type errors and 5,299 / 5,299 tests**.
- **React for the web is now one version: 19.2.9** (before: 19.0.1, 19.2.8 and 19.3.0 at the same time). Mobile (V2) stays on 19.3.0.
- **Left on their own lines:** lucide-react (any move changes how icons look) and tailwind-merge (class merge results can change). The evidence is below.
- **Urgent, outside this batch:** `next` 15.5.27 has a **critical** advisory. See decision 11.

## Order used

I used the B1 C7 order (safest first), not the order in the prompt's list. The prompt asks for "the B1 table and order (safest first)", and its list put react first.

| # | Family | Change | Lockfile effect | Result |
|---|---|---|---|---|
| 1 | mongoose | `^8.8.0` → `^8.24.1` (admin backend, billing) | specifier lines only (8.24.1 already installed) | 0 errors, 5,299 |
| 2 | jose | `^5.2.3` / `^5.9.6` → `^5.10.0` (auth, seller backend) | specifiers only (5.10.0) | 0, 5,299 |
| 3 | zustand | `^4.5.2` / `^4.5.4` → `^4.5.7` (storefront-data, core) | specifiers only (4.5.7) | 0, 5,299 |
| 4 | undeclared imports | `server-only` 0.0.1 in storefront and admin frontend (the version the seller portal already declares); `playwright` 1.49.1 (as in theme-lab) and `@axe-core/playwright` 4.13.0 in storefront devDependencies (`scripts/a11y-axe.mjs`) | +22 lines; 4.13.0 reuses the `axe-core` 4.13.0 already in the lockfile, so no new axe-core | 0, 5,299 |
| 5 | typescript | `^5`, `^5.0.0`, `^5.5.4`, `^5.6.3` → `^5.9.3` in the 24 web workspaces | specifiers only (5.9.3) | 0, 5,299 |
| 6 | @types/node | `^20` → `^22.0.0` (admin frontend, seller portal, storefront, theme-lab, auth) | 20.19.43 left the lockfile; one version, 22.20.1 | 0, 5,299 (one flake, see below) |
| 7 | react / react-dom (+ @types/react) | `19.2.9` exact in every web app, package and theme (deps and devDeps). Peers stay `^19.0.0`. `@types/react` `19.2.18` exact in web. Unused `@markaz/core` gets dev `react 19.2.9` (its auto-installed peer was still 19.0.1). web-query's `react-test-renderer` 19.3.0 → 19.2.9 (it needs the same React as its tests) | react 19.0.1 and 19.2.8 left the lockfile | 0, 5,299 |
| 8 | eslint | `^8.57.0` → `^9` (seller backend, seller portal), resolving 9.39.5 like the storefront and mobile | eslint 8.57.1 and its tree left the lockfile | 0, 5,299; lint 0/0 |
| – | lucide-react | **left on its own line** | – | – |
| – | tailwind-merge | **left on its own line** | – | – |

**Why React 19.2.9:** B1 recommended the admin's 19.2.8 "after checking advisories". The GitHub advisory database lists GHSA-xqc2-xf4c-x3h3 (critical, RSC remote code execution, 10 Nov 2026). It is fixed in 19.0.9, 19.2.9 and 19.3.1, and 19.2.8 is affected. There are also four high-severity RSC denial-of-service advisories since Dec 2025, and 19.0.1 has none of those fixes. The advisories are filed against `react-server-dom-*`, which Next vendors, so they do not prove that our pages were exposed. Still, 19.2.9 is the newest patch of the line the admin already ran.

**eslint 9:** the config was not changed. `next lint` still finds `.eslintrc.json` and runs ESLint 9 in legacy mode. I checked that the full config is loaded (52 rules, 21 `@next` rules, `react-hooks/exhaustive-deps` warn). Lint was 0 warnings / 0 errors before and after, in all three ESLint apps. ESLint 9 prints a deprecation note for eslintrc. B5 can move these two apps to a flat config like the storefront (see "Found but not touched").

## Families left on their own line, reason

- **lucide-react** (seller portal 0.359, themes 0.400, admin 0.487, storefront 1.48). I rendered every icon that each workspace imports with every installed version and compared the SVG markup:
  - Seller portal: 122 icons. → 0.487 changes the drawing of 17 (Eye, Pencil, Wallet, Store, Printer, Bell, Package, Star …); → 1.48 changes all 122.
  - Themes: 75 icons. → 0.487 changes 7 (MapPin, Star, Eye, Package …); → 1.48 changes 72, and Facebook, Instagram and Twitter no longer exist.
  - Admin: 38 icons. → 0.400 changes 4; → 1.48 changes all 38.
  - Storefront: 16 icons. Any move down changes all 16.

  Every target is a visible change, and no test would catch it (context rule 9, B1 risk 1).
- **tailwind-merge** (storefront and themes 2.6.1, admin 3.7.0). I ran `twMerge` 2.6.1 and 3.7.0 over the 335 `cn()` calls in the storefront, the 4 themes and theme-kit: all literals together, every pair and every single literal, 5,196 inputs. Only 4 inputs differ. All 4 are in milli (`category-showcase.tsx`, `pages/browse.tsx`), where the two branches of a ternary are merged together. That never happens at runtime: 2.6.1 drops `bg-linear-to-t` next to `bg-background/90`, while 3.x keeps it. Class names that callers pass in through props are not covered by this check. So the move is probably safe, but it is not proven without a screenshot check. Left for the owner (decision 3).

## Mobile (V2)

Mobile was not edited: react 19.3.0, @types/react 19.3.3, typescript 6.0.3 and eslint 9.39.5 stay as pinned by Expo 58. One indirect effect: the mobile apps and mobile-kit do not declare `react-dom`. An Expo package's optional `react-dom` peer was auto-resolved to the highest react-dom in the lockfile, so it moved from 19.2.8 to 19.2.9 (with mobile's own react 19.3.0). After that, mobile type-check passed, and so did the mobile tests (Jest: mobile-kit 74, seller mobile 55, admin mobile 33).

## Numbers (B1 method)

| | B1 | B3 | **B4** |
|---|---:|---:|---:|
| Tests | 5,259 | 5,299 | **5,299** (0 failures in the final run) |
| Test time (sequential) | 666 s | 485 s | **479 s** |
| Type-check | 27/27, 223 s | 27/27, 127 s | **27/27, 122 s**, 0 errors |
| Guards | 7/7 | 7/7 | **7/7** |
| Lint (all lint scripts) | 0/0 | 0/0 | **0/0** |
| Builds (warm) | 5/5, 343 s | 5/5, 322 s | **5/5, 316 s** (seller-backend 82, portal 69, admin-backend 55, admin-frontend 53, storefront 57) |
| `.next` KB (sb / portal / ab / af / sf) | 28,943 / 21,502 / 12,618 / 10,678 / 17,880 | 28,919 / 21,506 / 12,622 / 10,674 / 17,908 | **28,923 / 21,502 / 12,618 / 10,678 / 17,916** |
| First Load JS shared (sb / portal / ab / af / sf) | 101 / 103 / 102 / 103 / 104 kB | same | **102** / 103 / **103** / 103 / 104 kB |
| Seller-backend pages-router shared | 95.2 kB | 95.2 kB | **97 kB** |
| Main pages | see B1 | equal | **equal** (portal home 10.7 / 169, order detail 15.3 / 219, analytics, POS, login, signup; storefront store pages 1.34 / 448; middleware 34.2 / 34.1 / 37.8 kB, storefront middleware 38.2 → 37.8) |
| Lockfile | 18,104 lines | | **17,595 lines** (batch diff +891 / −1,400) |

- **Deviation, bundle (context rule 7).** All three user-facing apps (seller portal, admin console, storefront) have equal page and shared figures. The two backends grew a little: seller-backend's own pages by +1 kB (app router) and +1.8 kB (pages router, the `framework` chunk is react-dom 19.0.1 → 19.2.9), and admin-backend by +1 kB. These are the backends' own small internal pages, not shopper or seller pages. This is the cost of the React move. Reverting React would undo the alignment and keep 19.0.1, which lacks the patches above, so I kept it and list it here.
- **Build times:** the first build pass after the installs was slower (399 s in total, with a larger `.next/trace`) because the caches were cold. A second, warm pass gave the figures in the table. The portal alone gave 73 s and then 69 s.
- **Flaky test (new, like CO-214):** `apps/seller/backend/test/storefront-events.test.ts` "a flood from one address to one store is 429 …" failed once (200 instead of 429) in the @types/node run. That change is types-only and did not touch the seller backend. The seller-backend suite passed on re-run (2,452 / 2,452), and the test passed in every later full run. It looks like the rate window rolling over during the loop, the same pattern as the known marketing-payments flake.

## Not done, reason

- lucide-react and tailwind-merge: left on their own lines (reasons above).
- `@types/react-dom` (`^19`, `^19.0.0`, `^19.0.1`, all resolving 19.2.4), `class-variance-authority`, `clsx`, `tailwindcss` 4.3.2 (themes), and shadcn: not in this batch's family list, and each already resolves to one version (except tailwindcss and shadcn patches). Not changed.
- eslint flat config for seller backend and portal: not needed for the version move. Left for B5.
- Browser check of React 19.2.9 (hydration, `useFormStatus`): not run in this batch. The B8 gate V-02 covers it.

## Found but not touched

- **`next` 15.5.27 is affected by GHSA-2464-fhr4-w9xw (critical, image optimization RCE with SVG, fixed in 15.5.28), GHSA-p3m5-59mp-jv5r (high, Server Actions DoS, fixed in 15.5.28) and three medium advisories fixed in 15.5.29** (HttpOnly cookie exposure on Edge routes, SVG rejection bypass, cross-client response injection). All 6 Next apps share this one version. Next was not in this batch's list, so it was not changed.
- Peer warnings that were already there: `lucide-react` 0.359 declares peer react ≤ 18 (seller portal); `@typescript-eslint/parser` 8.70.1 vs plugin 8.71.1 under `eslint-config-next` and `eslint-config-expo`.
- `apps/storefront/scripts/a11y-axe.mjs` header still says to `pnpm add -D playwright @axe-core/playwright`. Both are declared now, so only `pnpm exec playwright install chromium` is still needed (comment not edited, no source change in B4).
- `next lint` is deprecated (removed in Next 16), and eslintrc support goes in ESLint 10: a B5 item.

## Files and commits

- Changed: `package.json` in apps/admin/{backend,frontend}, apps/seller/{backend,frontend}, apps/storefront, apps/theme-lab, packages/{api-compat,auth,billing,contracts,core,db-schemas,design-system,design-tokens,notifications,platform-kit,storefront-data,storefront-theme-kit,sync-core,web-query}, themes/{milli,noor,rang,stiletto}; `pnpm-lock.yaml`. New: this report. `PROGRESS.txt` got one line.
- Commits: 3978e34 (1) mongoose · 50668bf (2) jose · 004fcaf (3) zustand · 2061b7b (4) undeclared imports · 43d1da2 (5) typescript · 3ec6bbf (6) @types/node · f67372e (7) react · 710a5ef (8) eslint · (9) this report · (10) the progress line.
- Scratch scripts (the check runner, the icon and class-merge comparisons) were kept outside the repo.

## Decisions for the owner

Carried forward (still open):
1. Void TODOs (B1 D9): A, B or C? Default: nothing changes.
2. Declaring `server-only`, `playwright`, `@axe-core/playwright`. **B4 declared them**, because the B4 prompt lists them as "undeclared imports". Revert commit 2061b7b if you count this as adding a dependency.
3. lucide-react and tailwind-merge: left on their own lines (evidence above). Align later with a screenshot check?
4. React target: **19.2.9 chosen** (newer than the recommended 19.2.8, because of the critical RSC advisory). Confirm.
5. Commission CSV guard: use the shared `csvCell`, or keep its own? (B2 kept its own.)
6. ProductForm slug preview differs from the server for accented names: fix in B6, or leave?
7. Storefront stats day keys at the CO-165 switch: keep the old UTC rows, or rewrite them?
8. CO-196 is stale, CO-226 is done, CO-171 already answers 404: for the tracker owner.
9. `"sideEffects": false` on `@markaz/contracts`, so the portal and POS copies can use the shared rupee/day helpers? Or keep the copies?
10. `return-actions.ts` refund-cap message without thousands separators: change it (B6), or leave it?

New from B4:
11. **Upgrade `next` 15.5.27 → 15.5.29 (or later 15.5.x) before launch (urgent: one critical and one high advisory).** It is one patch line for all 6 apps. Which batch or sprint should do it?
12. Accept the +1 to +1.8 kB on the two backends' own pages (React 19.2.9), or ask for another option?
13. New flaky test `storefront-events` "flood … 429": add it to CO-214?
