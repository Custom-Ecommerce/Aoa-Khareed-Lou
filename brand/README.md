# AoaKhareedLou brand folder

The logo is ONE mark: the letter A built as a shop doorway (an arched opening under a pointed roof) with a small hang-tag hole near the top. One path, no text inside it. Design rules: simple geometric shapes, readable at 16 px and at 512 px, works in one colour, no resemblance to a known mark.

| File | What it is |
|---|---|
| `build-brand.mjs` | The generator and the ONE place that holds the path. `node brand/build-brand.mjs` rewrites every SVG below. |
| `logo-mark.svg` | The mark on its rounded tile, in the claude accent's colours (stand-alone use). |
| `logo-mark-mono.svg` | The mark alone, one colour (`currentColor`). For print, stamps, one-colour uses. |
| `favicon.svg` | Same as the tile; served at `/brand/favicon.svg`. |
| `apple-icon.svg` | Full-bleed square (iOS rounds the corners itself); becomes the 180 px apple-touch icon. |
| `og-source.svg` | The share card (1200 x 630): the mark, large, on paper. No words, no claims. |
| `colours.json` | The claude accent values used in the stand-alone files. |

Files the website serves (made from the SVGs by `sprint-15-prompts/tools/brand-raster.mjs`, headless Edge): `apps/storefront/public/brand/` has `favicon.svg`, `logo-mark.svg`, `logo-mark-mono.svg`, `icon-16/32/48/192/512.png`, `apple-touch-icon.png`, `og-image.png`; `apps/storefront/public/favicon.ico` has 16, 32 and 48 px.

## Inside the website

`apps/storefront/components/brand/logo-mark.tsx` draws the same path. It takes its colours from the design tokens (`primary` and `primary-foreground`), so the mark follows the active accent and light/dark. The stand-alone files cannot (a favicon has no stylesheet), so they use the default accent, claude.

The header shows ONLY the mark (its accessible name is "<platform name> home"); the footer shows the mark and the name as text (`components/shared/brand-mark.tsx`, `form="mark"` and `form="lockup"`).

## How to replace the logo (the owner will supply an SVG later)

1. **Quickest, no code:** in the admin console, Site content, Site settings, upload the logo. The header and the footer then draw that picture instead of the mark (this is the existing "Logo" field; give it alt text).
2. **Replace the built-in mark:** put the new artwork (a single path in a 64 x 64 box, fill-rule evenodd) into `MARK_PATH` in `brand/build-brand.mjs` and into `LOGO_MARK_PATH` in `apps/storefront/components/brand/logo-mark.tsx` (a test keeps the two equal), adjust `TILE_TRANSFORM` if it should sit differently on the tile, then run:
   ```
   node brand/build-brand.mjs
   copy brand\favicon.svg, logo-mark.svg, logo-mark-mono.svg to apps\storefront\public\brand\
   node sprint-15-prompts/tools/brand-raster.mjs      (needs headless Edge on port 9333)
   ```
3. A full-colour logo with its own colours does not need the tile: replace the `<LogoMark>` in `components/shared/brand-mark.tsx` with an `<Image>` of the file, or use option 1.
