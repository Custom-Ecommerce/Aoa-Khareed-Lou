# S13-B2 Shared helpers

Branch `sprint-13-refactor`. 12 local commits (not pushed). The owner's own files (`versions/`, root `index.html`, `.claude/`, the untracked prompt files in `sprint-13-prompts/`) were left alone and not staged.

## Summary

- **Body readers (CO-44): done.** One reader `readRequestJson` in `@markaz/platform-kit/http-body`. Every old reader now reads through it with its own options and keeps its own answer. The three byte-for-byte copies in the order routes are gone. The three identical article/page/support parsers are now one `parseCodedBody`. **Pin tests were written and committed first** (commit 1/9) and pass before and after the change.
- **Money: helper made, partly used.** `formatRupeeAmount` in `@markaz/contracts/rupees`. The symbol stays **"Rs." with the dot** (what every screen shows today; no "Rs" without a dot exists). It is used in the seller backend, the admin console, notifications and its own tests. The **seller portal keeps its own copies** because of bundle size (see "Not done, reason").
- **Pakistan day: helper made, partly used.** `@markaz/contracts/pakistan-day` (`pakistanDayOf`, `pakistanDayStartOf`, `pakistanDayStart`, `addDaysToDay`, `PAKISTAN_OFFSET_MS`). It is used by contracts payouts, seller-backend orders, the sales report, the admin KPI and the admin banner. **Nothing that counts UTC or server-local days was changed** (analytics, dashboard numbers, storefront stats, admin traffic: that is B6).
- **Pagination: done.** Support `pageOf` now uses `parseIntParam`, with the same clamps and fallbacks (pinned first).
- **Error mapping (high risk) and CSV guard: not merged.** The reasons are below.
- No public route, response shape, status, error code, message, header or cookie changed. mobile-kit and mobile apps were not touched.

## Numbers (final code, same method as B1 Part E)

| | B1 baseline | B2 |
|---|---:|---:|
| Tests (node:test + Jest) | 5,259 | **5,292** (+33 new, 0 failures, no flaky test failed) |
| Check files (not counted) | 41 + 7 + 7 + 3 + 2 + 2 | the same, all pass (1 new check inside `bff-end-to-end.check.ts`) |
| Type-check | 27/27, 223 s | **27/27, 197 s** |
| Test time | 666 s | **582 s** |
| Lint (10 workspaces) | 0 warnings / 0 errors | **0 / 0** |
| Guards | 7/7 | **7/7** |
| Builds | 5/5, 343 s | **5/5, 319 s** (seller-backend 80, portal 73, admin-backend 56, admin-frontend 53, storefront 57) |
| `.next` KB (without cache) | 28,943 / 21,502 / 12,618 / 10,678 / 17,880 | 28,915 / 21,494 / 12,618 / 10,674 / 17,876 |
| First-load JS shared | 101 / 103 / 102 / 103 / 104 kB | the same |
| Main pages | see B1 | **all equal**: portal home 169, orders 177, order detail 219, products 10.4 kB / 224, analytics 180, POS 198, login 135, signup 154; admin 236 / 252 / 249 / 235 / 232 / 122; storefront `/` 116, store pages 448, middleware 38.2 kB |

New tests per workspace: seller backend +11 (`body-readers`, `pagination-params`), admin backend +2 (`body-readers`), platform-kit +5 (`http-body`), contracts +10 (`rupees`, `pakistan-day`), seller portal +2 and admin frontend +2 (`money-format`), notifications +1 (`money-format`). No existing test was changed or weakened. One check was added to `storefront-data/test/bff-end-to-end.check.ts` (an addition, nothing removed).

## Body readers: what each one does now (all answers unchanged)

| Reader | Options of `readRequestJson` | Kept answer |
|---|---|---|
| `readOrderBody` (+ cancel / transition / tracking, copies deleted) | none (`request.json()`) | 400 `ORDER_BODY_INVALID` "The request body must be a JSON object." `{field:null}`; schema → first path segment |
| `readMobileBody` | `requireObject` | the same 400 for broken JSON and for a value that is not an object |
| `readAccountBody` / `readAdminBody` | none | 400 `ACCOUNT_BODY_INVALID`, "The request body must be JSON" / "Body must be JSON", field unknown key → full path → `body` |
| `parseArticleBody` / `parsePageBody` / `parseSupportBody` → `parseCodedBody` | none | 400 with the caller's code, "Body must be JSON" field `body`; unknown key "The field X cannot be set here."; else first segment; own fallback text |
| `parseBody` (placeholder) | none | 400 `{error:'Body must be JSON'}` then 422 with every issue |
| admin `readJson` (site content) | none | 400 "Body must be JSON", no code, no field |
| storefront `readJsonBody` (orders) | `maxChars 32 KB`, `checkContentLength` | 400 `INVALID_REQUEST` "Request body is too large." / "Request body must be valid JSON."; a failure to read the text is still thrown |
| contact `readContactBody` (exported for the pin test) | `maxChars 16 KB`, `readErrorAsEmpty` | "The message is too long." field `message`; "Body must be JSON." |
| BFF `readJson` | `maxChars 32 KB`, `checkContentLength` | the same texts as the storefront, as a `Response` |

The cap counts **characters of the text**, as every old capped copy did (not bytes).

**Kept as they are (listed, not merged):** the inline admin readers (`commission/default`, `commission/stores/[id]`, `platform-appearance`, `settings`, `storefront-banner`, `stores/[id]/status`: 400 with no code, inside route files); the `json().catch(() => null)` routes (admin `products/[action]`, `reviews/[action]`, seller `workspace/stores`: broken JSON counts as an empty body); the raw-text readers for HMAC and size (internal sync routes, `internal-signature`, admin `internal-auth`, `_guard.ts`, admin session 413, seller `stores` POST 413, Stripe webhooks); `billing/checkout` (`{error:'invalid JSON'}`), `media/[id]` (`RENAME_INVALID`), `unsubscribe` (404), `notification-prefs`. They all answer differently on purpose. `parseMobile` (the mobile schema mapping) is unchanged.

## Other groups

- **Money.** Now on `formatRupeeAmount`: admin `payouts.formatRupees` (`RUPEES_WHOLE_SIGNED`), admin `subscription-payments.formatRs` and overview `money` (default), seller-backend `subscription-payment-admin` `rupees` (default), notifications `formatRupees` (`RUPEES_WHOLE_MESSAGE`). Not merged: storefront-data `formatRupees` (Intl en-PK, its own rounding, "-Rs."), notifications `push.ts rupees` (clamped at 0, `Number()` coercion), admin `formatMoney` (minor units, 2 decimals), the "/ month" and "a month" plan texts, inline texts in `checkout.ts`, `plan.ts`, `card-webhook.ts`, the discounts page, `return-actions.ts` ("Rs. " + number **without** separators: a real difference, kept), Stiletto (CO-200), `packages/core formatPKR` (unused, CO-228).
- **Pakistan day.** Not touched: `parseKarachiDay` (strict, stays in payouts), the admin `pktToIso` parser, and every UTC or server-local day user (B6, CO-165/185).
- **Error mapping: high risk, not merged.** `handleRouteError` (`{errors:[...]}`, no `Cache-Control` on HttpError), `handleOrderError` / `handleProductError`, `handleStorefrontError` (`{error:{code,message}}`), admin `errorResponse` (`{error,code,field}`). These are different public envelopes.
- **CSV guard: not merged.** The admin `commission-report-csv` copy has no E.164 exemption (owner decision 5 is still open). Product `neutraliseCell`/`restoreCell` must stay separate (import round trip). platform-kit `csvCell` is already the shared one.
- **Pagination.** Admin `readInteger` stays strict (a bad value is a 400, a different answer). `api-v1` keeps its own.
- Slug and phone/WhatsApp groups are not in this batch's list. Not touched (see B1 B4).

## Not done, reason

- **Seller portal money and day copies** (`format.formatRs`, `pakistanToday`, `earnings.formatPkr`, `channel-report-view`, `analytics-view`, `tax-view`, `sales-export`) and **contracts `pos.ts`** (`rupees`, `pakistanDayOf`). They were switched in commits 6 and 8, then put back in commit 11. Using the shared modules in client code added first-load JS: analytics 180 → 181 kB, products page 10.4 → 10.7 kB, and **every storefront store page 448 → 449 kB** (storefront client code loads `contracts/store-settings` → `pos.ts`). Context rule 7 allows no growth. After the revert, all numbers match the baseline. The pin tests for these copies stay. Possible fix later: B4/B5 could give `@markaz/contracts` `"sideEffects": false` (or ESM output) so tiny shared modules cost nothing, and then switch these copies.
- The B1 money table listed about 17 copies. 5 now use the helper; the rest are kept for the reasons above.

## Found but not touched

- `return-actions.ts:235` prints "At most Rs. 12345" without thousands separators, unlike every other amount (a visible-text item for the owner).
- `pakistanDayStart` is lenient (2026-02-30 rolls over to 2 March). Callers check the text first, so it is kept.
- The working tree shows CRLF files (`core.autocrlf=true`). Git stores LF (`.gitattributes`), so commits are LF.

## Files

New: `packages/platform-kit/src/http-body.ts` (+ test), `packages/contracts/src/rupees.ts`, `packages/contracts/src/pakistan-day.ts` (+ 2 tests), `apps/seller/backend/src/lib/coded-body.ts`, tests `apps/seller/backend/test/{body-readers,pagination-params}.test.ts`, `apps/admin/backend/test/body-readers.test.ts`, `apps/{seller,admin}/frontend/test/money-format.test.ts`, `packages/notifications/test/money-format.test.ts`.
Changed: platform-kit and contracts `package.json` (subpath exports `./http-body`, `./rupees`, `./pakistan-day`; no dependency added); seller backend `lib/{orders,mobile-api,account-support,placeholder,articles,pages,support,sales-report,admin-kpi,subscription-payment-admin}.ts`, `lib/storefront/{order-request,contact-submit}.ts`, `app/api/orders/[id]/{cancel,transition,tracking}/route.ts`; admin backend `lib/{admin-account,admin-site-content-http}.ts`; admin frontend `lib/{payouts,subscription-payments,overview,platform-banner}.ts`; contracts `payouts.ts`; notifications `templates.ts`; storefront-data `bff/handlers.ts`, `test/bff-end-to-end.check.ts`.

## Commits

549772c (1) pin tests body readers · a1a76bf (2) readRequestJson · 73aa186 (3) readers switched · 771b851 (4) pin tests money · 7c9d584 (5) formatRupeeAmount · 47d691b (6) money copies switched · aef0e6a (7) Pakistan-day helper · 5272c8c (8) day copies switched · 33c75d1 (9) pin test pagination · deffe8f (10) pageOf · af1ce11 (11) portal/POS copies back (bundle) · (12) this report and the progress line.

## Decisions for the owner

Carried forward from B1 (unchanged, still open):
1. Void TODOs (B1 D9): A, B or C? Default: nothing changes.
2. Declaring `server-only`, `playwright`, `@axe-core/playwright` in B4: "aligning", or "adding a dependency"?
3. lucide-react and tailwind-merge: leave on their own lines (recommended), or align with a screenshot check?
4. React target for the web apps: 19.2.8 (recommended) or another 19.x patch?
5. Commission CSV guard: use the shared `csvCell` (a bare `+92...` cell would lose its apostrophe), or keep its own? **B2 kept its own.**
6. ProductForm slug preview differs from the server for accented names: fix in B6, or leave?
7. Storefront stats day keys at the CO-165 switch: keep the old UTC rows, or rewrite them?
8. CO-196 stale, CO-226 done, CO-171 already 404: for the tracker owner.

New from B2:
9. **Shared helpers in client bundles:** may a later batch set `"sideEffects": false` on `@markaz/contracts` (and check that the bundles shrink or stay equal), so the seller portal and POS copies can use the shared rupee and day helpers? Or should those copies stay for good?
10. `return-actions.ts` refund-cap message prints the amount without thousands separators ("Rs. 12345"): make it "Rs. 12,345" (a visible text change, B6 list), or leave?
