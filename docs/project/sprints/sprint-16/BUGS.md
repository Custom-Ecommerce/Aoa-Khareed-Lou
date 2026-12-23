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
