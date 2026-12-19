import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { LOOKS, LOOK_ACCENTS, LOOK_MODES, currentLook, lookFile } from '../../../storefront/components/website/kit/looks';
import { websiteThemePreview, WEBSITE_THEME_IDS, THEME_IDS } from '@markaz/design-tokens';

// Sprint 15 phase 7B part C: every picture of the platform's own product (portal screens, the film, its poster and steps, the admin's website theme previews) exists in
// every look (three accents x light and dark) and CSS shows only the one that matches the page, so a screenshot never shows another accent than the page.

const STOREFRONT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'storefront');
const ADMIN = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'admin', 'frontend');
const read = (path: string) => readFile(join(STOREFRONT, path), 'utf8');

const PORTAL_SHOTS = ['portal-home', 'portal-orders', 'portal-order-detail', 'portal-order-detail-phone', 'portal-products', 'portal-analytics', 'portal-pos'];

test('there are six looks, accent first, and the file name of a look is the base, the look and the extension', () => {
  assert.deepEqual([...LOOK_ACCENTS], ['claude', 'caffeine', 'candyland']);
  assert.deepEqual([...LOOK_MODES], ['light', 'dark']);
  assert.equal(LOOKS.length, 6);
  assert.equal(lookFile('/website/shots/portal-home', 'candyland-dark', 'webp'), '/website/shots/portal-home-candyland-dark.webp');
  const root = { getAttribute: (name: string) => (name === 'data-theme' ? 'caffeine' : null), classList: { contains: (c: string) => c === 'dark' } } as unknown as HTMLElement;
  assert.equal(currentLook(root), 'caffeine-dark');
  const unknown = { getAttribute: () => 'amber-minimal', classList: { contains: () => false } } as unknown as HTMLElement;
  assert.equal(currentLook(unknown), 'claude-light', 'an unknown accent is claude, as in the stylesheet');
});

test('every portal picture exists in all six looks, as WebP, at its size budget, and the old single-look files are gone', async () => {
  const parts = await read('components/website/kit/parts.tsx');
  for (const base of PORTAL_SHOTS) {
    assert.ok(parts.includes(`"/website/shots/${base}"`), `${base} is listed without a look`);
    for (const look of LOOKS) {
      const file = join(STOREFRONT, 'public', lookFile(`/website/shots/${base}`, look, 'webp'));
      const size = (await stat(file)).size;
      assert.ok(size > 5_000 && size <= 90_000, `${base} ${look}: ${size} bytes`);
      assert.equal((await readFile(file)).subarray(8, 12).toString('ascii'), 'WEBP', `${base} ${look} is WebP`);
    }
    await assert.rejects(stat(join(STOREFRONT, 'public', 'website', 'shots', `${base.replace('portal-', 'portal-')}.webp`)), `${base}.webp (one look only) is gone`);
  }
});

test('the Shot component draws one lazy picture per look and CSS shows the matching one; nothing is preloaded that may not be shown', async () => {
  const parts = await read('components/website/kit/parts.tsx');
  assert.match(parts, /LOOKS\.map\(\(look\) => \(/);
  assert.match(parts, /loading="lazy"/);
  assert.match(parts, /fetchPriority=\{priority \? "high" : undefined\}/);
  assert.doesNotMatch(parts.slice(parts.indexOf('export function Shot')), /priority=\{priority\}/, 'next/image priority would preload all six');
  const css = await read('components/website/kit.css');
  assert.match(css, /\.cx-look \{ display: none; \}/);
  for (const look of LOOKS) assert.ok(css.includes(`.cx-look[data-look="${look}"]`), look);
});

test('the admin console shows a real preview of each website theme in every accent, light and dark (18 files), picked by CSS from the page\'s draft accent and the console\'s own light or dark mode', async () => {
  for (const id of WEBSITE_THEME_IDS) {
    for (const accent of THEME_IDS) {
      for (const mode of ['light', 'dark'] as const) {
        const size = (await stat(join(ADMIN, 'public', websiteThemePreview(id, accent, mode)))).size;
        assert.ok(size > 3_000 && size <= 60_000, `${id} ${accent} ${mode}: ${size} bytes`);
      }
    }
    await assert.rejects(stat(join(ADMIN, 'public', 'website-themes', `${id}-light.webp`)), `${id}-light.webp (the old single-accent file) is gone`);
  }
  const css = await readFile(join(ADMIN, 'app', 'globals.css'), 'utf8');
  assert.match(css, /\.wt-look \{ display: none; \}/);
  for (const look of LOOKS) assert.ok(css.includes(`.wt-look[data-look="${look}"]`), look);
  for (const accent of THEME_IDS) assert.ok(css.includes(`.wt-looks[data-accent="${accent}"]`), accent);
  const section = await readFile(join(ADMIN, 'components', 'appearance', 'website-theme-section.tsx'), 'utf8');
  assert.match(section, /data-accent=\{accent\}/);
});
