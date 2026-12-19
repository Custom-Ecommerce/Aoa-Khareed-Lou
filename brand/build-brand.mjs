// AoaKhareedLou brand sources. Run:  node brand/build-brand.mjs
// Writes the SVG files in this folder from the ONE path below. The colours of the stand-alone files are the claude accent's values (the default), computed
// from the token files; inside the website the mark takes its colours from the tokens (components/brand/logo-mark.tsx), so it follows the accent and the mode.
// Raster files (png, ico) are made from these SVGs by sprint-15-prompts/tools/brand-raster.mjs (headless Edge).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveColor, toHex } from '../packages/design-tokens/scripts/color.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** The mark: the letter A built as a shop doorway (an arched opening under a pointed roof) with a small hang-tag hole near the top. One path, fill-rule evenodd, 64 x 64. */
export const MARK_PATH =
  'M28 10H36Q38.5 10 39.4 12.3L57.6 52.6Q59 56 55 56H43V43A11 11 0 0 0 21 43V56H9Q5 56 6.4 52.6L24.6 12.3Q25.5 10 28 10ZM32 18a4 4 0 1 0 0 8a4 4 0 1 0 0-8Z';
/** Placing the mark inside the 64 x 64 tile: scaled to 75 % and centred. */
export const TILE_TRANSFORM = 'translate(8 7.25) scale(0.75)';

const claude = readFileSync(join(here, '../packages/design-tokens/themes/overrides/claude.css'), 'utf8');
const upstream = readFileSync(join(here, '../packages/design-tokens/themes/upstream/claude.css'), 'utf8');
const pick = (src, name) => new RegExp(`--${name}:\\s*(oklch\\([^)]*\\))`).exec(src)?.[1];
const primary = toHex(resolveColor(pick(claude, 'primary'), () => null));
const primaryInk = toHex(resolveColor(pick(claude, 'primary-ink'), () => null));
const onPrimary = toHex(resolveColor(pick(upstream, 'primary-foreground'), () => null));
const paper = toHex(resolveColor(pick(upstream, 'background'), () => null));

const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" width="${box}" height="${box}" role="img" aria-label="AoaKhareedLou">${body}</svg>\n`;

const tile = svg(64, `<rect width="64" height="64" rx="15" fill="${primary}"/><path transform="${TILE_TRANSFORM}" fill="${onPrimary}" fill-rule="evenodd" d="${MARK_PATH}"/>`);
const apple = svg(64, `<rect width="64" height="64" fill="${primary}"/><path transform="${TILE_TRANSFORM}" fill="${onPrimary}" fill-rule="evenodd" d="${MARK_PATH}"/>`);
const mono = svg(64, `<path fill="currentColor" fill-rule="evenodd" d="${MARK_PATH}"/>`);
const og = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"><rect width="1200" height="630" fill="${paper}"/><rect x="0" y="560" width="1200" height="70" fill="${primary}"/><g transform="translate(375 25)"><rect width="450" height="450" rx="105" fill="${primary}"/><path transform="translate(56.25 50.9) scale(5.2734)" fill="${onPrimary}" fill-rule="evenodd" d="${MARK_PATH}"/></g></svg>\n`;

writeFileSync(join(here, 'logo-mark.svg'), tile);
writeFileSync(join(here, 'favicon.svg'), tile);
writeFileSync(join(here, 'apple-icon.svg'), apple);
writeFileSync(join(here, 'logo-mark-mono.svg'), mono);
writeFileSync(join(here, 'og-source.svg'), og);
writeFileSync(join(here, 'colours.json'), JSON.stringify({ accent: 'claude', primary, primaryInk, onPrimary, paper }, null, 2) + '\n');
console.log('brand SVGs written', { primary, primaryInk, onPrimary, paper });
