# S13-B1 Audit and baseline (read-only)

Branch `sprint-13-refactor`, created from `main` at `bb32381` (the Sprint 12 merge, PR #10). This batch changed **no application file, no dependency and no lockfile**. The only files written are this report and `sprint-13-prompts/PROGRESS.txt`. Throwaway scripts lived in a scratch folder outside the repo.

The owner's own uncommitted files (`versions/`, root `index.html`, `.claude/launch.json`) were already there before this batch. They were left as they are and are not staged.

## Summary

- **Three biggest findings**
  1. **Analytics and dashboard counters use three different "day" rules.** `lib/analytics.ts` uses UTC days. `lib/dashboard-numbers.ts` uses the **server's local midnight** (`new Date(y, m, d)`), so the result depends on the machine's time zone. `storefront-stats.ts` and `admin-traffic.ts` use UTC days. Earnings, POS, the sales CSV, the admin KPI and broadcast already use Pakistan days, through **five separate copies** of the +5 h offset. CO-165 and CO-185 touch all of these.
  2. **The body readers are mostly exact copies.** There are 14 readers. The three `readBody` in the order routes are byte-for-byte the same as `readOrderBody`. `readAccountBody` (seller) and `readAdminBody` (admin) differ only in their error class and one message word. Only four readers have a size cap, and their caps and status codes all differ (16 KB/400, 32 KB/400, 32 KB/400 in the BFF, 413 on the internal routes). A single reader with options can reproduce all of them, with low risk.
  3. **Dependency drift is wider than the context file says.** The web apps run **two React versions at once**: admin backend and admin frontend resolve 19.2.8, while the seller portal, seller backend, storefront and theme lab resolve 19.0.1. `web-query` resolves 19.3.0 (the mobile version) in its tests. `lucide-react` is on **four versions** (0.359 / 0.400 / 0.487 / 1.48). `tailwind-merge` 2.6.1 (storefront and themes) is the Tailwind v3 line, but the code uses Tailwind v4 syntax.
- **Duplicate groups ranked by risk (highest first):** error-to-response mapping (high: do not merge) > money formatters (medium) > Pakistan-day helpers (medium, touches CO-165) > CSV guard (medium) > slug helpers (medium) > phone / WhatsApp links (medium) > pagination parsing (low) > body readers (low for the copies, medium for the capped ones).
- **Dependency families that look dangerous:** lucide-react (icon drawings change between versions, which is a visible change), tailwind-merge 2→3 (merge results change), eslint 8→9 for the seller apps (needs a flat config). React web 19.0.1→19.2.x is medium risk.
- **Point estimate B2..B8:** 27 points (the tracker says 20; Phase 12 did about 6). See Part F.

- **Baseline (Part E):** **5,259 / 5,259 tests pass** (the same as Sprint 12), 27/27 type-checks pass, lint 0 warnings and 0 errors in all 10 lint workspaces, 7/7 guards pass, 5/5 builds exit 0. Test time 666 s, type-check time 223 s, build time 343 s (5 builds).
- **CO-171 looks already fixed:** a production build of today's code answers **404** for `/themes/farooq` (and for `/themes/perfecto`, `/themes/no-such-theme`); `/themes/stiletto` answers 200.

---

## Part A: big files

### A1. Files over 600 lines

Measured with `git ls-files` (`.ts .tsx .js .mjs .cjs .mts`). Excluded: node_modules, .next, generated files, `.d.ts`, sprint and version folders, and `packages/mobile-kit` (V2; its `primitives.tsx` has 860 lines and is left alone).

| Lines | File | Contents / sections | Natural split | Importers (non-test) | Pinned by tests |
|---:|---|---|---|---|---|
| 1498 | seller-backend `test/products.test.ts` | 77 tests; setup to line 489; then images, publishing, trash, retention, inventory routes, CO-72 | per section → `products-{create,images,publishing,trash,retention,inventory}.test.ts` + `test/support/products-world.ts` | – | is a test |
| 1390 | seller-backend `test/store-settings.test.ts` | 91 tests; setup to 154; PATCH, readiness/go-live, delivery pricing, message overrides, custom domain, Stiletto config, tax, content/phone hero, fonts | per section (about 8 files) + shared world | – | is a test |
| **1227** | seller portal `app/(dashboard)/s/[storeId]/orders/[id]/page.tsx` (was 1256) | see A2 | see A2 | route | `layer-pages.test.ts` (no focus refresh), `tax-view.test.ts` (reads the file text: tax row before `<Row label="Total">`) |
| 1179 | seller-backend `test/storefront-orders.test.ts` | 76 tests; in-memory world to 239; create, idempotency, stock, bad products, validation, store, lookup, variants, OB-3, CB-5, tax | per section + `support/storefront-world.ts` | – | is a test |
| 1057 | seller-backend `test/subscription-payments.test.ts` | 68 tests; world to 300; 7 `=====` sections | per section | – | is a test |
| 1055 | seller-backend `test/team.test.ts` | 49 tests; world/helpers to 296; invite, seats, accepting, resend/role/disable, who may call, settings groups, safe default, settings by role, cashier | per section | – | is a test |
| **1009** | `packages/notifications/src/templates.ts` | see A2 | see A2 | 3 (`index.ts`, `outbox.ts`, `whatsapp.ts`) + subpath export `./templates` | `templates.test.ts` (431 lines, 29 tests), `broadcast-template.test.ts`; **no full-output snapshot** |
| 978 | seller-backend `test/product-bulk.test.ts` | 44 tests; setup to 367; SEO, CSV, import, export, encoding, duplicate, media safety, channels | per section | – | is a test |
| 877 | seller-backend `test/order-cancel.test.ts` | 40 tests; setup to 315; 9 unnamed sections | 2–3 files | – | is a test |
| 792 | seller portal `components/pos/PosCounter.tsx` | counter screen, cart, pay sheet, shift bar | under 800; leave (B5 warning threshold) | 1 | 3 test files read it |
| 789 | `themes/stiletto/.../checkout/checkout-section.tsx` | form, summary, own `formatCurrency` | leave (theme; CO-200) | 2 | 2 |
| 775 | seller portal `components/dashboard/ProductForm.tsx` | form, own `slugify` | leave | 2 | 2 |
| 729 | seller portal `components/ui/sidebar.tsx` | shadcn generated primitive | leave (vendor code) | 4 | 0 |
| 704 | `packages/auth/src/policy.ts` | capability table and checks | leave (data) | 3 | 7 |
| 699 / 693 / 689 / 655 / 654 / 652 / 642 / 618 / 617 / 609 / 603 | test files: media-registry, card-payment, admin-settings (admin), mobile-data, articles-write, returns-seller, order-confirmation, order-payment-notes, auth can, pages-write, pos-sales | – | leave | – | tests |
| 682 / 668 | `scripts/lib/example-stores-catalogue.mjs`, `scripts/seed-example-stores.mjs` | seed data | leave (data) | 3 / – | 1 |
| 674 | admin frontend `lib/site-content.ts` | site content editor model | leave | many | 2 |
| 655 | `packages/storefront-data/src/transport/remote.ts` | remote transport | leave | 2 | 19 |
| 645 / 608 | contracts `store-settings.ts`, `site-content.ts` | schemas | leave | 14 / 4 | 9 / 5 |
| 636 / 619 | seller-backend `lib/pos-sales.ts`, `lib/store-settings.ts` | domain logic | leave | 5 / 15 | via route tests |

**Files over 800 lines: 9** (2 source + 7 tests). With mobile-kit `primitives.tsx` (V2, not touched) the count is 10.

### A2. Proposed exact splits

**Order detail page** (`apps/seller/frontend/app/(dashboard)/s/[storeId]/orders/[id]/page.tsx`, 1227 lines). New folder `components/dashboard/orders/detail/` (next to the existing `StatusSteps`, `ConfirmationPanel` etc.):

| New file | Moves (current lines) |
|---|---|
| `courier-form.ts` (pure) | `COURIER_OPTIONS`, `OTHER_COURIER`, limits, `HTTP_URL`, types, `courierFormFrom`, `checkCourierForm` (90–141) |
| `CourierFields.tsx` | `FIELD_CLASS`, `FieldError`, `CourierFields` (143–227) |
| `DispatchDialog.tsx` | 228–335 |
| `EditTrackingDialog.tsx` | 336–440 |
| `CancelOrderDialog.tsx` | `CANCEL_REASONS`, `OTHER_REASON`, limits, `SKIP_WORDS`, `stockNoticeText`, the dialog (441–620) |
| `MarkCollectedDialog.tsx` | `ORDER_CHANGED_MESSAGE`, the dialog (621–700) |
| `AddNoteBox.tsx` | `NOTE_TEXT_MAX`, the box (701–763) |
| `OrderTimeline.tsx` | `TIMELINE_DOT`, the timeline (764–795) |
| `page.tsx` keeps | default export `OrderDetailPage`, `OrderDetail`, `Row`, `DetailSkeleton`, `ACTION_LABEL`, `CONFIRM_COPY`, `ActionError` (about 520 lines) |

Proof that the output is the same: (1) before the move, add node tests for the pure parts (`checkCourierForm`, `courierFormFrom`, `stockNoticeText`) and keep them green after the move. (2) The existing text tests must keep passing: `tax-view.test.ts` needs `taxRowLabel(...)` and `<Row label="Total">` to stay in `page.tsx`, so `Row` and the totals block stay. (3) `layer-pages.test.ts` (no `refreshOnFocus`) must also scan the new files, so add them to its list. (4) The production build and a real-browser walk of one order (dispatch, edit tracking, cancel, collect, note) at 375 px in B8 (V-02).

**Notification templates** (`packages/notifications/src/templates.ts`, 1009 lines; the `TEMPLATES` object alone is lines 157–825). `templates.ts` stays the entry point because `package.json` exports `./templates` to it. It re-exports everything:

| New file | Moves |
|---|---|
| `src/templates/names.ts` | `TEMPLATE_NAMES`, `TEMPLATE_VARIABLES`, `MULTILINE`, `LINKS`, types, `TemplateDefinition` (12–156) |
| `src/templates/orders.ts` | order_*, low/out_of_stock, return_*, review_received_seller, abandoned_cart |
| `src/templates/account.ts` | password_*, email_*, store_live, store_paused, account_suspended/reactivated |
| `src/templates/billing.ts` | payout_*, payment_*, subscription_*, referral_* |
| `src/templates/team-support.ts` | admin_invite, staff_*, contact_*, ticket_admin_reply, broadcast |
| `src/templates/render.ts` | `TemplateError`, `escapeHtml`, `placeholdersOf`, `templateProblems`, `isTemplateName`, fill helpers, `renderTemplate` (826–980) |
| `src/templates/format.ts` | `formatRupees`, `ItemLine`, `formatItems`, `paymentMethodLabel` (981–end) |
| `src/templates.ts` | `TEMPLATES = { ...orders, ...account, ... }` **built in `TEMPLATE_NAMES` order** (key order is visible through `Object.keys`), plus `export *` |

Proof that the output is the same: **before** the split, add `test/templates-golden.test.ts`. It renders every name in `TEMPLATE_NAMES` (a) with every declared and optional variable set to a fixed value (`"<var>-v"`, links `https://x.test/<var>`, multiline values with `\n`), (b) with optional variables empty, and (c) with `{ footer: "F1\nF2" }`. It compares `{subject, text, html, whatsapp}` against a committed fixture `test/fixtures/templates.golden.json`, generated from the current file and committed in its own commit. The same test must pass byte for byte after the split. It also checks that `Object.keys(TEMPLATES)` equals `TEMPLATE_NAMES`.

**Big test files:** split by their existing section comments into `<area>-<section>.test.ts`. Move the in-memory worlds to `test/support/*.ts`. The per-file test count must be equal before and after (`# tests` sum per workspace). The seller-backend total of 2,441 must not change.

---

## Part B: duplicates

### B3. Request body readers (CO-44)

| # | Reader | File | Call sites | Size limit | Empty body | Invalid JSON → | Schema failure → | Content-type check |
|---|---|---|---:|---|---|---|---|---|
| 1 | `parseBody` (returns result) | seller-backend `lib/placeholder.ts` | 9 (products, categories, ...) | none | parse error → 400 | **400** `{error:'Body must be JSON'}` | **422** `{error:'Invalid request', issues:[{path,message}]}` (all issues) | no |
| 2 | `readOrderBody` | `lib/orders.ts` | 1 | none | 400 | 400 `ORDER_BODY_INVALID` "The request body must be a JSON object." `{field:null}` (envelope `errors[]`) | 400 `ORDER_BODY_INVALID` `"field: msg"`, field = first path segment | no |
| 3–5 | `readBody` ×3 | `api/orders/[id]/{cancel,transition,tracking}/route.ts` | 3 | none | same as #2 | **identical to #2** | identical to #2 | no |
| 6 | `readMobileBody` | `lib/mobile-api.ts` | 4 | none | 400 | same code/message as #2 | no schema; **also refuses a non-object** (array, null) with 400 | no |
| 7 | `readAccountBody` | `lib/account-support.ts` | 25 | none | 400 | 400 `ACCOUNT_BODY_INVALID` "The request body must be JSON", field `body` | 400, field = unknown key, else **full dotted path**, else `body` | no |
| 8 | `readAdminBody` | admin `lib/admin-account.ts` | 20 (+7 other) | none | 400 | 400 `ACCOUNT_BODY_INVALID` "**Body must be JSON**", field `body`; admin envelope `{error,code,field}` | same rule as #7 | no |
| 9 | `parseArticleBody` | `lib/articles.ts` | 2 | none | 400 | 400 `ARTICLE_INVALID` "Body must be JSON", field `body` | unknown key → "The field X cannot be set here."; else field = **first path segment** | no |
| 10 | `parsePageBody` | `lib/pages.ts` | 3 | none | 400 | same as #9 with `PAGE_INVALID` | same as #9, fallback "The page is not valid." | no |
| 11 | `parseSupportBody(code)` | `lib/support.ts` | 5 | none | 400 | 400 `<code>` "Body must be JSON", field `body` | same as #9 with the caller's code | no |
| 12 | `readJsonBody` | `lib/storefront/order-request.ts` | 8 | **32 KB**; checks `content-length` first, then text length | `JSON.parse('')` → 400 | 400 `INVALID_REQUEST` "Request body must be valid JSON." (storefront envelope `{error:{code,message}}`) | separate `invalidBody`: `"path: msg"`, field = full path | no |
| 13 | `readBody` (contact) | `lib/storefront/contact-submit.ts` | 2 | **16 KB**, text length only, message "**The message is too long.**" field `message` | text read error → '' → 400 | 400 `INVALID_REQUEST` "Body must be JSON." | unknown key or first path segment | no |
| 14 | `readJson` (BFF) | `packages/storefront-data/src/bff/handlers.ts` | 1 (pipeline) | **32 KB** like #12 | 400 | same text as #12, returns a `Response` | as #12 | no |
| 15 | `readJson` (admin site content) | admin `lib/admin-site-content-http.ts` | 2 | none | 400 | 400 "Body must be JSON" (**no code, no field**) | caller: 422 issues | no |

Readers written inline in routes (not helpers): admin `commission/default`, `commission/stores/[id]`, `platform-appearance`, `settings`, `storefront-banner`, `stores/[id]/status` (all `400 'Body must be JSON'`, no code). Admin `products/[action]` and `reviews/[action]`, and seller `workspace/stores`, use `json().catch(() => null)`, which means **an invalid body is treated as an empty body**. Others: `admin/session` (text, **413** above a login cap), seller `stores` POST (413), `billing/checkout` (`{error:'invalid JSON'}` 400), `media/[id]` (400 `RENAME_INVALID` field `name`), `unsubscribe` (**404** "This link is not valid."), `notification-prefs` (400 field `body`). Signed internal routes (`internal/sync/*`, `internal-signature.ts`, admin `internal-auth.ts`, `_guard.ts`) read the raw text for the HMAC and answer **413** or 401 above their cap. Stripe webhooks read raw text. Those must stay raw readers.

**Where they DIFFER:** (a) the envelope (`errors[]` / `{error}` / `{error:{code,message}}` / result object); (b) the code (`ORDER_BODY_INVALID`, `ACCOUNT_BODY_INVALID`, `ARTICLE_INVALID`, `PAGE_INVALID`, `<caller code>`, `INVALID_REQUEST`, none); (c) the message wording ("must be JSON" / "must be a JSON object." / "must be valid JSON." / "Body must be JSON." with a full stop); (d) which field is named (first segment, full dotted path, unknown key first, `null`, `body`); (e) the size cap and its status (none / 16 KB→400 field `message` / 32 KB→400 / 413); (f) 422 with all issues (#1, #15) against 400 with the first issue; (g) the non-object refusal (#6 only).

**Proposal:** one function in `packages/platform-kit/src/http-body.ts` (no Next import, so both backends and the BFF can use it):

```ts
readJsonBody(request, { maxBytes?: number, checkContentLength?: boolean, requireObject?: boolean })
  -> { ok: true, value } | { ok: false, reason: 'too_large' | 'invalid_json' | 'not_object' }
```

`firstIssue(error, { field: 'first' | 'path' | 'unknownKeyFirst' })` returns the field and the message. Each family keeps a thin wrapper that maps the reason to its own error exactly as it does today (`readOrderBody`, `readAccountBody`, `readAdminBody`, `parseArticleBody`/`parsePageBody`/`parseSupportBody`, `readJsonBody` storefront, contact `readBody`, BFF `readJson`, `parseBody`). Merge steps: delete the three route copies #3–#5 in favour of `readOrderBody` (identical); fold #9/#10/#11 into one `parseCodedBody(code, fallbackMessage)`. Keep inline `catch(() => null)`, 413 raw readers and webhooks as they are, and list them. **Tests needed first:** only `readAccountBody` has a direct test file today. Add pin tests per wrapper (invalid JSON, empty body, too large, first-issue field, unknown key) before B2 touches them.

### B4. Other duplicate groups

**Money formatters** (all "Rs.", none "Rs" without a dot; mobile-kit also uses "Rs.")

| Copy | Rounds | Negative | Non-finite | Grouping |
|---|---|---|---|---|
| notifications `formatRupees` | yes | "Rs. -5" | → "Rs. 0" | en-US |
| storefront-data `money.ts formatRupees` | Intl (half-expand) | "-Rs. 5" | "Rs. NaN" | en-PK Intl, 0 decimals |
| seller portal `earnings.formatPkr`, admin `payouts.formatRupees` (identical) | yes | "-Rs. 5" | "-" | en-US |
| seller portal `format.formatRs`, admin `subscription-payments.formatRs`, admin `overview` `money`, seller `channel-report-view` `pkr`, seller-backend `subscription-payment-admin` `rupees` | **no** (decimals kept) | "Rs. -5" | "Rs. NaN" | en-US |
| seller `tax-view` `rupees`, contracts `pos.ts` `rupees` (rounds), stiletto `formatCurrency` ×2 + `order-confirmation` `money` (rounds), `packages/core formatPKR` | mixed | "Rs. -5" | – | en-PK |
| notifications `push.ts` `rupees` | yes, **clamped at 0** | "Rs. 0" | "Rs. 0" | en-US |
| admin `format.formatMoney` | **minor units, 2 decimals** (another job, ID-18) | "-Rs. 12.50" | "-" | en-PK |
| `plans.ts` / `subscription-view.ts` "Rs. X / month" or "Free" | no | – | – | en-US |

en-PK and en-US print the same digits on Node 22 (checked: `1,234,567.5`). The real differences are rounding, the negative sign position, non-finite handling and clamping. **Risk: medium.** 17 copies, about 60+ call sites. Pinned by tests: earnings, payouts, templates, channel-report, tax-view, pos receipts. Not pinned: the overview, subscription-payments and `formatRs` copies. Proposal: one `formatRupees(amount, { negative: 'before'|'after', nonFinite: '-'|'0'|..., round: true|false, clampZero })` in platform-kit, with each copy calling it using its current options. A per-call-site test is needed before any copy is replaced. Stiletto is part of CO-200.

**Pakistan-day / date-range helpers (5 copies of the +5 h offset)**

| Copy | File | What | Pinned |
|---|---|---|---|
| `karachiDayLabel`, `resolvePeriod` | contracts `payouts.ts` | label and period (earnings, commission report, broadcast) | yes |
| `pakistanDayOf` | contracts `pos.ts` | day label (POS void, shifts) | yes |
| `pakistanDayStart`, `createdAtRange` | seller-backend `lib/orders.ts` | from/to filter of the order list and sales report | yes |
| `PAKISTAN_OFFSET_MS` today | seller-backend `lib/sales-report.ts` | today label | yes |
| `KARACHI_MS` day start | seller-backend `lib/admin-kpi.ts` | admin KPI periods | yes |
| `PAKISTAN_OFFSET_MS` | seller portal `lib/format.ts`, `lib/sales-export.ts` | display dates, export ranges | partly |
| `PKT_OFFSET_MS` | admin frontend `lib/platform-banner.ts` | banner schedule input | yes |

**UTC or server-local days still in use (CO-165 / CO-185):** `lib/analytics.ts` (`dayOf`, `periodStart`: UTC; "today / 7 / 30 / 90" and the day series), `lib/dashboard-numbers.ts:38` (`new Date(y, m, d)`: **server-local** midnight for "orders today"; the daily sales come from analytics, so UTC), `lib/storefront-stats.ts statDay` (UTC day key of the visit counter), `lib/admin-traffic.ts` (UTC days for the admin traffic chart). Risk: medium (a behaviour change, approved for B6 only). For B2: make one `pakistanDay` module in contracts (`pakistanDayOf`, `pakistanDayStart`, `addDays`) and point the existing Pakistan-day copies at it **without changing the UTC users**. B6 then switches analytics, the dashboard and stats (stats day keys stored in the DB: decide whether old UTC keys are kept as they are).

**Error-to-response mapping:** seller `handleRouteError` (`{errors:[{message}], code?, field?}`, **no `Cache-Control` on HttpError**, 128 files); `handleOrderError` and `handleProductError` wrap it (order/product codes inside `errors[0]`); `handleStorefrontError` (`{error:{code,message}}`, always no-store, 11 files); admin `errorResponse` (`{error, code?, field?}`, always no-store, 78 files). These are **different public envelopes on purpose**, so **risk: high, do not merge** (context rule 5). Only possible clean-up: none needed. List only.

**CSV formula guard:** platform-kit `csvCell` (`= + - @ \t \r` → apostrophe, plain E.164 `+` and 7–15 digits exempt; used by audit, referrals, sales report); admin `commission-report-csv.ts csvCell` (**the same, but without the E.164 exemption**); seller `product-csv.ts neutraliseCell`/`restoreCell` (also guards after leading apostrophes and can be undone on import; phones exempt only with `plainPhones`, 10–15 digits; used by product export and customers CSV). Risk: medium. The commission copy can call platform-kit only if no commission cell can be a bare E.164 (store name or id: a store named "+923001234567" would lose its apostrophe). Ask the owner, or keep it. The product CSV must stay separate (round trip).

**Pagination parsing:** seller `parseIntParam` (clamps; a bad value falls back; 17 files, 20 call pairs, page max 100000 or 10000); `support.pageOf` (the same clamp, page max 10000, 3 files); admin `readInteger` (**strict: a bad value returns null, so the route answers 400**; 9 files); `api-v1.ts` its own. Risk: low. `pageOf` can become `parseIntParam` calls (same results, including blanks). Admin stays strict (a different answer). Pinned by list tests in both backends.

**Slug helpers:** seller-backend `categories.slugFromText` (NFKD, strip accents, `[^a-z0-9]+`→`-`, cut to max) used by category, product, article and page; `workspace.slugify` (same + `'store'` fallback below the minimum length: an inline copy of `slugFromText`); seller portal `articleSlugify` (same as `slugFromText` + `trim`, front-end preview); `ProductForm.slugify` (**no NFKD and no cut**: the preview may differ from what the server stores for "Café"); `packages/core slugify` (`\w`-based; package unused, CO-228); stiletto `slugify` (`&`→`and`, matching only); theme demo inline. Risk: medium. Low for `workspace.slugify` → `slugFromText(name, MAX) || fallback`. The ProductForm difference is a visible preview change, so list it for the owner and do not fix it in B2.

**Phone normalisation / WhatsApp links:** contracts `normalizePhoneE164` (the canonical one; also `phoneKeyOf`); notifications `whatsappLink` (uses E.164, null unless a PK mobile; used by the seller portal); seller-backend `support.whatsappLink` (**its own digits rule**: 00/0 prefixes, 10–15 digits, any country, text cut to 1000); contracts `posWhatsappUrl` (raw digits ≥10, no normalisation); stiletto `formatPhoneNumber` (display). Risk: medium. The two `whatsappLink` functions give different answers for a non-PK number or one with letters. Keep them separate or ask the owner.

### B5. Duplicate groups by risk

| Group | Risk | Copies | Call sites | Pinned by a test now |
|---|---|---:|---:|---|
| Error mapping | **high: keep** | 5 | ~220 files | yes |
| Money formatters | medium | 17 | ~60 | about half |
| Pakistan day | medium | 7 (+4 UTC users) | ~25 | yes, except the UTC users' days |
| CSV guard | medium | 3 | 6 | yes (platform-kit, product-csv, audit) |
| Slug | medium | 6 | ~10 | partly |
| Phone / WhatsApp | medium | 4 | ~12 | yes (notifications), support: partly |
| Pagination | low | 3 (+v1) | ~40 | yes |
| Body readers | low (copies) / medium (capped) | 15 + inline | ~95 | thin: write pin tests first |

---

## Part C: dependencies

### C6. Declared in more than one workspace with different ranges (installed = what pnpm resolved for that workspace)

| Family | Ranges (workspaces) | Installed |
|---|---|---|
| react / react-dom | `^19.0.0` admin backend+frontend → **19.2.8**; `^19.0.0` seller backend+portal, storefront, `19.0.1` theme-lab → **19.0.1**; `19.3.0` admin/seller mobile, mobile-kit peer → 19.3.0; peers `^19.0.0` (themes, storefront-data, theme-kit, web-query → **19.3.0** in its tests), core `>=18` | 3 versions |
| typescript | `^5`, `^5.0.0`, `^5.5.4`, `^5.6.3` (24 web workspaces) → 5.9.3; `6.0.3` (3 mobile) | 5.9.3 / 6.0.3 |
| @types/node | `^20` (admin frontend, seller portal, storefront, theme-lab, auth) → 20.19.43; `^22` (the rest, 15) → 22.20.1 | 2 |
| @types/react | `^19`, `^19.0.0`, `^19.0.1`, `19.2.18` → 19.2.18; `19.3.3` (mobile) and web-query `^19.0.0` → 19.3.3 | 2 |
| @types/react-dom | `^19`, `^19.0.0`, `^19.0.1` | 19.2.4 (one) |
| eslint | `^8.57.0` seller backend+portal (`.eslintrc.json`, `next lint`) → 8.57.1; `^9` storefront (flat, FlatCompat), `9.39.5` mobile ×3 | 2 |
| lucide-react | `^0.359.0` seller portal, `^0.487.0` admin frontend, `0.400.0` four themes, `^1.48.0` storefront | **4** |
| tailwind-merge | `^3.3.0` admin frontend → 3.7.0; `^2.4.0` storefront, `2.6.1` themes → 2.6.1 | 2 |
| tailwindcss | `^4`, `^4.3.3` → 4.3.3; `4.3.2` themes | 2 (patch) |
| mongoose | `^8.8.0` (admin backend, billing), `^8.24.1` (root, seller backend, db-schemas, sync-core) | 8.24.1 (one) |
| jose | `^5.2.3` auth, `^5.9.6` seller backend | 5.10.0 (one) |
| zustand | `^4.5.2` storefront-data, `^4.5.4` core | 4.5.7 (one) |
| class-variance-authority / clsx | `^0.7.0` vs `0.7.1`; `^2.1.1` vs `2.1.1` | one each |
| shadcn | `^4.21.0` portals, `4.13.0` stiletto | 2 |
| @tailwindcss/postcss | dependency in the seller portal, devDependency elsewhere | 4.3.3 |
| expo-* | exact in the apps, `~` peers in mobile-kit | one each (V2) |
| zod | `^4.4.3` everywhere, `4.4.3` storefront-data | 4.4.3 (one) |

All 6 Next apps: `next ^15.5.27` → 15.5.27 (aligned).

**Undeclared imports** (imports compared with each workspace's package.json): `server-only`, storefront (15 files) and admin frontend `lib/platform-theme.ts`; `playwright` and `@axe-core/playwright`, storefront `scripts/a11y-axe.mjs`. **zod in mobile-kit is declared now** (`^4.4.3`), so that old item is fixed. No other undeclared package was found in apps, packages or themes.

### C7. Alignment targets and order (safest first)

1. **Range-only (installed version unchanged; the lockfile changes only in its specifier lines):** mongoose → `^8.24.1`; jose → `^5.10.0`; zustand → `^4.5.7`; cva `0.7.1`; clsx `2.1.1`; @types/react-dom `^19.2.4`. No code effect.
2. **Declare what is used:** `server-only` in storefront and admin frontend (the version Next already ships); `playwright` and `@axe-core/playwright` as storefront devDependencies, or move the script out of the app. *Owner: this adds manifest lines, so does it count as "adding a dependency"?*
3. **Patch:** tailwindcss themes 4.3.2 → 4.3.3; shadcn stiletto 4.13 → 4.21 (CLI only, no runtime).
4. **typescript web** → `^5.9.3` everywhere (already installed). Mobile stays on 6.0.3 (Expo 58 template; its own line).
5. **@types/react** → `19.2.18` exact in web, and `web-query` devDependency pinned to 19.2.18 (today it resolves the mobile 19.3.3). Mobile stays on 19.3.3.
6. **@types/node** → `^22` for the 5 `^20` workspaces (Node 22 is the engine). Possible type errors around `Buffer`/`Uint8Array` generics in the frontends; tsc will show them.
7. **react / react-dom web** → one exact version for all web apps and themes: the admin's **19.2.8** (already built and run in admin). Seller backend, portal, storefront and theme-lab move up from 19.0.1. Check: hydration warnings in the B8 walk, `useFormStatus` and `use` behaviour, and the React security advisories of Dec 2025 (19.0.1 is a patched line for the first RSC advisory; later advisories were fixed in later patch versions; check them before choosing). Mobile stays on **19.3.0** (pinned by Expo 58 / React Native; written reason: V2, decision 4).
8. **eslint 8 → 9 for seller backend and portal:** a flat config via `FlatCompat` like the storefront; `next lint` is deprecated in Next 15.5, so change to `eslint .`. Dev-only, but lint results can change.
9. **tailwind-merge 2.6.1 → 3.x for storefront and themes:** 2.x targets Tailwind v3 class syntax. Merge results for v4 classes (`bg-(--x)`, `shadow-xs` ...) can differ, which is a visible change. Needs a test that runs `cn()` over the class strings the themes use, comparing before and after. **Dangerous.**
10. **lucide-react:** four lines; icon drawings and names change between 0.359, 0.400, 0.487 and 1.48 (1.x dropped brand icons). Any move changes how icons look. **Recommendation: leave each on its own line in B4 and list it (reason: visible change, context rule 9)**, or at most align the seller portal to the admin's 0.487 after a screenshot check. **Most dangerous.**

---

## Part D: rules and TODOs

### D8. Lint and TypeScript today

| Workspace | Lint | Config |
|---|---|---|
| seller backend, seller portal | eslint **8.57**, `next lint` | `.eslintrc.json` `next/core-web-vitals` (+ `@typescript-eslint` plugin in the portal) |
| storefront | eslint **9**, `eslint .` | flat `eslint.config.mjs` (FlatCompat `next/core-web-vitals`, `next/typescript`) |
| admin/seller mobile, mobile-kit | eslint 9 flat | V2 |
| core, design-tokens, platform-kit, web-query | `lint` = `tsc --noEmit` | – |
| admin backend, admin frontend, theme-lab, other packages, themes | **no lint script** | – |

TypeScript: all 27 workspaces have `strict: true`, and none has `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` or `noImplicitOverride`. `noUnusedLocals`, `noUnusedParameters` and `noImplicitReturns` are on only in admin backend, billing and notifications (+ `noFallthroughCasesInSwitch` in admin backend and billing).

**Errors each flag would show now** (`npx tsc --noEmit --incremental false <flag>` in the workspace; the flags not listed show 0 everywhere measured: `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`):

| Workspace | noUnusedLocals + noUnusedParameters | noUncheckedIndexedAccess | exactOptionalPropertyTypes |
|---|---:|---:|---:|
| seller backend | 5 | 20 | 19 |
| seller portal | 11 | 43 | 57 |
| admin backend | 0 (already on) | 13 | 13 |
| admin frontend | 2 | 96 | 53 |
| storefront | 10 | 28 | 125 |
| contracts | 0 | 5 | 0 |
| auth | 0 | 1 | 0 |
| notifications | 0 (already on) | 0 | 3 |
| storefront-data | 1 | 6 | 22 |
| platform-kit | 0 | 0 | 1 |
| themes/stiletto | 37 | 16 | 56 |

Proposed for B5: turn on `noImplicitReturns`, `noFallthroughCasesInSwitch` and `noImplicitOverride` everywhere (0 errors); `noUnusedLocals`/`noUnusedParameters` in all web apps and packages (29 small fixes, all dead code; stiletto's 37 with CO-200); `noUncheckedIndexedAccess` in contracts, auth, notifications and platform-kit only (6 errors). `exactOptionalPropertyTypes` and app-wide `noUncheckedIndexedAccess` are left for later (about 600 errors in total; the fixes would touch behaviour-sensitive code).

**Proposals for B5**

- **Import boundaries: a repo guard script `scripts/check-boundaries.mjs` (`check:boundaries`), not an ESLint plugin.** Why: half the workspaces (admin backend and frontend, packages, themes) have no ESLint at all, and B5 must not add a dependency. The repo already runs 7 guards of this kind (`check:*`), so this would be the 8th. Rules: an app imports another workspace only by package name (no `../../packages/...` paths); no app→app; no package/theme→app (`@/` or `apps/`); storefront never imports `apps/seller/**`; theme-lab isolation as today. **Today it would report 31 files:** admin backend 10 source files with relative `../../../../../packages/contracts/src/...` type imports, and 21 test files (admin backend, seller backend) with relative package imports. No app→app and no package→app import was found. `no-restricted-imports` could be added in the three ESLint workspaces later, but it does not cover the rest. dependency-cruiser would be a new dependency and is more than is needed.
- **File-size warning:** the same guard (or `check:size`): warn above 800 lines, using the B1 exclusion list (mobile-kit, generated, `components/ui` vendor). It warns, never fails; 9 files today, 0 after B3 (tests included).
- **No non-route exports from Next route files:** the same guard scans `app/**/route.ts`, `page.tsx` and `layout.tsx` for exports other than the Next names. **Today: 3**, all type-only `export interface ...RouteContext` in admin backend (`commission/stores/[id]`, `stores/[id]`, `stores/[id]/status`). Types are erased, so allow `export type/interface`, or move them to lib.
- **Strictness:** turn on the flags with zero or few errors first. See the table above. `noUncheckedIndexedAccess` is proposed as a later item (too many errors for one sprint).
- Proof by deliberate violation (V-06): each rule gets a fixture test like `design-tokens` "the guard really fails".

### D9. The three "owner-only void" TODOs

Where: (1) admin backend `app/api/admin/subscription-payments/[id]/void/route.ts:11`; (2) seller backend `lib/subscription-payment-admin.ts:271` (`voidPayment`); (3) seller backend `app/api/internal/subscription-payments/void/route.ts:11`.
What they guard: voiding a subscription payment, and in particular taking back a **confirmed** one (the subscription goes back to what it was).
**What the admin levels allow today:** the admin route already requires capability `payments.void`, which only the **owner** level has. This is pinned by `admin-levels.test.ts:194`: owner can void; finance can confirm/reject but not void; operations and customer_support can do neither. So the TODO is **already fulfilled, and is stricter than it asks** (all voids are owner-only, not just confirmed ones). The seller backend internal route only knows the admin id (signed call), not the level. It trusts the admin backend.
Options (not decided): **A** keep as it is and delete the three stale TODO comments (comment-only, no behaviour change); **B** let finance void *open* (requested/claimed) payments while confirmed stays owner-only (a new capability split: a behaviour change); **C** also send the admin level in the signed call and check it in the seller backend (defence in depth: a behaviour change only for a forged or old caller). B6 default per decision 5: A only if the owner approves; otherwise nothing.

### D10. CO-171 roadmap theme "farooq" answers 200

**Measured on a production build of today's code** (storefront `build` then `start` through `dev-throwaway.mjs`, throwaway database, seller backend running): `GET /themes/farooq` → **404** (three requests), `/themes/perfecto` → 404, `/themes/no-such-theme` → 404, `/themes/stiletto` → 200, `/themes` → 200.

Cause of the old 200 and why it is gone: `app/(marketing)/(live)/themes/[slug]/page.tsx` calls `notFound()` when `findTheme` returns null. Since Sprint 15 phase 1, `galleryThemes()` (`content/marketing/themes.ts:35`) drops every `coming_soon` entry, so farooq never finds a card and gets the 404. No prerendered `farooq` file exists in `.next/server/app`.

What is left (fix size **XS, optional**): `generateStaticParams` still returns every `THEME_SLUGS` entry, including the coming-soon and archived slugs. Using `galleryThemes()` there would only skip pointless prerender attempts, with no change in answers. B6 needs no code fix, only the before/after proof (the response codes above) and a regression test that pins 404 for a coming-soon slug. Not checked: `next dev` (production is what users get).

---

## Part E: baseline numbers (B8 repeats these exactly)

### E11. Method (repeat exactly in B8)

Same PC (8 GB RAM, Windows 11, Node 24.18.0, pnpm 9.12.0), nothing else of the project running, Docker with mongo-verify up. Run from the repo root in Git Bash, **one workspace at a time** and in this order: packages/*, themes/*, apps/admin/{backend,frontend,mobile}, apps/seller/{backend,frontend,mobile}, apps/storefront, apps/theme-lab. Times are wall-clock seconds from `date +%s` around each command.

1. **Type-check:** in each of the 27 workspaces `NODE_OPTIONS=--max-old-space-size=1536 pnpm run -s type-check` (`tsc --noEmit`). Note: the workspaces keep their `tsconfig.tsbuildinfo` (incremental), so this is a **warm** time. B8 measures after B2–B7 have run tsc, so it is warm too.
2. **Tests:** in each workspace that has a `test` script, `pnpm run -s test` (log per workspace). Count = sum of the node:test summary lines `ℹ tests N` + Jest `Tests: N total`. The `run-checks.mjs` check files are reported separately and **not** in the total (as in Sprint 12).
3. **Lint:** `pnpm run -s lint` in each workspace that has a lint script; warnings = lines `N:N warning`.
4. **Guards:** `pnpm run -s check:claims|tokens|contrast|page-wrappers|env|motion|brand` from the root.
5. **Builds:** `bash sprint-15-prompts/tools/stop-servers.sh`, then `node sprint-15-prompts/tools/dev-throwaway.mjs <app> build` for seller-backend, seller-portal, admin-backend, admin-frontend (one at a time). Then `seller-backend start` and wait until `/api/storefront/v1/platform-theme` answers, then `storefront build`, then stop servers. Output size = `du -sk --exclude=cache <app>/.next`. First-load JS = the `First Load JS` column of the build log.
6. **Files over 800 lines:** the `git ls-files ... | xargs wc -l` command of Part A with the same exclusions.

### Numbers

**Tests** (all pass, 0 failures, no flaky test failed in this run):

| Workspace | Tests | Seconds |
|---|---:|---:|
| seller backend | 2,441 | 258 |
| contracts | 612 | 16 |
| seller portal | 445 | 14 |
| admin backend | 437 | 173 |
| admin frontend | 388 | 14 |
| db-schemas | 200 | 14 |
| auth | 199 | 6 |
| platform-kit | 160 | 4 |
| mobile-kit (Jest) | 74 | 12 |
| notifications | 73 | 3 |
| seller mobile (Jest) | 55 | 14 |
| design-tokens | 50 | 3 |
| billing | 35 | 6 |
| admin mobile (Jest) | 33 | 14 |
| api-compat | 21 | 1 |
| web-query | 19 | 5 |
| sync-core | 17 | 5 |
| **Total** | **5,259** | **666 s** (all 23 test workspaces, including the check files) |
| check files (not counted) | storefront-data 41 (65 s), stiletto 7 (10 s), theme-lab 7 (7 s), rang 3 (7 s), milli 2 (6 s), noor 2 (5 s) | |

**Type-check:** 27/27 pass, **223 s** in total (warm). Largest: milli 17, seller portal 17, storefront 17, theme-lab 16, stiletto 12, rang 12, admin frontend 11, noor 10; the rest 2–9 s.

**Lint:** seller backend 0 warnings / 0 errors (5 s), seller portal 0/0 (5 s), storefront 0/0 (7 s), admin mobile 0/0, seller mobile 0/0, mobile-kit 0/0, core, design-tokens, platform-kit and web-query (tsc) 0. Admin backend, admin frontend, theme-lab, the other packages and themes have no lint script.

**Guards:** claims, tokens, contrast, page-wrappers, env, motion, brand: **7/7 pass**.

**Builds** (production, one at a time, all exit 0):

| App | Build seconds | `.next` without cache (KB) | First Load JS shared |
|---|---:|---:|---:|
| seller-backend | 101 | 28,943 | 101 kB |
| seller-portal | 78 | 21,502 | 103 kB |
| admin-backend | 57 | 12,618 | 102 kB |
| admin-frontend | 51 | 10,678 | 103 kB |
| storefront | 56 | 17,880 | 104 kB (middleware 38.2 kB) |
| **Total** | **343** | 91,621 | |

**First-load JS of the main pages** (from the build output):

| App | Page | Size | First Load JS |
|---|---|---:|---:|
| seller portal | `/s/[storeId]` (home) | 10.7 kB | 169 kB |
| seller portal | `/s/[storeId]/orders` | 5.38 kB | 177 kB |
| seller portal | `/s/[storeId]/orders/[id]` | 15.5 kB | 219 kB |
| seller portal | `/s/[storeId]/products` | 10.4 kB | 224 kB |
| seller portal | `/s/[storeId]/analytics` | 12.8 kB | 180 kB |
| seller portal | `/s/[storeId]/pos` | 16.8 kB | 198 kB |
| seller portal | `/login` / `/signup` | 3.21 / 4.67 kB | 135 / 154 kB |
| admin | `/` (overview) | 5.56 kB | 236 kB |
| admin | `/commission` | 9.03 kB | 252 kB |
| admin | `/sellers` / `/stores` / `/orders` | 6.3 / 4.6 / 5.39 kB | 249 / 235 / 232 kB |
| admin | `/login` | 7.39 kB | 122 kB |
| storefront | `/` (marketing home) | 4.09 kB | 116 kB |
| storefront | `/pricing` / `/themes` / `/themes/[slug]` | 1.97 / 0.18 / 0.18 kB | 109 / 112 / 112 kB |
| storefront | every `/tenant/[tenantKey]/*` store page | 1.35 kB | 448 kB |

**Files over 800 lines:** 9 (mobile-kit excluded; 10 with it).

### E12. Carry-over evidence (Sprint 13 rows)

| Row | Already fixed in code? | Evidence |
|---|---|---|
| CO-161 | No | Stiletto light tokens unchanged since D-129 (`themes/stiletto` tokens) |
| CO-165 | No | `apps/seller/backend/src/lib/analytics.ts:24-29` UTC `dayOf`/`periodStart` |
| CO-167 | No | Stiletto icon buttons unchanged (no 44 px rule in `themes/stiletto`) |
| CO-168 | No | Stiletto error token unchanged |
| CO-169 | No | `themes/stiletto/src/components/footer/Footer.tsx:116-128`: newsletter inputs `focus-visible:ring-0`, only a border colour change |
| CO-171 | **Yes (production build answers 404)** | `content/marketing/themes.ts:35` filters coming-soon entries, and `themes/[slug]/page.tsx` calls `notFound()`; see D10 |
| CO-180 | No | `docs/themes/milli/ASSETS.md:18` author "**not recorded**" |
| CO-192, 202, 207 | V2, not checked | mobile, out of scope |
| CO-196 | **Stale** | POS was built (Sprint 10 code: `components/pos/*`, `lib/pos-sales.ts`, contracts `pos.ts`); the row's "paused" text is out of date |
| CO-200 | No | Stiletto still builds money itself: `checkout-section.tsx:37`, `CartDrawer.tsx:28`, `order-confirmation-page.tsx:11`, `formatCurrency.ts` |
| CO-208 | No | Stiletto tokens and watermark unchanged |
| CO-214 | No | `packages/auth/test/totp-version.test.ts:46` still `slice(0,-2) + 'AA'` (unchanged when the text already ends in AA); `marketing-payments.test.ts:131` rate-window test unchanged |
| CO-216 | No | inventory contract has only a product-level `imageUrl` |
| CO-219 | No | no "use platform default" notice in admin Appearance |
| CO-226 | **Yes** | fixed in S12-B7 (commit 174fe28, deterministic manager-PIN test) |
| CO-228 | Not removed (decision 5: list only) | `@markaz/core` and `@markaz/design-system` have **no importer** (git grep: only their own folders); old theme editor: `apps/seller/frontend/lib/theme-config-form.ts` is still read by `test/theme-config-form.test.ts` |

---

## Part F: plan check

| Batch | Points | Why |
|---|---:|---|
| B2 shared helpers | 6 | pin tests for about 10 body readers first; body reader + money + Pakistan-day module + pagination + slug; each copy behind options |
| B3 split big files | 5 | golden template test, order page split, 7 test files split with equal counts |
| B4 dependencies | 5 | 10 families one at a time, each with tsc and all tests (~25 min per full test run on this PC) |
| B5 guard rails | 3 | one guard script (boundaries, size, route exports) + fixtures + strict flags that are cheap |
| B6 approved fixes | 5 | Pakistan days in 4 places (+ stored stats keys), Stiletto AA/tap/focus with before/after screenshots, farooq 404 |
| B7 docs | 2 | architecture, SETUP by deploy steps, route and capability maps |
| B8 final check | 1 (+ gates) | repeat Part E, browser gates |
| **Total** | **27** | the tracker's 20 assumed no pin tests for readers and money; Phase 12's ~6 is already outside this |

**Risks, most dangerous first**
1. lucide-react / tailwind-merge upgrades change what users see (icons, class merging) without any test failing. Mitigation: leave them, or compare screenshots.
2. Money and body-reader merges silently change a message, code or rounding on routes with no pin test. Mitigation: pin tests first; options per copy.
3. React 19.0.1 → 19.2.x on the seller portal and storefront: hydration or behaviour differences, found only in the browser (V-02).
4. Pakistan-day switch (B6): the storefront stats day keys are stored in the DB as UTC labels; mixing old and new keys can double or drop a day at the change.
5. The test run time on this PC (about 11 min of tests + 4 min of type-check + 6 min of builds per full check) and 8 GB RAM: builds and tests must stay sequential; a cut-off batch leaves half-moved files.
6. Text-reading tests (`tax-view`, `layer-pages`) fail after a move unless updated in the same commit: they read file contents, not behaviour.
7. Known flaky tests (CO-214) can hide or fake a regression; re-run once and report.

---

## Decisions for the owner

(No earlier Sprint 13 batch, so nothing is carried forward.)

1. **Void TODOs (D9):** A (delete the stale comments, no behaviour change), B (finance may void open payments) or C (seller backend also checks the level)? The default until you answer: nothing changes.
2. **Declaring `server-only`, `playwright`, `@axe-core/playwright` (C7 step 2):** allowed in B4 as "aligning", or counted as adding a dependency?
3. **lucide-react and tailwind-merge:** leave on their own lines (recommended), or align with a screenshot check?
4. **React target for the web apps:** 19.2.8 (the admin's version, recommended) or another 19.x patch after checking advisories?
5. **CSV guard of the commission report:** may it use the shared guard (a cell that is a bare `+92...` number would no longer get an apostrophe), or keep its own?
6. **ProductForm slug preview** differs from the server slug for accented names: fix it in B6 (visible), or leave it?
7. **Pakistan days in storefront stats (CO-165/185):** when B6 switches the day key, are the old UTC day rows kept as they are (one boundary day is slightly off) or rewritten?
8. **CO-196** looks stale (POS shipped), **CO-226** is done, and **CO-171** already answers 404 in a production build: for the tracker owner. B6 will only add the proof and a pin test for CO-171.

## Not done, reason

- Per-page **first-load JS of the storefront store pages** is reported as one number (`/tenant/[tenantKey]/*` 448 kB): Next prints the same figure for every tenant route, because the theme bundle is shared. A per-theme figure would need a browser measurement (the S12 method); B8 can repeat this line as it is.
- Strict-flag counts were taken for 11 of the 27 workspaces (5 apps, the 5 most-used packages, stiletto). The other themes, theme-lab and small packages were not measured; mobile is V2.
- CO-171 was not checked in `next dev`.
- Nothing else was skipped. No source change was made, so there is nothing to revert.

## Found but not touched

- Admin backend imports contracts and auth types through `../../../../../packages/...` relative paths (10 source files): a boundary item for B5.
- `json().catch(() => null)` in admin `products/[action]`, `reviews/[action]` and seller `workspace/stores` treats invalid JSON as an empty body (then 422). A different answer from the rest, kept as it is.
- Seller `handleRouteError` sends no `Cache-Control: no-store` on HttpError answers, while admin and storefront always do. Not changed (that would be a header change).
- `lib/dashboard-numbers.ts:38` "orders today" depends on the server's own time zone (`new Date(y, m, d)`). Part of CO-185 in B6.
- `apps/storefront/test-nothing.tmp` and `pnpm-lock.yaml.bak` lie in the app folder (git-ignored, untracked).

## Files and commits

- New: `sprint-13-prompts/reports/S13-B1_REPORT.md` (this file), `sprint-13-prompts/PROGRESS.txt`.
- The commit holds only these two files. The rest of `sprint-13-prompts/` (prompts, runner, live runner logs) stays untracked, as the runner left it. No application file, package.json or lockfile changed (`git status` after all runs showed only the owner's files and this folder).
- One local commit: "S13-B1: audit and baseline report, progress line" (hash in PROGRESS.txt). Not pushed.
- Test count before and after: 5,259 → 5,259 (no test added or changed).
