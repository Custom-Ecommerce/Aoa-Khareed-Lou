# Sprint 16 bugs (EP-41)

One row per defect, appended by each batch (never rewrite another batch's rows). Severity: P0 data loss, wrong money, security hole, cross-tenant leak, crash of a main flow; P1 a feature does not work; P2 wrong or unclear but workable; P3 cosmetic. Status: FIXED, OPEN (with reason), OWNER-DECISION.

| id | batch | test id | where | what happens | severity | status | commit | regression test |
|----|-------|---------|-------|--------------|----------|--------|--------|-----------------|
| BUG-S16-001 | T3 | 2.6 | storefront marketing footer | "Cash on Delivery" and "Orders & Delivery" link to /#features, which did not exist on the home page in the Editorial and Playful 3D website themes, so the click did nothing | P2 | FIXED | 96801ed | seller-backend test/marketing-redesign.test.ts |
| BUG-S16-002 | T3 | 3.1 | seller portal /signup | an empty or wrong field answered only "Invalid request" | P2 | FIXED | dd1ffc7 | seller-portal test/signup-form.test.ts |
| BUG-S16-003 | T3 | 3.9 | platform-kit reserved labels | the platform's own name was not reserved, so any seller could take aoakhareedlou as store address (impersonation) | P1 | FIXED | 069d5c8 | platform-kit src/reservation/reservation.test.ts |
| BUG-S16-004 | T3 | 3.10 | seller store-limit messages | "allows 1 stores", "1 of 1 stores", "all 1 store your plan allows" | P3 | FIXED | e21232b | seller-backend test/plan-limit-wording.test.ts |
| BUG-S16-005 | T3 | 3.6 | seller portal middleware, login, dashboard reads | after the session ended the login always opened the start page, never the page the seller was on | P2 | FIXED | e6f1e54 | seller-portal test/return-path.test.ts |
| BUG-S16-006 | T3 | 3.1 | seller portal /stores | the first screen after sign-up did not ask to verify the email address (only pages inside a store did) | P2 | FIXED | 0af8d4a | seller-portal test/stores-verify-prompt.test.ts |
| BUG-S16-007 | T3 | 3.11 | seller portal go-live card | "6 of 6 done. Finish the steps, then go live." | P3 | FIXED | d6f8c74 | seller-portal test/checklist-text.test.ts |
| BUG-S16-008 | T3 | 3.2, 3.5, 3.15 | emails with a link lifetime (verify, reset, invites) | the Urdu half gave the lifetime in English ("30 minutes", "24 hours", "7 days") | P3 | FIXED | 330df8c | notifications test/urdu-duration.test.ts |
| BUG-S16-009 | T3 | 3.3 | seller portal /login | a malformed email answered "Invalid request" | P2 | FIXED | 3b9281d | seller-portal test/login-form.test.ts |
| BUG-S16-010 | T3 | 3.14 | seller portal Team page | a plan with no seats said "All seats of your plan are in use" | P3 | FIXED | a891bbf | seller-portal test/team-no-seats.test.ts |
| BUG-S16-011 | T3 | 2.5, 3.13 | storefront store-unavailable and store-not-found pages | on a suspended or not yet live store, "Return to Platform" led back to the same page for ever | P2 | FIXED | 5fdab4e, 369f96e | seller-backend test/marketing-redesign.test.ts |
| BUG-S16-012 | T4 | 4.9 | product, page and article forms | the address made from "Café Crème" was shown as "caf-cr-me", and a dash could not be typed ("my-soft" became "mysoft") | P2 | FIXED | e26dac1 | seller-portal test/slug.test.ts |
| BUG-S16-013 | T4 | 4.25 | return refund, server message | the refund cap was written "Rs. 1500", without the separator used everywhere else (CO-240) | P3 | FIXED | ba66fb6 | seller-backend test/returns-seller.test.ts |
| BUG-S16-014 | T4 | 4.8 | picture upload, product form and media route | an empty or damaged picture answered only "Image upload was refused", a wrong type "unsupported image type" | P2 | FIXED | 77d51a8 | seller-backend test/categories-media.test.ts, seller-portal test/portal-t4.test.ts |
| BUG-S16-015 | T4 | 4.5, 4.18 | Products and Orders lists | a page number past the end said "No products yet" or "No order matches these filters" | P3 | FIXED | 0a22528 | seller-portal test/portal-t4.test.ts |
| BUG-S16-016 | T4 | 4.27 | customers CSV export | "Last order" was the UTC day, so an order between midnight and 5 am in Pakistan had the day before | P2 | FIXED | bb9e449 | seller-backend test/customers.test.ts |
| BUG-S16-017 | T4 | 4.16 | Inventory, history | a restocked return was shown as "return restock" | P3 | FIXED | 64f15fc | seller-portal test/pure-helpers.test.ts |
| BUG-S16-018 | T4 | 4.12, 4.13 | product import, result rows and failed rows file | a row over the plan limit began with the code "PLAN_LIMIT_REACHED:" | P3 | FIXED | 087684b | seller-portal test/portal-t4.test.ts |
| BUG-S16-019 | T4 | 4.12 | product import | a column with an unknown name was dropped without a word, so its values were lost unseen | P2 | FIXED | 390c7ca | seller-backend test/product-bulk-import.test.ts |
| BUG-S16-020 | T4 | 4.2 | seller portal menu on a phone | the menu stayed open over the page after a link was tapped | P2 | FIXED | 881ca16 | seller-portal test/portal-t4.test.ts |
| BUG-S16-021 | T4 | 4.2 | seller portal, "Can't reach the server" | "Try again" opened the store list, not the page that had failed | P3 | FIXED | fac45a5 | seller-portal test/portal-t4.test.ts |
