import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
// @ts-expect-error plain .mjs files without types
import { FONT_APPS, fontCopies, fontsCss, fontsDefaultCss } from '../scripts/build-fonts.mjs';
import {
  DEFAULT_FONT_ID, FONT_COOKIE, FONT_FAMILIES, FONT_IDS, FONT_PAIRINGS, FONT_PUBLIC_PATH, FONT_SAMPLE, fontCookieAssignment, fontCookieRemoval, fontPreloads, isFontId,
  LEGACY_FONT_IDS, normalizeFontId, parseFontCookie, resolveFont,
} from '../src/index';

const read = (path: string): string => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../themes/fonts.css');

/** The declarations of one pairing's block of the generated file (`:root[data-font="x"], [data-font-sample="x"]`). */
function tokens(id: string): Record<string, string> {
  const block = new RegExp(`:root\\[data-font="${id}"\\], \\[data-font-sample="${id}"\\] \\{\\n([\\s\\S]*?)\\n\\}`).exec(css);
  assert.ok(block, `no token block for ${id}`);
  return Object.fromEntries([...block[1]!.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!]));
}

test('the owner\'s five pairings, each heading face with Plus Jakarta Sans; Playfair Display first and the default', () => {
  assert.deepEqual([...FONT_IDS], ['playfair', 'corben', 'rozha', 'cinzel', 'lora']);
  assert.deepEqual(FONT_PAIRINGS.map((p) => p.id), [...FONT_IDS]);
  assert.equal(DEFAULT_FONT_ID, 'playfair');
  const faces = FONT_PAIRINGS.map((p) => [FONT_FAMILIES[p.heading].name, FONT_FAMILIES[p.text].name]);
  assert.deepEqual(faces, [['Playfair Display', 'Plus Jakarta Sans'], ['Corben', 'Plus Jakarta Sans'], ['Rozha One', 'Plus Jakarta Sans'], ['Cinzel', 'Plus Jakarta Sans'], ['Lora', 'Plus Jakarta Sans']]);
  // Cinzel (capitals) and Rozha One (one weight) are display faces: smaller titles use the text face, and Rozha One is never bold.
  assert.deepEqual(FONT_PAIRINGS.filter((p) => p.reach === 'display').map((p) => p.id), ['rozha', 'cinzel']);
  assert.equal(FONT_PAIRINGS.find((p) => p.id === 'rozha')!.scale.headingWeight, 400);
  assert.ok(FONT_SAMPLE.heading && FONT_SAMPLE.body && FONT_SAMPLE.price === 'Rs. 2,600');
  assert.match(FONT_SAMPLE.urdu, /[؀-ۿ]/);
});

const REQUIRED = ['font-heading', 'font-title', 'title-tracking', 'title-weight', 'font-sans', 'font-mono', 'type-display', 'type-h1', 'type-h2', 'type-h3', 'type-body', 'type-small', 'heading-weight', 'heading-leading', 'heading-tracking', 'text-leading'];

for (const pairing of FONT_PAIRINGS) {
  test(`${pairing.id}: every font and type token, its own faces first, then Urdu, then the scaled local face`, () => {
    const set = tokens(pairing.id);
    assert.deepEqual(REQUIRED.filter((name) => !set[name]), []);
    for (const [name, key] of [['font-heading', pairing.heading], ['font-sans', pairing.text]] as const) {
      const family = FONT_FAMILIES[key];
      assert.ok(set[name]!.startsWith(`"${family.css}", "${FONT_FAMILIES.urdu.css}", "${family.css} Fallback", `), `${name}: ${set[name]}`);
    }
    assert.ok(set['font-mono']!.startsWith(`"${FONT_FAMILIES.mono.css}"`));
    // Titles under display size: the heading face, or the text face for a display-only pairing.
    assert.equal(set['font-title'], pairing.reach === 'all' ? set['font-heading'] : set['font-sans']);
    for (const size of ['type-display', 'type-h1', 'type-h2', 'type-h3', 'type-body', 'type-small']) assert.match(set[size]!, /rem/);
  });
}

test('every web face swaps, has a unicode range and a file that exists; every text face has a metric-matched local fallback', () => {
  const faces = css.split('\n').filter((line) => line.startsWith('@font-face'));
  for (const face of faces.filter((line) => line.includes('url('))) {
    assert.match(face, /font-display: swap/);
    assert.match(face, /unicode-range: U\+/);
  }
  for (const [key, family] of Object.entries(FONT_FAMILIES)) {
    for (const entry of family.files) {
      assert.ok(fs.existsSync(new URL(`../fonts/${family.folder}/${entry.file}`, import.meta.url)), entry.file);
      assert.ok(css.includes(`${FONT_PUBLIC_PATH}${entry.file}`), entry.file);
    }
    if (key !== 'mono' && key !== 'urdu') {
      const fallbacks = faces.filter((line) => line.includes(`"${family.css} Fallback"`));
      assert.deepEqual(fallbacks.map((line) => /font-weight: ([\d ]+);/.exec(line)?.[1]), ['100 500', '600 900'], `${key}: a regular and a bold fallback`);
      assert.match(read(`../fonts/${family.folder}/LICENSE.txt`), /SIL Open Font License/i, `${key} is OFL`);
      for (const line of fallbacks) assert.match(line, /size-adjust: [\d.]+%; ascent-override: [\d.]+%; descent-override: [\d.]+%; line-gap-override: [\d.]+%/);
      assert.deepEqual([...new Set(family.files.map((entry) => entry.subset))].sort(), ['latin', 'latin-ext']);
    }
  }
});

test('the Urdu face covers Arabic script only, so it is fetched only when a page shows it', () => {
  const face = css.split('\n').find((line) => line.includes('noto-naskh-arabic-arabic'))!;
  assert.match(face, /unicode-range: U\+0600-06FF/);
  assert.doesNotMatch(face, /U\+0000/);
});

test('a licence file stands beside every font, and goes with the copy each app serves', () => {
  for (const family of Object.values(FONT_FAMILIES)) {
    assert.match(read(`../fonts/${family.folder}/LICENSE.txt`), /SIL OPEN FONT LICENSE|SIL Open Font License/i, family.name);
  }
  for (const app of FONT_APPS as string[]) {
    for (const family of Object.values(FONT_FAMILIES)) {
      assert.ok(fs.existsSync(new URL(`../../../${app}/public/mz-fonts/v1/${family.folder}-LICENSE.txt`, import.meta.url)), `${app} ${family.name}`);
    }
  }
});

test('the generated CSS and the copies in the apps are in step with the source (run build:fonts)', () => {
  assert.equal(css, fontsCss());
  assert.equal(read('../themes/fonts-default.css'), fontsDefaultCss());
  for (const { from, to } of fontCopies() as Array<{ from: string; to: string }>) {
    assert.ok(fs.readFileSync(from).equals(fs.readFileSync(to)), to);
  }
});

test('font cookie: whitelist only', () => {
  assert.equal(parseFontCookie('cinzel'), 'cinzel');
  for (const forged of ['Cinzel', 'cinzel; Path=/', '"><script>', 'inter', '', ' corben', 'toString', undefined, null]) assert.equal(parseFontCookie(forged), null, String(forged));
  assert.equal(isFontId(5), false);
  assert.match(fontCookieAssignment('corben'), new RegExp(`^${FONT_COOKIE}=corben; Path=/; Max-Age=\\d+; SameSite=Lax$`));
  assert.equal(fontCookieRemoval(), 'mz-font=; Path=/; Max-Age=0; SameSite=Lax');
  assert.ok(fontCookieAssignment('rozha', true).endsWith('; Secure'));
});

test('priority: user cookie, then platform default, then playfair', () => {
  assert.equal(resolveFont({ cookie: 'cinzel', platform: 'corben' }), 'cinzel');
  assert.equal(resolveFont({ cookie: 'nonsense', platform: 'corben' }), 'corben');
  assert.equal(resolveFont({ cookie: null, platform: 'nonsense' }), 'playfair');
  assert.equal(resolveFont({}), 'playfair');
});

test('removed pairings stored before phase 6: a kept heading face maps to it, the rest fall back to the platform default, never an error', () => {
  assert.deepEqual(LEGACY_FONT_IDS, { classic: 'playfair', editorial: 'lora' });
  assert.equal(normalizeFontId('classic'), 'playfair');
  assert.equal(normalizeFontId('editorial'), 'lora');
  for (const gone of ['modern', 'friendly', 'bold']) {
    assert.equal(normalizeFontId(gone), null, gone);
    assert.equal(resolveFont({ cookie: gone, platform: 'corben' }), 'corben', gone);
  }
  assert.equal(resolveFont({ cookie: null, platform: 'classic' }), 'playfair');
  assert.equal(resolveFont({ cookie: 'editorial', platform: 'cinzel' }), 'lora');
  assert.equal(resolveFont({ cookie: null, platform: 'bold' }), 'playfair');
});

test('preloads name only the active pairing, latin only', () => {
  for (const pairing of FONT_PAIRINGS) {
    const urls = fontPreloads(pairing.id);
    const folders = [FONT_FAMILIES[pairing.heading].folder, FONT_FAMILIES[pairing.text].folder];
    assert.ok(urls.length >= 1 && urls.length <= 2, pairing.id);
    for (const url of urls) {
      assert.ok(folders.some((folder) => url.startsWith(`${FONT_PUBLIC_PATH}${folder}-latin-`)), url);
      assert.ok(!url.includes('latin-ext'), url);
    }
  }
  assert.deepEqual(fontPreloads('playfair'), ['/mz-fonts/v1/playfair-display-latin-wght-normal.woff2', '/mz-fonts/v1/plus-jakarta-sans-latin-wght-normal.woff2']);
  assert.deepEqual(fontPreloads('corben'), ['/mz-fonts/v1/corben-latin-700-normal.woff2', '/mz-fonts/v1/plus-jakarta-sans-latin-wght-normal.woff2']);
  assert.deepEqual(fontPreloads('rozha'), ['/mz-fonts/v1/rozha-one-latin-400-normal.woff2', '/mz-fonts/v1/plus-jakarta-sans-latin-wght-normal.woff2']);
});
