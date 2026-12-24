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
| BUG-S16-022 | T5 | 4.54 | counter sale API | a retry of the sale that took the last unit was answered "out of stock", though the sale was saved | P2 | FIXED | e98e76b | seller-backend test/pos-sales.test.ts |
| BUG-S16-023 | T5 | 4.51 | counter, Recent sales | Void was offered on a sale that was already refunded | P2 | FIXED | 3c0f2cf | seller-backend test/pos-sales.test.ts |
| BUG-S16-024 | T5 | 4.47 | counter search | a scan while text was in the box was looked up together with that text, so nothing was found | P2 | FIXED | 68c1fd9 | seller-portal test/portal-t5.test.ts |
| BUG-S16-025 | T5 | 4.48 4.55 | counter cart | on a low laptop screen the cart items had only 24 px | P2 | FIXED | de2ef52 | seller-portal test/portal-t5.test.ts |
| BUG-S16-026 | T5 | 4.48 | counter discount | a discount that cannot be read (150 %) kept its last valid part (15 %) and Finish stayed on | P2 | FIXED | db33c4e | seller-portal test/portal-t5.test.ts |
| BUG-S16-027 | T5 | 4.49 | counter payment | an amount that is not whole rupees was taken as exact cash without a word | P2 | FIXED | d66f5fe | seller-portal test/portal-t5.test.ts |
| BUG-S16-028 | T5 | 4.49 | counter payment | after a reload the payment boxes were empty but the kept amounts still counted | P2 | FIXED | b8be63f | seller-portal test/portal-t5.test.ts |
| BUG-S16-029 | T5 | 4.51 | counter void | a void whose answer was lost said "Press Finish again" | P3 | FIXED | 68b97e7 | seller-portal test/portal-t5.test.ts |
| BUG-S16-030 | T5 | 4.51 | counter void | the browser filled a saved login into the reason and PIN | P3 | FIXED | 4968c68 | seller-portal test/portal-t5.test.ts |
| BUG-S16-031 | T5 | 4.29 | discount form | a refused code said only "Invalid request" | P2 | FIXED | d4332e1 | seller-portal test/portal-t5.test.ts |
| BUG-S16-032 | T5 | 4.29 | discount form | the first and last day followed the computer's time zone, not Pakistan | P3 | FIXED | 64b807f | seller-portal test/portal-t5.test.ts |
| BUG-S16-033 | T5 | 4.31 4.35 | broadcast and blog lists | dates followed the computer's time zone, not Pakistan | P3 | FIXED | 5f7ecaf | seller-portal test/portal-t5.test.ts |
| BUG-S16-034 | T5 | 4.31 | broadcast page | it said there was nothing while the lists were still loading | P3 | FIXED | d5301dc | seller-portal test/portal-t5.test.ts |
| BUG-S16-035 | T5 | 4.40 | billing page | it offered card payments and switching off cash, though the platform has cards off | P2 | FIXED | 1601f97 | seller-portal test/portal-t5.test.ts |
| BUG-S16-036 | T5 | 4.40 | billing page | after an upgrade request the message pointed below, the details are above | P3 | FIXED | 1077d65 | seller-portal test/portal-t5.test.ts |
| BUG-S16-037 | T5 | 4.29 | discounts list | an ended or used up code was shown as Active | P3 | FIXED | def2c26 | seller-portal test/portal-t5.test.ts |
| BUG-S16-038 | T6 | 5.2 5.3 | all themes, products and search | only the newest 24 products were listed and searched; older ones could not be found | P1 | FIXED | f274013, 76bc9bc | storefront-data test/catalog-whole-store.check.ts |
| BUG-S16-039 | T6 | 5.9 | Milli, Rang, Noor checkout | a code refused at Place order was said only inside the closed summary, so the button seemed dead on a phone | P2 | FIXED | 0af1a90 | storefront-data test/checkout-code-refusal.check.ts |
| BUG-S16-040 | T6 | 5.27 | Stiletto forms (CO-237) | the edges of form boxes were about 1.4:1 | P3 | FIXED | 2b7188b 441728f | theme-stiletto test/field-borders.check.ts, dark-mode.check.ts |
| BUG-S16-041 | T6 | 5.27 | platform banner (CO-237) | the Shop now button was 17 px high on a phone | P3 | FIXED | b9c4196 | storefront-data test/platform-banner.check.ts |
| BUG-S16-042 | T6 | 5.3 | Stiletto search | a search without result said that a collection is empty | P3 | FIXED | a91b999 | theme-stiletto test/search-and-list.check.ts |
| BUG-S16-043 | T6 | 5.3 | Stiletto product cards | prices had no comma (Rs. 11999) | P3 | FIXED | 665e473 | theme-stiletto test/search-and-list.check.ts |
| BUG-S16-044 | T6 | 5.3 | Stiletto header | the search box did nothing on Enter; the search picture in the menu was not a button | P1 | FIXED | cc19e2a | theme-stiletto test/search-and-list.check.ts |
| BUG-S16-045 | T6 | 5.27 | Stiletto home | hero words could not be read over a light part of the picture | P2 | FIXED | 7896d1b | theme-stiletto test/header-and-words.check.ts |
| BUG-S16-046 | T6 | 5.17 | Stiletto checkout | a refused order was not announced to a screen reader | P3 | FIXED | dad65e2 | theme-stiletto test/header-and-words.check.ts |
| BUG-S16-047 | T6 | 5.27 | Stiletto header and cart | icon buttons had no name; a person button did nothing | P2 | FIXED | 7769bd2 | theme-stiletto test/header-and-words.check.ts |
| BUG-S16-048 | T6 | 5.20 | order, review and article dates | UTC or device days, so 00:00 to 05:00 in Pakistan showed the day before | P3 | FIXED | a8903d1 | storefront-data test/pakistan-dates.check.ts |
| BUG-S16-049 | T6 | 5.4 | Stiletto product page | the colour wish a shopper typed was lost | P2 | FIXED | 6f67189, 97c138b | theme-stiletto test/header-and-words.check.ts |
| BUG-S16-050 | T6 | 5.2 | Stiletto All Products | a product in no collection (old data) was counted but not shown | P3 | FIXED | 8dd8282 | theme-stiletto test/search-and-list.check.ts |
| BUG-S16-051 | T6 | 5.5 | Stiletto review page | the stars were 20 px wide | P3 | FIXED | 3e1cf2a | theme-stiletto test/header-and-words.check.ts |
| BUG-S16-052 | T6 | 5.8 | Stiletto cart | Size: N/A, Color: N/A for a product without options | P3 | FIXED | d2de9a5 | theme-stiletto test/header-and-words.check.ts |
| BUG-S16-053 | T7 | 8.13 | seller sign in | an admin account could sign in on the seller side and got an empty store | P0 | FIXED | 85d5c0d | seller-backend test/auth-success.test.ts |
| BUG-S16-054 | T7 | 6.3 | console overview, visits | the note said UTC days, the numbers are Pakistan days | P3 | FIXED | 163bd02 | admin-frontend test/traffic-lib.test.ts |
| BUG-S16-055 | T7 | 6.15 | console support | a closed ticket read "waiting for a reply" | P3 | FIXED | d5da219 | admin-frontend test/support-lib.test.ts |
| BUG-S16-056 | T7 | 6.5 | console stores | commission read "0% inherit" while the platform percent applies | P3 | FIXED | a5ab5b9, a5f19d5 | admin-frontend test/stores-lib.test.ts |
| BUG-S16-057 | T7 | 6.5 | console store detail | the governance history filled up with what the seller did | P3 | FIXED | a5f19d5 | admin-backend test/admin-stores.test.ts |
| BUG-S16-058 | T7 | 8.4 8.5 8.6 | portal orders, products, stock | support and cashier saw write buttons that the server refuses | P2 | FIXED | 0aa35a0, 59792ab | seller-portal test/role-buttons.test.ts |
| BUG-S16-059 | T7 | 8.2 8.4 8.6 | portal customers, blocklist, online store | a customer export (support) and links to owner-only settings (manager) that the server refuses | P3 | FIXED | c3748a3 | seller-portal test/role-buttons.test.ts |
| BUG-S16-060 | T7 | 8.7 to 8.10 | console sellers, plans, payments, settings | buttons and links that the server refuses for the level | P2 | FIXED | 26b529a | admin-frontend test/level-buttons.test.ts |
| BUG-S16-061 | T7 | 6.15 | console support | after another admin answered first, the ticket was not loaded again and every new try failed | P2 | FIXED | c1e5217 | admin-frontend test/support-lib.test.ts |
| BUG-S16-062 | T7 | 6.5 | sync receiver | with one shared database (production) an admin status change did not refresh the storefront: a suspended store stayed open up to 60 s, and the "store is live" email was not sent | P2 | FIXED | cf0f931 | seller-backend test/revalidate-purge.test.ts |
| BUG-S16-063 | T7 | 6.15 | console support | the seller name became "Seller" after a reply | P3 | FIXED | 9c975c0 | admin-frontend test/support-lib.test.ts |
| BUG-S16-064 | T7 | 6.1 8.9 | console start page | a support admin saw "You cannot open this page" right after signing in, and its button led back to it | P2 | FIXED | 0af9937 | admin-frontend test/levels-lib.test.ts |
| BUG-S16-065 | T8 | 7.1 | portal, Online store page | after Go live the page still said "Not live yet" until a reload | P3 | FIXED | 32859a3 | seller-portal test/portal-t8.test.ts |
| BUG-S16-066 | T8 | 7.16 | order emails to the shopper and the seller | discount and delivery were not listed, so the lines did not add up to the total | P2 | FIXED | 2e88e06 | seller-backend test/order-notifications.test.ts |
| BUG-S16-067 | T8 | 7.10 | counter | after a sale, a refusal or a void the product cards kept the old stock number | P2 | FIXED | 228eea8 | seller-portal test/portal-t8.test.ts |
| BUG-S16-068 | T8 | 7.13, 7.19 | emails "support answered" and "your access was removed" | the Urdu half gave the old product name, written in Urdu letters, which the brand guard cannot see | P2 | FIXED | 320f29d | notifications test/urdu-platform-name.test.ts |
| BUG-S16-069 | T9 | 11.7 | portal, every write route | a page on another site, or on any store address, could act for a signed-in seller (sign out, end sessions, change the plan) | P0 | FIXED | dbd61f0 | seller-portal test/csrf.test.ts, platform-kit src/same-origin.test.ts |
| BUG-S16-070 | T9 | 11.7 | seller backend | it took the session cookie on writes from another origin too, so the portal's check could be passed by | P0 | FIXED | dbd61f0 | seller-backend test/security-t9.test.ts |
| BUG-S16-071 | T9 | 11.9, 11.13 | portal, seller backend, storefront | no security headers, so another site could show them in a hidden frame; the portal could be listed by search engines | P1 | FIXED | e146ca9 | seller-portal test/csrf.test.ts, seller-backend test/security-t9.test.ts |
| BUG-S16-072 | T9 | 11.10 | picture upload, portal and console | an SVG (can carry a script) or a PDF with a picture label was passed on to the image store | P1 | FIXED | 8219768 | seller-backend test/security-t9.test.ts, admin-backend test/admin-site-content.test.ts |
| BUG-S16-073 | T9 | 11.8 | search boxes of portal and console, review form, console login | a null byte or half an emoji answered 500 or 502; a too long console login answered 502 | P2 | FIXED | 21bc290 | seller-backend test/security-t9.test.ts, admin-backend test/admin-stores.test.ts, storefront-data test/odd-characters.check.ts (no test for the too long login; the payload script covers it) |
| BUG-S16-074 | T9 | 11.2 | sign-in and sign-up, both backends | one request without an account, with half an emoji in the password, kept the server busy until its memory was full and it could stop for everybody | P0 | FIXED | dd02550 | auth test/password-odd-characters.test.ts |
| BUG-S16-075 | T9 | 11.9 | admin backend | no content policy and no noindex header, unlike the other apps | P3 | FIXED | f3c83b2 | admin-backend test/security-headers.test.ts |
| BUG-S16-076 | T10 | 9.19 | checkout, SKU, domain, console lists, trash clean-up | the database read every record (up to 5,366) because an index was missing or could not be used | P2 | FIXED | 2c164d6 | seller-backend test/performance-t10.test.ts, db-schemas test/product.test.ts |
| BUG-S16-077 | T10 | 9.10 | portal lists of products and earnings, console KPI and status lists | a list of 20 read up to 4,400 records and sorted them in memory | P2 | FIXED | 2c164d6 | seller-backend test/performance-t10.test.ts |
| BUG-S16-078 | T10 | 9.17 | checkout | a request sent twice that took the last pieces answered "out of stock" although its order was saved | P2 | FIXED | ac84234 | seller-backend test/storefront-orders-create.test.ts |
| BUG-S16-079 | T10 | 9.2, 9.12 | Milli, Rang and Noor, four places in Stiletto | 33 places loaded the seller's full upload (up to 380 KB a picture) | P1 | FIXED | 3dda24d | storefront-data test/pictures.check.ts |
| BUG-S16-080 | T10 | 9.2, 9.15 | every shop page | the shopper loaded the scripts of all four themes, about 200 KB for nothing | P1 | FIXED | dddd432 | storefront-data test/theme-registration.check.ts |
| BUG-S16-081 | T10 | 9.2 | product pages | title, description and canonical link were often sent in the body, also to Googlebot (16 of 20 answers), where search engines may ignore them | P2 | FIXED | dad0aa0 | storefront-data test/theme-registration.check.ts |
| BUG-S16-082 | T10 | 9.2 | Stiletto home | the big hero picture was not loaded first, unlike in the other themes | P3 | FIXED | 6b53688 | storefront-data test/pictures.check.ts |
