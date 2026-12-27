# Pull request text for Sprint 17

**Title:** Sprint 17: the ten owner decisions before launch

**Base branch:** this branch is built on `sprint-16-testing`. Merge Sprint 16 first, or choose `sprint-16-testing` as the base. Otherwise this pull request also shows all of Sprint 16.

---

## What changed
- **Days are Pakistan days:** billing dates, paid months, subscription emails, console filters, audit export, referral and phone message limits.
- **Commission:** the percent is stored on the order when it is placed. A later change does not touch it.
- **Counter:** a Refund button with a manager PIN. The same refund sent twice is recorded once.
- **Plan payment:** sellers can upload a screenshot. It is a private file; the seller, the owner admin and finance can see it.
- **Returns:** shoppers can ask for a return online in Milli, Rang and Noor too, with the same rules as Stiletto.
- **Contact inbox:** Open and Handled, with a note and an audit entry. Handled messages are removed after 90 days.
- **Passwords:** common passwords and the own email address are refused. Existing accounts are not touched.
- **Domains:** the DNS record is now `_akl-verify`. Records under the old name keep working. `ROOT_DOMAIN` has no built-in value any more.
- **Website:** a picture for every theme. Four legal texts as unpublished drafts, with an import script.

## How it was tested
- 5,696 tests, 0 failed (5,547 before). Type-check of 27 workspaces, lint, 10 guards and 5 production builds pass.
- Every decision was re-tested in Chrome in its batch, then once more all together on production builds. The return forms were filled in by script, and the image store and DNS were local stand-ins.
- Five bugs found and fixed, two of them wrong money in the counter refund call (no button used it before).
- Old tests that changed are listed with before and after in `S17-FINAL_REPORT.md`.
- Not tested: real phones, Safari, Firefox, real email, the real image store, a real domain.

## Risks, please look here first
1. **Counter refunds (money):** `apps/seller/backend/src/lib/pos-sales.ts`. Two new unique indexes protect against a refund that is sent twice at the same moment. Run `ensure-indexes` before sellers use the button.
2. **Commission (money):** `apps/seller/backend/src/lib/commission.ts`. Orders placed before the deploy have no stored percent and use the percent of the day they are collected. Do not change the percent until they are collected.
3. **Dates:** `packages/contracts/src/pakistan-day.ts`. Stored end dates do not move, but the shown date can be one day later than before. A paid month now follows the Pakistan calendar. On the night of the deploy the phone message limit can start again once.

## Deploy
1. Set `ROOT_DOMAIN` on the storefront and the seller backend before the build.
2. Run `ensure-indexes`: dry run first, then apply.
3. Seller backend, then admin backend, then console and portal together, then storefront. An older console cannot open an order that has the new field.
4. Do not publish the legal drafts before a lawyer has read them.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
