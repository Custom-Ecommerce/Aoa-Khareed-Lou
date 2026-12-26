# Sprint 17, batch B4: payment proof as a picture for the plan upgrade (decision 15)

Date: 2026-12-26. Branch: `sprint-17-decisions`. Result: decision 15 is built, tested and re-tested in Chrome. The image store (Cloudinary) was a local stand-in; the real one must be tried once (see the end).

## What was built
**Seller, Billing page**

| Piece | What |
|---|---|
| Upload a screenshot | JPG, PNG or WebP, at most 5 MB, one file. Preview, "Choose another", "Remove" |
| The link | Stays: "Or paste a link to the receipt". A picture, a link or both; with none the form says so |
| Errors | Wrong type, too big, empty, not readable as a picture, upload failed. All are shown at the picture, and the form keeps what was typed |
| After sending | "See your screenshot" under "We are checking your payment" |

**Server**

| Piece | What |
|---|---|
| Real file type | Read from the first bytes, not from the name. The image store checks it again |
| Size | More than 5 MB is refused; a request that says it is far too large is refused before it is read |
| Private file | Stored in the same image store as product pictures, but as a private file: its address opens nothing. Only the backend can read it, with a signed address that lives one minute and never reaches the browser |
| Who can read it | The seller who sent it. Another seller gets the same "not found" as for an unknown payment |
| Upload limit | There was no upload limit for sellers. The limit of the "I have paid" button counts every upload: 10 an hour per seller |
| Saved once | The picture is stored only for an open request of this seller. If the request changed in the meantime, the picture is removed again |

**Admin console, Subscription payments**

| Piece | What |
|---|---|
| Screenshot | A small picture above the link; a click opens it large. It loads when it comes into view |
| Levels | Owner and finance, the levels that may decide payments. Operations and customer support are refused |
| After the decision | Approve and reject did not change. The picture stays with the payment, which the retention rules never delete |

Old requests with only a link, or with no proof, still show and can still be decided.

## Choices to know about
- **PDF is not accepted.** The picture upload does not take PDF today, so I followed the batch rule.
- **Data inside the picture** (for example the place a photo was taken) is not removed. The picture upload does not do that today either. See question 1.
- **Deploy** the seller backend first, then the admin backend, then the console and the portal. An older portal page that sends no proof is now refused. No database step is needed.

## Tests
Before: 5,601. After: **5,626**, all passing (25 new: seller backend 15, portal 6, console 2, admin backend 1, database models 1).

The full run had two failures, both fixed: my new route was missing in the admin route table, and an older refund test failed by chance (BUG-S17-003). After that I ran those two workspaces in full again; the others had no change.

- **Seen to fail first:** 23 of the 25. One portal test (a form is passed on as a form) passed from the start, and the database model test was written after its code.
- They cover every test the batch asked for: upload accepted, text named `.png` refused, too big refused, link only, no proof, another seller, an admin level without the right.

### Old tests changed to the new rule
| Test | Before | After |
|---|---|---|
| `subscription-payments-claim-downgrade-cancel`: "I paid without a proof link" | accepted, stores nothing as proof | refused (400), the request stays open |
| the same file, its helper | sends no proof | sends a link |
| `subscription-payments` (contracts): "I paid" | the link is optional | without a picture the link is required |
| `subscription-view` (portal): form with no link | no problem found | asks for a screenshot or a link |

Only extended, no expected value changed: `can` (auth), `admin-levels`, `role-matrix`, `subscription-payments-lib` and `-proxy` (console). `pos-refund` (portal): see BUG-S17-003.

## Chrome retest (Browser 1, Laptop-A, production builds)
| Step | Result |
|---|---|
| Seller B: "I have paid" with no proof | pass: asks for a screenshot or a link |
| A file over 5 MB | pass: "A picture can be at most 5 MB." |
| A text file named `.png` | pass: "could not be read as a picture" |
| The same bad files sent past the form | pass: refused by the server (415, 413, 400) |
| Small PNG: preview, remove, choose again, send | pass |
| Seller B opens the own picture | pass |
| Seller A opens the same address | pass: "Payment not found" |
| Finance admin: small picture, then large | pass |
| Reject; the picture under "Rejected" | pass: still there |
| Operations and customer support open the address | pass: refused (support 403; operations shows the same refusal) |
| New request with a link only; owner admin sees the link | pass |
| 375 px, dark and light | pass: no sideways scroll |
| Browser console errors | none seen on the Billing and the payments page |

- **By script in the page:** the bad files sent past the form, the form fields of the link-only request, and the picture at 375 px. The rest was by hand.
- **Phone width** was an iframe, as in earlier batches. The console was seen in dark only.
- **Pictures:** `reports/proof/B4/` (4).
- **Left in the throwaway database:** two payment requests of seller B, one rejected and one waiting.

## Commits and files
- f6bca529 server, contracts, model, policy
- 1e8fa468 admin backend and console
- 07575b79 portal, `docs/setup/SETUP.md`, route and capability maps
- 49e5df18 the two test fixes
- and the commit with this report

New source files: `lib/payment-proof.ts` and two proof routes (seller backend), one proof route each in the admin backend, the console and the portal, `proof-picture.tsx` (console), `PaymentProofField.tsx` (portal). No new setting.

## Final checks
Type-check: 27 of 27. Tests: every workspace. Guards: all 10 pass. Lint: seller backend and portal clean (the admin apps have no lint script). Production builds: seller backend, admin backend, console and portal pass; only two test files changed after them. The storefront was not changed and not built.

## Bugs
One found, one fixed: BUG-S17-003 (P3), a test that could fail by chance. The app was right.

## Found, not touched
- In the test database the feature list of the Free plan still names the old brand. It is plan data, not code. Check the plan texts on the live database (console, Subscriptions, Plans).

## Not done, reason
- Nothing from the batch. The code graph was not updated, as in B3.

## Questions for the owner
1. Should the platform remove hidden data (place, phone model) from payment screenshots? Recommendation: yes, soon after launch, together with product pictures. Bank app screenshots normally hold no place; photos of a paper slip can.
2. Should PDF receipts be accepted too? Recommendation: not now. Sellers can take a screenshot or paste a link.

## For the owner to check in Sprint 18
- With the real Cloudinary account: send one screenshot from a real phone, see it in the console, and check that the file in the folder `payment-proofs` is marked "authenticated" and that its plain address does not open.
- Do not delete that folder, and include it in the Cloudinary backup.
- On an iPhone: choose a photo from the gallery. It should arrive as JPG.
