# scripts/test

Test helpers of Sprint 16. Everything here is for the **throwaway database only**. How each one works is in the comment at its top.

| File | What it does | Run |
| --- | --- | --- |
| `throwaway.mjs` | starts one app on the throwaway database, emails only written to a folder | `node scripts/test/throwaway.mjs <app> [dev\|build\|start]` |
| `seed-sprint16.mjs` | test sellers, stores, products and orders | see its comment |
| `seed-big-data.mjs` | 1,000 products and 5,000 orders for the speed tests | see its comment |
| `security-sweep.mjs` | headers, cookies, routes without a login, secrets in pages | `node scripts/test/security-sweep.mjs` |
| `security-payloads.mjs` | injection texts through every text field | `node scripts/test/security-payloads.mjs [portal] [shop] [admin] [search]` |
| `monkey.js` | seeded random clicking and typing in any app; reports errors, blank and stuck pages | in the browser, see below |

## The monkey

It presses buttons and links, picks options and types good and bad values at random. The same seed makes the same choices. It really saves and deletes, so use it on test data only.

1. Start the apps with `throwaway.mjs` (production build: `build`, then `start`).
2. Open the app in Chrome and log in where needed: a store (`http://<store>.localhost:3000`), the portal (`http://localhost:3002`), the console (`http://localhost:4020`).
3. Press F12, open **Console**, paste the whole file `monkey.js` and press Enter.
4. Run one of these:

```js
await monkey({ seed: 1, actions: 300 });                       // one run
await monkey.many([1, 2, 3], { start: '/products' });          // three runs, at three widths
await monkey({ seed: 7, inPage: true });                       // the admin console (it refuses to be shown in a frame)
```

A run of 300 actions takes about two minutes. The answer lists `findings`: uncaught errors, console errors, answers of 500 and more, blank pages, pages stuck for 10 seconds, and
broken words such as `NaN` or `undefined`. An empty list is a pass. To see a finding again, use the same seed and the same start page. `monkey.stop()` ends a run.
