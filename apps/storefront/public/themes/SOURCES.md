# Theme pictures

`<theme>-home.webp` (1280 x 800, under 150 KB each) is what /themes and /themes/<theme> show until a picture is uploaded in the admin console (Site content, Themes showcase). An uploaded picture always wins.

Each is a screenshot of a real page: the home page of an example store (seeded into a throwaway database, never a real seller) on the production build of the storefront, light mode, the theme's default accent, taken on 2026-12-27 for Sprint 17, batch B8. The platform's test banner at the top was closed first, with its own button. No people are in the pictures. Nothing was drawn or added afterwards.

| File | Example store |
|---|---|
| `stiletto-home.webp` | watches |
| `milli-home.webp` | socks and basics |
| `rang-home.webp` | make-up |
| `noor-home.webp` | attar |

To replace one: take the same screenshot of an example store, keep the size and the name, and check the alt text in `content/marketing/themes.ts`. `apps/seller/backend/test/theme-pictures.test.ts` checks the size.

The `<theme>-desktop.webp` and `<theme>-mobile.webp` files are older Theme Lab screenshots. No page uses them.
