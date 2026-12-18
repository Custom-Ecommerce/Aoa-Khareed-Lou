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
  fontPairingOptions,
  isFontPairingOffered,
  resolveFontPairing,
  storeFontPairingCss,
  storeFontPairingFiles,
  storeFontSampleCss,
  themeFontPairingIds,
  unofferedFontPairing,
} from '../src/store-fonts';
import { THEME_APPEARANCE, themeModeStyleSheet } from '../src/theme-config';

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

export { fontPairingOptions, isFontPairingOffered, resolveFontPairing, storeFontPairingFiles, storeFontSampleCss, themeFontPairingIds, unofferedFontPairing };
