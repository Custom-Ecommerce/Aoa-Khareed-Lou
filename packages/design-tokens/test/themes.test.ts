import assert from 'node:assert/strict';
import { test } from 'node:test';
// @ts-expect-error plain .mjs files without types
import { THEME_IDS as FILE_IDS, REQUIRED_COLOR_TOKENS, REQUIRED_OTHER_TOKENS, loadTheme, parseBlocks } from '../scripts/load-themes.mjs';
// @ts-expect-error plain .mjs files without types
import { FIELD_FILL, FIELD_HOVER, runChecks } from '../scripts/checks.mjs';
// @ts-expect-error plain .mjs files without types
import { generatedFiles } from '../scripts/build.mjs';
import fs from 'node:fs';
import {
  DEFAULT_THEME_ID, LEGACY_THEME_IDS, THEME_IDS, THEMES, formatThemeCookie, isThemeId, normalizeThemeId, parseThemeCookie, resolveTheme, themeCookieAssignment, themeCookieRemoval, themeHtmlAttributes,
} from '../src/index';

test('the TS list and the CSS files name the same three accents, in the same order; claude is the default', () => {
  assert.deepEqual([...THEME_IDS], [...FILE_IDS]);
  assert.deepEqual(THEMES.map((t) => t.id), [...THEME_IDS]);
  assert.deepEqual([...THEME_IDS], ['caffeine', 'candyland', 'claude']);
  assert.equal(DEFAULT_THEME_ID, 'claude');
});

for (const id of FILE_IDS as string[]) {
  for (const mode of ['light', 'dark'] as const) {
    test(`${id} ${mode} defines every required token`, () => {
      const tokens = loadTheme(id)[mode] as Record<string, string>;
      const missing = [...REQUIRED_COLOR_TOKENS, ...REQUIRED_OTHER_TOKENS].filter((name: string) => tokens[name] === undefined || tokens[name] === '');
      assert.deepEqual(missing, [], `${id} ${mode} is missing: ${missing.join(', ')}`);
    });
  }
}

test('no colour-theme file names a font family: fonts are the pairing\'s job alone', () => {
  const files = [
    ...(FILE_IDS as string[]).flatMap((id) => [`../themes/upstream/${id}.css`, `../themes/overrides/${id}.css`]),
    '../themes/derived.css', '../themes/default.css', '../themes/index.css',
  ];
  for (const file of files) {
    const css = fs.readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /--font-|font-family|@font-face/, file);
  }
});

test('upstream files use only [data-theme] selectors, overrides use only the same two selectors', () => {
  for (const id of FILE_IDS as string[]) {
    for (const folder of ['upstream', 'overrides']) {
      const css = fs.readFileSync(new URL(`../themes/${folder}/${id}.css`, import.meta.url), 'utf8');
      for (const b of parseBlocks(css) as Array<{ selector: string }>) {
        assert.ok(b.selector === `[data-theme="${id}"]` || b.selector === `[data-theme="${id}"].dark`, `${folder}/${id}: ${b.selector}`);
      }
    }
  }
});

test('every override says why (a comment line before each block of fixes)', () => {
  for (const id of FILE_IDS as string[]) {
    const css = fs.readFileSync(new URL(`../themes/overrides/${id}.css`, import.meta.url), 'utf8');
    const declarations = css.split('\n').filter((l) => /^\s+--[\w-]+:/.test(l)).length;
    const comments = (css.match(/\/\*/g) ?? []).length;
    assert.ok(declarations > 0 && comments >= 4, `${id}: ${comments} comments for ${declarations} declarations`);
  }
});

test('the contrast guard passes on the real files and checks all 6 sets', () => {
  const { failures, rows } = runChecks();
  assert.deepEqual(failures, []);
  const sets = new Set(rows.map((r: { theme: string; mode: string }) => r.theme + ' ' + r.mode));
  assert.equal(sets.size, 6);
});

test('the contrast guard fails loudly on a missing token (no false pass)', () => {
  const dir = fs.mkdtempSync(new URL('../.tmp-', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  try {
    for (const sub of ['upstream', 'overrides']) {
      fs.mkdirSync(`${dir}/themes/${sub}`, { recursive: true });
      for (const id of FILE_IDS as string[]) {
        let css = fs.readFileSync(new URL(`../themes/${sub}/${id}.css`, import.meta.url), 'utf8');
        if (sub === 'overrides' && id === 'caffeine') css = css.replace(/\s*--primary-ink:[^;]*;/g, '');
        fs.writeFileSync(`${dir}/themes/${sub}/${id}.css`, css);
      }
    }
    fs.copyFileSync(new URL('../themes/derived.css', import.meta.url), `${dir}/themes/derived.css`);
    const { failures } = runChecks({ root: dir });
    assert.ok(failures.some((f: string) => f.includes('caffeine') && f.includes('primary-ink')), failures.join('\n'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the generated files are in step with the theme files', () => {
  for (const [file, content] of generatedFiles() as Array<[string, string]>) {
    assert.equal(fs.readFileSync(file, 'utf8'), content, `${file} is out of date: run node scripts/build.mjs`);
  }
});

test('every theme has 5 swatches in light and in dark', () => {
  for (const t of THEMES) {
    assert.equal(t.preview.light.length, 5, t.id);
    assert.equal(t.preview.dark.length, 5, t.id);
  }
});

test('theme cookie: whitelist only', () => {
  assert.deepEqual(parseThemeCookie('caffeine.dark'), { theme: 'caffeine', mode: 'dark' });
  assert.deepEqual(parseThemeCookie('claude.'), { theme: 'claude', mode: null });
  assert.deepEqual(parseThemeCookie('.system'), { theme: null, mode: 'system' });
  assert.deepEqual(parseThemeCookie('"><script>.dark'), { theme: null, mode: 'dark' });
  assert.deepEqual(parseThemeCookie('caffeine.dark.extra'), { theme: null, mode: null });
  assert.deepEqual(parseThemeCookie(undefined), { theme: null, mode: null });
  assert.equal(formatThemeCookie({ theme: 'candyland', mode: 'light' }), 'candyland.light');
  assert.equal(isThemeId('stiletto'), false);
});

test('priority: user cookie, then platform default, then claude', () => {
  assert.equal(resolveTheme({ cookie: 'caffeine.dark', platform: 'claude' }), 'caffeine');
  assert.equal(resolveTheme({ cookie: '.dark', platform: 'claude' }), 'claude');
  assert.equal(resolveTheme({ cookie: null, platform: 'nonsense' }), 'claude');
  assert.equal(resolveTheme({}), 'claude');
  assert.deepEqual(themeHtmlAttributes({ cookie: 'candyland.dark' }), { 'data-theme': 'candyland', darkClass: true });
  assert.deepEqual(themeHtmlAttributes({ cookie: 'candyland.system' }), { 'data-theme': 'candyland', darkClass: false });
});

test('"Use platform default" removes the cookie: same name and path, expired, and the next page falls back to the platform theme', () => {
  const set = themeCookieAssignment({ theme: 'claude', mode: 'dark' });
  const removal = themeCookieRemoval();
  assert.match(set, /^mz-theme=claude\.dark; Path=\/; Max-Age=\d+/);
  assert.equal(removal, 'mz-theme=; Path=/; Max-Age=0; SameSite=Lax');
  assert.equal(themeCookieRemoval(true).endsWith('; Secure'), true);
  // With no cookie the platform default wins, and an empty cookie value is ignored.
  assert.equal(resolveTheme({ cookie: '', platform: 'caffeine' }), 'caffeine');
  assert.equal(resolveTheme({ cookie: undefined, platform: 'caffeine' }), 'caffeine');
});

test('amber-minimal is gone: no file, no id, and a stored value reads as claude without an error', () => {
  assert.equal(isThemeId('amber-minimal'), false);
  assert.equal(fs.existsSync(new URL('../themes/upstream/amber-minimal.css', import.meta.url)), false);
  assert.equal(fs.existsSync(new URL('../themes/overrides/amber-minimal.css', import.meta.url)), false);
  assert.deepEqual(LEGACY_THEME_IDS, { 'amber-minimal': 'claude' });
  assert.equal(normalizeThemeId('amber-minimal'), 'claude');
  assert.equal(normalizeThemeId('caffeine'), 'caffeine');
  assert.equal(normalizeThemeId('toString'), null);
  assert.equal(normalizeThemeId(7), null);
  assert.deepEqual(parseThemeCookie('amber-minimal.dark'), { theme: 'claude', mode: 'dark' });
  assert.equal(resolveTheme({ cookie: null, platform: 'amber-minimal' }), 'claude');
  assert.equal(resolveTheme({ cookie: 'amber-minimal.', platform: 'caffeine' }), 'claude');
  for (const file of ['../themes/index.css', '../themes/derived.css', '../themes/default.css']) {
    assert.doesNotMatch(fs.readFileSync(new URL(file, import.meta.url), 'utf8'), /amber-minimal/, file);
  }
});

test('no yellow brand colour: no accent token of any accent has a yellow hue (oklch hue 70-115 with real chroma)', () => {
  const BRAND = ['primary', 'secondary', 'accent', 'ring', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'sidebar-primary', 'sidebar-accent', 'sidebar-ring'];
  for (const id of FILE_IDS as string[]) {
    for (const mode of ['light', 'dark'] as const) {
      const tokens = loadTheme(id)[mode] as Record<string, string>;
      for (const name of BRAND) {
        const m = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(tokens[name] ?? '');
        if (!m) continue;
        const chroma = Number(m[2]);
        const hue = Number(m[3]);
        assert.ok(!(chroma >= 0.1 && hue >= 70 && hue <= 115), `${id} ${mode} --${name} is yellow: ${tokens[name]}`);
      }
    }
  }
});

test('BUG-S16-095: the form fields of both apps use the dark fill the contrast check measures', () => {
  const fields = { 'seller/frontend': ['input', 'textarea', 'select', 'input-group', 'command'], 'admin/frontend': ['input', 'textarea', 'select'] };
  for (const [app, names] of Object.entries(fields)) {
    for (const name of names) {
      const source = fs.readFileSync(new URL(`../../../apps/${app}/components/ui/${name}.tsx`, import.meta.url), 'utf8');
      const uses = [...source.matchAll(/dark:(hover:)?bg-input\/(\d+)/g)];
      assert.ok(uses.length > 0, `${app} ${name}`);
      for (const [, hover, percent] of uses) assert.equal(Number(percent), hover ? FIELD_HOVER : FIELD_FILL, `${app} ${name}`);
    }
  }
});
