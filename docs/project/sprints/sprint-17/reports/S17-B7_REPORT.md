# Sprint 17, batch B7: common passwords (decision 6) and the old brand in domain records (decision 33)

Date: 2026-12-26. Branch: `sprint-17-decisions`. Result: both decisions are built, tested and re-tested in Chrome.

## Decision 6: common passwords
| Piece | What |
|---|---|
| List | 225 passwords of 8 characters or more, in one file: `packages/contracts/src/common-passwords.ts`. It includes the Pakistani favourites (pakistan123, karachi123, allah786, bismillah ...). To refuse one more, add it there |
| Check | One check for everything. Capitals and spaces around the password do not matter. The account's own email address, and the part before the @, are refused too |
| Where | Sign-up, password change, password reset, the console's reset, the console's invitation, and the `create-admin` script |
| Team invitation | It sets no password of its own. An invited person signs up on the normal page, so the rule applies there |
| Message | "This password is too common. Choose one that is harder to guess." or "Do not use your email address as the password. Choose another one." The 8-character text is unchanged |
| Links | A refused password does not use up the reset or invitation link |
| Existing accounts | Not touched. Someone with an old weak password can still sign in, and can change it |

- The strength bar on sign-up called "password" fair. It now says weak for every password on the list.
- On the reset and invitation pages only the server knows the email address, so that message comes after pressing the button.

## Decision 33: the old brand in domain records and the fallback address
| Piece | What |
|---|---|
| Record name | `_akl-verify.<domain>`. Sellers see only this name |
| Old records | "Check now" accepts the code under the new **or** the old name. Pending domains can still be verified, verified ones stay verified, nobody has to change their DNS |
| Fallback address | Removed. The website's address is `ROOT_DOMAIN`; on a developer's computer it is `http://localhost:3000` |
| Missing `ROOT_DOMAIN` in production | The storefront and the seller backend write "ROOT_DOMAIN is required ..." to their log at start-up. `pnpm check:env --production` fails with the same words; the normal `check:env` names the setting |
| SETUP.md | `ROOT_DOMAIN` is marked as required for the launch, to be set **before the build**; the new record name; a note about old records |
| New test | Looks for the old brand in web addresses, email addresses and record names in apps, packages, themes and scripts. The only source line left is the old record name that must still be accepted |

- **The servers warn but still start.** Stopping them would show visitors an error with no explanation.
- **Kept, as you chose (D-141):** package, repo and cookie names, the phone app ids (also in their Play Store address), the reserved store name.
- **A verified seller also sees the new name** in the record list. Their old record keeps working.

## Tests
Before: 5,653. After: **5,684**, all passing (5,444 node tests, 162 mobile tests, 78 check files).

New, 31 tests: contracts 6, auth 1, platform-kit 2, seller backend 13, admin backend 2, portal 5, console 2.

- **Seen to fail first:** all of them. Some failed at loading, because the new file or component did not exist yet. One case passed from the start by design: an old account with a common password still signs in.
- **The form tests** draw the password fields and the alert with the message, and read the result. Pressing the button was tested in Chrome for the seller portal.

Old tests changed. No check was removed or made weaker:
| Test | Before | After |
|---|---|---|
| 48 test files with made-up addresses | addresses on the old brand's domain | the same names on `ourplatform.pk` or `ourplatform.test`; one social link now ends in the new name |
| Record name in 4 of them (domain ports, domain routes, domain view, domain contract) | old record name | `_akl-verify` |
| Stand-ins for the link and account tables in the tests of auth and both backends | could only use a link | can also read a link without using it |

The brand guard's allow-list lost three entries, because those test files no longer hold the old name.

## Chrome retest (Browser 1, Laptop-A, production builds)
| Step | Result |
|---|---|
| Domain page: a new domain shows `_akl-verify.<domain>` | pass |
| "Check now" without a record | pass: clear message, not connected |
| Code under the **old** name only | pass: Connected, and still Connected on a second check |
| A second domain with the code under the **new** name | pass: Connected |
| Sign up with "password" | pass: refused with the message, strength bar says weak |
| Sign up with the name part of the own email | pass: refused |
| The same sent straight to the server, past the form | pass: 422 |
| Sign up with a strong password | pass: account made |
| Reset link: common password, then own email, then a strong one, all with the same link | pass: two refusals, then changed |
| Account page: common password and own email | pass: both refused |
| Website: robots, canonical and share address | pass: `http://localhost:3000`, no old brand (by script) |
| Start in production without `ROOT_DOMAIN` | pass: both servers write the line (by script) |
| Browser console errors | none |

- **DNS answers came from a small local file,** loaded into the test server. No real DNS was asked.
- **Not clicked in Chrome:** the console's reset and invitation pages. Their rule, message and routes are covered by tests.
- **Seen in dark, at 1280 px only.** The layout did not change; only a message is new.
- **Email:** simulated only (three in the outbox). None was sent.
- **Pictures:** `reports/proof/B7/` (4).
- **Left in the throwaway database:** the account "B7 Tester". The test domains were disconnected again.

## One slip to know about
A command that listed the test accounts printed the three shared test passwords of `ACCOUNTS.json` into the session output, the same slip as in B6. They only open the throwaway database on this laptop. Do not use them anywhere else.

## Commits and files
- 56b74021 common passwords (decision 6)
- 2c982f78 record name, fallback address, start-up message, check:env, new search test, SETUP.md (decision 33)

New source files: `common-passwords.ts` and `password-rules.ts` (contracts), `root-domain.ts` (platform-kit), `new-password.ts` and `PasswordFieldWithError.tsx` (portal). New test files: `password-rules`, `root-domain`, `old-brand-addresses`, and `new-password` in the portal and in the console.

## Final checks
Run after the last change of the source, on 2c982f78.
- **Type-check:** 27 of 27.
- **Tests:** every workspace. In the full run one test failed: "creating orders is rate limited per client" (seller backend, not touched by this batch). It sends 21 orders and expects the last one to be stopped; the counter starts again at every full minute, so a run that crosses that moment can fail. That is the likely cause, not proven. The test is not on the list of known flaky tests, so it should be added next to CO-214. The file alone (13 of 13) and the whole workspace were run again: 2,573 of 2,573.
- **Guards:** all 10 pass. **Lint:** seller backend, portal and storefront clean (the admin apps have no lint script).
- **Production builds,** one at a time: all five apps pass.

## Bugs
None found in the existing code beyond the two decisions.

## Not done, reason
- **The `.env.example` files were not edited**, because the project never edits them. Four of them still name the old brand in comments. One is now wrong: `apps/storefront/.env.example` says the default of `ROOT_DOMAIN` is the old brand's address. There is no default any more.
- The code graph was not updated, as in B3 to B6.

## Questions for the owner
1. May the comments in the four `.env.example` files be corrected? Recommendation: yes. They hold no secrets.

## For the owner to check in Sprint 18 and 19
- Buy the domain, then set `ROOT_DOMAIN` on the storefront and the seller backend **before the build**. Run `pnpm check:env --production` there and look for "ROOT_DOMAIN is required" in the start-up log.
- Connect one real domain with the `_akl-verify` record at a real domain company, and open the store on it.
- Look through the list of common passwords and add the ones you know people use.
- Open an invitation to the console and try "password" once.
