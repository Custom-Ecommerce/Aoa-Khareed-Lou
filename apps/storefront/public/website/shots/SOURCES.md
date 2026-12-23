# Pictures used by the website's home pages (Dusk, Editorial, Playful 3D)

All of these are screenshots of AoaKhareedLou's own product, taken from the example stores of Sprint 15 phase 5D (seeded into a throwaway database, never a real seller). Nothing here is a stock photo, an AI image or another company's product. Every picture is shown on the page with the label "Example store".

**Portal pictures exist in six looks (phase 7B part C).** Each `portal-*` picture is one file per look: `portal-home-claude-light.webp`, `portal-home-claude-dark.webp`, `-caffeine-light`, `-caffeine-dark`, `-candyland-light`, `-candyland-dark`. They were re-taken on **2026-12-15** from the real seller portal (production build, throwaway database, the seeded example stores of phase 5D, default font pairing) with the portal's own accent and light/dark set by the same cookie a visitor's choice sets (`mz-theme=<accent>.<mode>`), so the sidebar shows the new AoaKhareedLou logo mark and name, and every colour is the real one of that look. The page shows only the picture of its own look (CSS in `components/website/kit.css`, `.cx-look`); the other five are never downloaded. The film, its poster and its step pictures exist in the same six looks (`public/website/film/`, see below). The store pictures (`store-*`) are seller storefronts in their own store themes and do not change with the look.

| File | What it shows | Source shot | Change |
|---|---|---|---|
| `portal-home-<look>.webp` | Seller portal home, Bilal Attar & Perfumes | real portal, 1920 x 1080, 2026-12-15 | scaled to 1600 x 900, WebP (canvas, quality 0.8) |
| `portal-orders-<look>.webp` | Orders list | same | same |
| `portal-order-detail-<look>.webp` | One dispatched order: progress, Cash on Delivery, the courier name the seller noted, tracking number, WhatsApp button | same | same |
| `portal-products-<look>.webp` | Products list | same | same |
| `portal-analytics-<look>.webp` | Analytics | same | same |
| `portal-pos-<look>.webp` | Point of sale (a shift opened through the portal first) | same | same |
| `portal-order-detail-phone-<look>.webp` | One order at phone width | real portal, 390 x 844 | WebP |
| `store-{basics,beauty,attar,time}-laptop.webp` | The four example storefronts (Milli, Rang, Noor, Stiletto) at 1280 x 800 | phase 5D storefront shots | top 45 px cropped: removes a test announcement banner of the throwaway platform that is not a real offer |
| `store-{basics,beauty,attar,time}-phone.webp` | The same stores at 390 x 844 | phase 5D storefront shots | top 46 px cropped, same reason |

`<look>` is one of the six looks above: 42 portal files, 20 to 70 KB each, about 1.9 MB in all; a visitor downloads only the ones of the page's own look.

The phase 5D originals are in `docs/project/sprints/sprint-15/assets/example-stores/shots` and the 2026-12-15 portal shots in `docs/project/sprints/sprint-15/shots/p7b/portal` (both local, not in git). The conversion ran in a local headless browser (`scripts/dev/to-webp.mjs`).

## The film (`public/website/film/`)

`film-<look>.webm`, `poster-<look>.webp`, `storyboard-<look>-1..9.webp` for the six looks, built on 2026-12-15 by `tools/film-all-looks.sh` (keyframes from the real portal in each look: `film-capture.mjs`, `film-capture-pos.mjs`; assembled and encoded by the browser: `film-build.mjs`, `film-page.html`). Per look: the film about 2.2 to 2.4 MB (limit 2.5 MB), the poster about 26 KB (limit 60 KB), each step picture 5 to 22 KB (limit 30 KB). The phone scene uses the four storefront shots, on a light or dark background for the light or dark looks. The captions file `film.en.vtt` is the same for all. Only the files of the page's own look are fetched.

## Admin console previews (`apps/admin/frontend/public/website-themes/`)

`<theme>-<accent>-<mode>.webp`: the first screen (1280 x 820, scaled to 720 x 461) of `/theme-preview/<theme>` on the production build, 3 website themes x 3 accents x light and dark = 18 files of 19 to 26 KB, taken 2026-12-15 with `tools/hero-previews.mjs` and `tools/make-theme-previews.mjs`. The card shows the one that matches the console's own accent and light/dark mode.

The courier name visible inside the order screenshot is a name the example seller typed on the order. AoaKhareedLou does not connect to or book with any courier.
