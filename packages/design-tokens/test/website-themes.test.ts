import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
// @ts-expect-error plain .mjs files without types
import { ROOTS as MOTION_ROOTS, offences } from '../../../scripts/check-motion.mjs';
// @ts-expect-error plain .mjs files without types
import { runWebsiteChecks } from '../scripts/checks.mjs';
// @ts-expect-error plain .mjs files without types
import { resolveColor, contrast } from '../scripts/color.mjs';
// @ts-expect-error plain .mjs files without types
import { WEBSITE_FILM_STYLESHEET, WEBSITE_PAGES_STYLESHEET, WEBSITE_STYLESHEETS, WEBSITE_SURFACES } from '../scripts/website-surfaces.mjs';
import {
  DEFAULT_WEBSITE_THEME_ID, PLATFORM_APPEARANCE_TAG, THEME_IDS, WEBSITE_THEMES, WEBSITE_THEME_IDS, isWebsiteThemeId, normalizeWebsiteThemeId, websiteThemePreview,
} from '../src/index';

// Sprint 15 phase 7: the three website themes of the marketing site.

test('three website themes, dusk first and the default; they never collide with accents or storefront theme slugs', () => {
  assert.deepEqual([...WEBSITE_THEME_IDS], ['dusk', 'editorial', 'playful']);
  assert.equal(DEFAULT_WEBSITE_THEME_ID, 'dusk');
  assert.deepEqual(WEBSITE_THEMES.map((t) => t.id), [...WEBSITE_THEME_IDS]);
  for (const id of WEBSITE_THEME_IDS) assert.ok(!(THEME_IDS as readonly string[]).includes(id), id + ' is also an accent');
  for (const slug of ['stiletto', 'milli', 'rang', 'noor']) assert.ok(!(WEBSITE_THEME_IDS as readonly string[]).includes(slug), slug);
});

test('every theme has a label, a one-sentence description and a light and a dark preview picture', () => {
  for (const theme of WEBSITE_THEMES) {
    assert.ok(theme.label.length > 0 && theme.label.length <= 20, theme.id);
    assert.match(theme.description, /^[A-Z].*\.$/, theme.id);
    assert.equal(theme.preview.light, `/website-themes/${theme.id}-claude-light.webp`);
    assert.equal(theme.preview.dark, `/website-themes/${theme.id}-claude-dark.webp`);
    for (const accent of THEME_IDS) for (const mode of ['light', 'dark'] as const) assert.equal(websiteThemePreview(theme.id, accent, mode), `/website-themes/${theme.id}-${accent}-${mode}.webp`);
  }
});

test('only the three ids pass; anything else (wrong case, an accent, object member names, objects) is not a theme and normalizes to null', () => {
  for (const id of WEBSITE_THEME_IDS) {
    assert.equal(isWebsiteThemeId(id), true);
    assert.equal(normalizeWebsiteThemeId(id), id);
  }
  for (const value of ['Dusk', 'DUSK', ' dusk', 'claude', 'concept-a', 'toString', 'constructor', '__proto__', 'hasOwnProperty', '', 0, 1, null, undefined, {}, [], ['dusk'], { toString: () => 'dusk' }, true]) {
    assert.equal(isWebsiteThemeId(value), false, String(value));
    assert.equal(normalizeWebsiteThemeId(value), null, String(value));
  }
});

test('the cache tag of the platform look is the one the storefront reads under', () => {
  assert.equal(PLATFORM_APPEARANCE_TAG, 'platform-theme');
});

// ------------------------------------------------------------------------------------------------------------------------------ the contrast guard of the website themes

const REPO = new URL('../../../', import.meta.url);
const norm = (text: string): string => text.replace(/\s+/g, ' ').trim();

test('check:contrast covers every website theme x accent x light/dark: 3 x 3 x 2 = 18 combinations, all passing', () => {
  const { failures, combinations, checked } = runWebsiteChecks();
  assert.deepEqual(failures, []);
  assert.equal(combinations, WEBSITE_THEME_IDS.length * THEME_IDS.length * 2);
  assert.equal(combinations, 18);
  assert.ok(checked >= 18 * 4, 'at least a few pairs in each combination: ' + checked);
  assert.deepEqual(Object.keys(WEBSITE_SURFACES), [...WEBSITE_THEME_IDS]);
});

test('the guard really fails: a surface whose text is unreadable is reported (never silently passed), and so is a token that does not exist', () => {
  const bad = runWebsiteChecks({ surfaces: { dusk: [{ name: 'broken', bg: 'var(--background)', text: ['background'] }] } });
  assert.ok(bad.failures.length >= 6 && bad.failures.every((f: string) => /broken/.test(f)), bad.failures.join('\n'));
  const missing = runWebsiteChecks({ surfaces: { dusk: [{ name: 'typo', bg: 'var(--no-such-token)', text: ['foreground'] }] } });
  assert.ok(missing.failures.some((f: string) => /missing token --no-such-token/.test(f)));
});

test('every surface of the table is really in the stylesheet of its theme, so the guard cannot drift from the CSS', () => {
  for (const id of WEBSITE_THEME_IDS) {
    const css = norm(fs.readFileSync(new URL('apps/storefront/' + WEBSITE_STYLESHEETS[id], REPO), 'utf8'));
    const pages = norm(fs.readFileSync(new URL('apps/storefront/' + WEBSITE_PAGES_STYLESHEET, REPO), 'utf8'));
    const film = norm(fs.readFileSync(new URL('apps/storefront/' + WEBSITE_FILM_STYLESHEET, REPO), 'utf8'));
    assert.ok(WEBSITE_SURFACES[id].length >= 4, id);
    for (const surface of WEBSITE_SURFACES[id]) {
      const where = surface.file === 'pages' ? pages : surface.file === 'film' ? film : css;
      const name = surface.file === 'pages' ? WEBSITE_PAGES_STYLESHEET : surface.file === 'film' ? WEBSITE_FILM_STYLESHEET : WEBSITE_STYLESHEETS[id];
      for (const line of [].concat(surface.source)) assert.ok(where.includes(norm(line)), `${id} / ${surface.name}: not found in ${name}: ${line}`);
    }
  }
});

test('color-mix in oklch is resolved the way a browser does: same colour stays, black and white meet in the middle, hue takes the short way round', () => {
  const none = () => undefined;
  const a = resolveColor('oklch(0.6 0.15 30)', none);
  const same = resolveColor('color-mix(in oklch, oklch(0.6 0.15 30) 40%, oklch(0.6 0.15 30))', none);
  assert.ok(Math.abs(contrast(a, same) - 1) < 0.001);
  const mid = resolveColor('color-mix(in oklch, oklch(0 0 0) 50%, oklch(1 0 0))', none);
  assert.ok(Math.abs(mid.lab[0] - 0.5) < 1e-9 && Math.abs(mid.lab[1]) < 1e-6);
  // 350 and 10 degrees meet at 0 (short arc), not at 180.
  const hue = resolveColor('color-mix(in oklch, oklch(0.7 0.1 350) 50%, oklch(0.7 0.1 10))', none);
  assert.ok(hue.lab[1] > 0.09 && Math.abs(hue.lab[2]) < 1e-6, JSON.stringify(hue.lab));
  // A colour without chroma takes the other's hue instead of dragging the result toward hue 0.
  const grey = resolveColor('color-mix(in oklch, oklch(0.5 0 0) 50%, oklch(0.7 0.1 200))', none);
  const target = resolveColor('oklch(0.6 0.05 200)', none);
  assert.ok(Math.hypot(grey.lab[1] - target.lab[1], grey.lab[2] - target.lab[2]) < 1e-6);
  assert.throws(() => resolveColor('color-mix(in srgb, red 50%, blue)', none));
});

test('every guard looks into the website theme folder: motion, claims, tokens, classes and flat', () => {
  assert.ok(MOTION_ROOTS.includes('apps/storefront/components/website'));
  // The motion guard fails on a layout property animated in a theme stylesheet.
  const bad = offences('.x { transition: width 1s; }', true);
  assert.ok(bad.length > 0, 'width is not allowed to animate');
  for (const script of ['check-tokens.mjs', 'check-classes.mjs', 'check-flat.mjs']) {
    assert.match(fs.readFileSync(new URL('apps/storefront/scripts/' + script, REPO), 'utf8'), /components\/website/, script);
  }
  assert.match(fs.readFileSync(new URL('packages/contracts/src/claim-rules.ts', REPO), 'utf8'), /components\\\/website/);
});
