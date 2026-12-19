import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  STORE_FONT_FAMILIES,
  STORE_FONT_PAIRINGS,
  STORE_FONT_PAIRING_IDS,
  STORE_FONT_PUBLIC_PATH,
  THEME_FONT_PAIRINGS,
  fontPairingLabel,
  fontPairingOptions,
  isFontPairingOffered,
  resolveFontPairing,
  storeFontFaceCss,
  storeFontPairingCss,
  storeFontPairingFiles,
  storeFontSampleCss,
  themeFontPairingIds,
  unofferedFontPairing,
} from '../src/store-fonts';
import { STOREFRONT_THEME_CONFIG_DEFAULTS, THEME_APPEARANCE, resolveThemeConfig, storeThemeConfigUpdateSchema, storefrontThemeConfigSchema, themeModeStyleSheet } from '../src/theme-config';

/*
 * Sprint 15 phase 10: the storefront font pairings. A4 (colour): a pairing sets font variables only, so every theme x pairing x accent x mode keeps exactly the
 * colours the theme token check passes as AA. Files: every face is on disk with its OFL licence, and the copies the apps serve are identical.
 */

const here = dirname(fileURLToPath(import.meta.url));
const pkg = join(here, '..');
const repo = join(pkg, '..', '..');
const APPS = ['apps/storefront', 'apps/theme-lab', 'apps/seller/frontend'];
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\bcolor-mix\(/;

/** The colour-bearing declarations of a stylesheet, in order (name:value). */
function colourDeclarations(css: string): string[] {
  return [...css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/g)].filter(([, , value]) => COLOUR.test(value!)).map(([, name, value]) => name + ':' + value!.trim());
}

test('A4: every theme x pairing x accent x mode has the colours of the default pairing (a pairing adds no colour, so AA is the token check s)', () => {
  let combinations = 0;
  for (const [slug, setup] of Object.entries(THEME_FONT_PAIRINGS)) {
    const appearance = THEME_APPEARANCE[slug];
    assert.ok(appearance, slug + ' has no appearance entry');
    for (const accentPreset of appearance.accents) {
      const base = colourDeclarations(themeModeStyleSheet(slug, { accentPreset }));
      for (const fontPairing of setup.offers) {
        const pairing = storeFontPairingCss(slug, { fontPairing });
        assert.equal(COLOUR.test(pairing), false, slug + ' ' + fontPairing + ' writes a colour');
        const combined = colourDeclarations(themeModeStyleSheet(slug, { accentPreset, fontPairing }) + pairing);
        assert.deepEqual(combined, base, slug + ' ' + accentPreset + ' ' + fontPairing);
        // Both modes are drawn from the same rules: data-mode light and dark blocks are in `base` already.
        combinations += appearance.modes.length;
      }
    }
  }
  assert.ok(combinations >= 4 * 4 * 8 * 2, 'checked ' + combinations);
});

test('a pairing stylesheet sets the theme s two font variables and nothing else, scoped to the theme', () => {
  for (const [slug, setup] of Object.entries(THEME_FONT_PAIRINGS)) {
    for (const id of setup.offers.filter((offer) => offer !== 'default')) {
      const css = storeFontPairingCss(slug, { fontPairing: id });
      const rules = css.split('\n').filter((line) => !line.startsWith('@font-face'));
      assert.equal(rules.length, 1, slug + ' ' + id);
      const rule = rules[0]!;
      assert.ok(rule.startsWith('html[data-theme="' + slug + '"]{'), rule);
      const names = [...rule.matchAll(/(--[a-z0-9-]+):/g)].map((match) => match[1]);
      assert.deepEqual(names, [setup.slots.heading, setup.slots.text], slug + ' ' + id);
      assert.equal(/[<>]/.test(css), false);
    }
  }
});

test('every face is on disk with its licence (SIL Open Font License), and every app serves identical copies', () => {
  for (const family of Object.values(STORE_FONT_FAMILIES)) {
    const licence = readFileSync(join(pkg, 'store-fonts', family.folder, 'LICENSE.txt'), 'utf8');
    assert.match(licence, /SIL Open Font License/, family.name);
    for (const entry of family.files) {
      assert.ok(['latin', 'latin-ext'].includes(entry.subset), family.name + ' ' + entry.subset);
      const source = readFileSync(join(pkg, 'store-fonts', family.folder, entry.file));
      const hash = createHash('sha256').update(source).digest('hex');
      for (const app of APPS) {
        const copy = join(repo, app, 'public', ...STORE_FONT_PUBLIC_PATH.split('/').filter(Boolean), entry.file);
        assert.ok(existsSync(copy), copy + ' is missing (run pnpm --filter @markaz/contracts build:store-fonts)');
        assert.equal(createHash('sha256').update(readFileSync(copy)).digest('hex'), hash, copy + ' differs from the source');
      }
    }
    for (const app of APPS) {
      assert.ok(existsSync(join(repo, app, 'public', 'store-fonts', 'v1', family.folder + '-LICENSE.txt')), app + ' lacks the licence of ' + family.name);
    }
  }
});

test('ids: every pairing a theme offers is defined, and every defined pairing is offered by some theme', () => {
  const offered = new Set(Object.values(THEME_FONT_PAIRINGS).flatMap((setup) => [...setup.offers]));
  for (const id of STORE_FONT_PAIRING_IDS) assert.ok(offered.has(id), id + ' is offered by no theme');
  for (const id of offered) assert.ok(id === 'default' || Object.prototype.hasOwnProperty.call(STORE_FONT_PAIRINGS, id), id);
});

// ------------------------------------------------------------------------------------------------------- validation (whitelist per theme)

test('the field: the schema takes only known ids (400 text names it), the per-theme whitelist takes only what the theme offers', () => {
  for (const id of STORE_FONT_PAIRING_IDS) assert.equal(storeThemeConfigUpdateSchema.safeParse({ fontPairing: id }).success, true, id);
  for (const bad of ['comic-sans', 'Oswald-Inter', '', ' default', '<b>', 'default;}', 7, null, true, ['nunito'], { id: 'nunito' }]) {
    const parsed = storeThemeConfigUpdateSchema.safeParse({ fontPairing: bad });
    assert.equal(parsed.success, false, JSON.stringify(bad));
    assert.equal(parsed.success ? '' : parsed.error.issues[0]!.path.join('.'), 'fontPairing');
  }
  assert.deepEqual([...themeFontPairingIds('stiletto')], ['default', 'oswald-inter', 'dmserif-dmsans', 'cormorant-jost']);
  assert.equal(isFontPairingOffered('stiletto', 'oswald-inter'), true);
  assert.equal(isFontPairingOffered('stiletto', 'archivo'), false, 'Archivo is Rang s');
  assert.equal(isFontPairingOffered('rang', 'archivo'), true);
  assert.equal(isFontPairingOffered('milli', 'default'), true, 'default is always offered');
  assert.equal(isFontPairingOffered('farooq', 'nunito'), false, 'a theme without a setup offers only its own fonts');
  assert.deepEqual([...themeFontPairingIds('unknown-theme')], ['default']);
  for (const [slug, setup] of Object.entries(THEME_FONT_PAIRINGS)) {
    assert.ok(setup.offers.length >= 4 && setup.offers.length <= 5, slug);
    assert.equal(setup.offers[0], 'default', slug);
  }
});

test('old documents still load: a config without the field reads default, and a stored value outside the list reads default for that field only', () => {
  assert.equal(resolveThemeConfig(undefined).fontPairing, 'default');
  assert.equal(resolveThemeConfig({ primaryColor: '#abcdef' }).fontPairing, 'default');
  const forged = resolveThemeConfig({ fontPairing: 'x"}html{display:none', accentPreset: 'teal' });
  assert.equal(forged.fontPairing, 'default');
  assert.equal(forged.accentPreset, 'teal');
  assert.equal(resolveThemeConfig({ fontPairing: 'nunito' }).fontPairing, 'nunito', 'a known id is kept as stored; the theme decides on drawing');
});

// ------------------------------------------------------------------------------------------------------- storefront resolution

test('the public record: an older backend (no field) and a forged id both read default, and never void the rest of the record', () => {
  const base = { ...STOREFRONT_THEME_CONFIG_DEFAULTS, accentPreset: 'rose', heroTitle: 'Eid' };
  const { fontPairing: _omit, ...older } = base;
  for (const record of [older, { ...base, fontPairing: 'comic-sans' }, { ...base, fontPairing: 12 }, { ...base, fontPairing: null }]) {
    const parsed = storefrontThemeConfigSchema.safeParse(record);
    assert.equal(parsed.success, true);
    assert.equal(parsed.success && parsed.data.fontPairing, 'default');
    assert.equal(parsed.success && parsed.data.accentPreset, 'rose');
    assert.equal(parsed.success && parsed.data.heroTitle, 'Eid');
  }
  assert.equal(storefrontThemeConfigSchema.parse({ ...base, fontPairing: 'lora-karla' }).fontPairing, 'lora-karla');
});

test('resolution: a pairing draws only on a theme that offers it; unknown, forged and other-theme values draw the theme own fonts (empty stylesheet)', () => {
  assert.equal(resolveFontPairing('milli', 'lora-karla'), 'lora-karla');
  for (const value of ['archivo', 'comic-sans', undefined, null, 3, '<style>']) {
    assert.equal(resolveFontPairing('milli', value), 'default', String(value));
    assert.equal(storeFontPairingCss('milli', { fontPairing: value }), '', String(value));
    assert.deepEqual(storeFontPairingFiles('milli', { fontPairing: value }), [], String(value));
  }
  assert.equal(storeFontPairingCss('milli', { fontPairing: 'default' }), '', 'the theme own fonts need no stylesheet: a store that never chose is drawn as before');
  assert.equal(storeFontPairingCss('farooq', { fontPairing: 'nunito' }), '');
  assert.equal(storeFontPairingCss('bad slug"]{', { fontPairing: 'nunito' }), '');
});

test('a device font (the older fontFamily choice) still wins: no pairing stylesheet and no files while one is chosen', () => {
  assert.notEqual(storeFontPairingCss('rang', { fontPairing: 'nunito', fontFamily: 'theme' }), '');
  for (const fontFamily of ['system', 'serif', 'rounded', 'mono']) {
    assert.equal(storeFontPairingCss('rang', { fontPairing: 'nunito', fontFamily }), '', fontFamily);
    assert.deepEqual(storeFontPairingFiles('rang', { fontPairing: 'nunito', fontFamily }), [], fontFamily);
  }
});

// ------------------------------------------------------------------------------------------------------- only the active pairing loads

test('only the active pairing loads: the store stylesheet declares the faces of that pairing and no other, with swap, and preloads nothing', () => {
  const allFiles = Object.values(STORE_FONT_FAMILIES).flatMap((family) => family.files.map((entry) => STORE_FONT_PUBLIC_PATH + entry.file));
  for (const [slug, setup] of Object.entries(THEME_FONT_PAIRINGS)) {
    for (const id of setup.offers.filter((offer) => offer !== 'default')) {
      const css = storeFontPairingCss(slug, { fontPairing: id });
      const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((match) => match[1]);
      const expected = storeFontPairingFiles(slug, { fontPairing: id });
      assert.deepEqual([...new Set(urls)].sort(), [...expected].sort(), slug + ' ' + id);
      const def = STORE_FONT_PAIRINGS[id as Exclude<typeof id, 'default'>];
      const own = new Set([STORE_FONT_FAMILIES[def.heading].folder, STORE_FONT_FAMILIES[def.text].folder]);
      for (const file of allFiles) {
        const folderOfFile = Object.values(STORE_FONT_FAMILIES).find((family) => family.files.some((entry) => STORE_FONT_PUBLIC_PATH + entry.file === file))!.folder;
        assert.equal(css.includes(file), own.has(folderOfFile), slug + ' ' + id + ' ' + file);
      }
      assert.equal(/preload/i.test(css), false);
      for (const face of css.split('\n').filter((line) => line.startsWith('@font-face') && line.includes('url('))) {
        assert.match(face, /font-display: swap;/, face);
        assert.match(face, /unicode-range: U\+/, face);
      }
    }
  }
});

test('every web face has a local stand-in scaled to it (no layout shift), covering latin only so Urdu letters reach the theme s Urdu face', () => {
  const css = storeFontPairingCss('noor', { fontPairing: 'cormorant-jost' });
  for (const family of ['MZS Cormorant Garamond', 'MZS Jost']) {
    const fallbacks = css.split('\n').filter((line) => line.includes('font-family: "' + family + ' Fallback"'));
    // One per weight the themes use: a web face widens with its weight but Arial has only a regular and a bold, so 500 and 600 need a width of their own.
    assert.deepEqual(fallbacks.map((face) => /font-weight: ([0-9 ]+);/.exec(face)?.[1]), ['100 400', '500', '600', '700 1000'], family + ': a stand-in for every weight');
    assert.deepEqual(fallbacks.map((face) => /local\("[^"]*Bold"\)/.test(face)), [false, false, true, true], family + ': bold from 600, as the browser picks');
    for (const face of fallbacks) {
      assert.match(face, /src: local\(/);
      assert.match(face, /size-adjust: [0-9.]+%; ascent-override: [0-9.]+%; descent-override: [0-9.]+%; line-gap-override: [0-9.]+%;/);
      assert.equal(/U\+06[0-9A-F]{2}|U\+FB5|U\+FE7/.test(face), false, 'no Arabic range on the stand-in (U+0600 to U+06FF, U+FB50 up, U+FE70 up)');
    }
  }
  assert.match(css, /--font-noor-display:"MZS Cormorant Garamond", "MZS Cormorant Garamond Fallback";--font-noor-body:"MZS Jost", "MZS Jost Fallback"\}/);
});

test('the stand-in keeps the real line box at every weight: size-adjust times each override gives back the web face s own ascent, descent and line gap', () => {
  for (const [key, family] of Object.entries(STORE_FONT_FAMILIES)) {
    const f = family.fallback;
    const faces = storeFontFaceCss(key as keyof typeof STORE_FONT_FAMILIES).split('\n').filter((line) => line.includes(' Fallback"'));
    assert.deepEqual(faces.map((face) => Number(/size-adjust: ([0-9.]+)%/.exec(face)![1])), [f.regular, f.medium, f.semibold, f.strong], key);
    for (const face of faces) {
      const value = (name: string): number => Number(new RegExp(name + ': ([0-9.]+)%').exec(face)![1]);
      for (const [name, real] of [['ascent-override', f.ascent], ['descent-override', f.descent], ['line-gap-override', f.lineGap]] as const) {
        assert.ok(Math.abs((value(name) * value('size-adjust')) / 100 - real) < 0.02, key + ' ' + name);
      }
    }
  }
});

test('one face used for heading and text is declared once', () => {
  const css = storeFontPairingCss('rang', { fontPairing: 'archivo' });
  assert.equal(css.split('\n').filter((line) => line.includes('font-family: "MZS Archivo";')).length, STORE_FONT_FAMILIES.archivo.files.length);
});

// ------------------------------------------------------------------------------------------------------- theme switch

test('theme switch: a saved pairing the new theme does not offer is reported (for the notice) and drawn as the theme own fonts; one both themes offer carries over', () => {
  assert.equal(unofferedFontPairing('rang', 'oswald-inter'), 'oswald-inter');
  assert.equal(resolveFontPairing('rang', 'oswald-inter'), 'default');
  assert.equal(unofferedFontPairing('noor', 'cormorant-jost'), null, 'Stiletto, Milli and Noor all offer Cormorant and Jost');
  assert.equal(resolveFontPairing('noor', 'cormorant-jost'), 'cormorant-jost');
  assert.equal(unofferedFontPairing('rang', 'default'), null);
  assert.equal(unofferedFontPairing('rang', 'forged'), null);
});

test('the cards: default first with the theme own faces, then each pairing with its faces, mood and self-hosted stacks; the sample stylesheet holds every face of the theme', () => {
  const cards = fontPairingOptions('milli');
  assert.deepEqual(cards.map((card) => card.id), [...THEME_FONT_PAIRINGS.milli!.offers]);
  assert.equal(cards[0]!.label, 'Marcellus and Manrope');
  assert.equal(cards[0]!.headingStack, null);
  const lora = cards.find((card) => card.id === 'lora-karla')!;
  assert.equal(lora.label, 'Lora and Karla');
  assert.equal(lora.mood, 'Classic');
  assert.equal(lora.headingStack, '"MZS Lora", "MZS Lora Fallback", serif');
  assert.equal(fontPairingOptions('rang').find((card) => card.id === 'nunito')!.label, 'Nunito');
  assert.equal(fontPairingLabel('jost-inter'), 'Jost and Inter');
  const sample = storeFontSampleCss('milli');
  for (const name of ['MZS Jost', 'MZS Inter', 'MZS Lora', 'MZS Karla', 'MZS Nunito', 'MZS Cormorant Garamond']) assert.ok(sample.includes('font-family: "' + name + '";'), name);
  assert.equal(sample.includes('MZS Oswald'), false, 'only this theme s faces');
});
