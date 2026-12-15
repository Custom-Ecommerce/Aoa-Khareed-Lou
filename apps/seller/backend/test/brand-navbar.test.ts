import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

// Sprint 15 phase 7B: the logo mark, its files, and the shared navbar. Pure file checks (no server, no browser).

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', '..');
const STOREFRONT = join(ROOT, 'apps', 'storefront');
const read = (path: string) => readFile(join(STOREFRONT, path), 'utf8');

test('the logo path is the same in the React component, the brand generator and every SVG file', async () => {
  const contracts = await readFile(join(ROOT, 'packages', 'contracts', 'src', 'brand.ts'), 'utf8');
  const fromComponent = /LOGO_MARK_PATH =\s*'([^']+)'/.exec(contracts)![1];
  assert.match(await read('components/brand/logo-mark.tsx'), /from "@markaz\/contracts\/brand"/);
  const generator = await readFile(join(ROOT, 'brand', 'build-brand.mjs'), 'utf8');
  assert.equal(/MARK_PATH =\s*'([^']+)'/.exec(generator)![1], fromComponent);
  for (const file of ['logo-mark.svg', 'logo-mark-mono.svg', 'favicon.svg', 'apple-icon.svg', 'og-source.svg']) {
    assert.ok((await readFile(join(ROOT, 'brand', file), 'utf8')).includes(fromComponent), file);
  }
  assert.equal(/TILE_TRANSFORM =\s*'([^']+)'/.exec(generator)![1], /LOGO_TILE_TRANSFORM =\s*'([^']+)'/.exec(contracts)![1]);
});

test('the mark has no text and takes its colours from tokens (tile) or the text colour (mono)', async () => {
  const component = await read('components/brand/logo-mark.tsx');
  assert.doesNotMatch(component, /<text|#[0-9a-fA-F]{3,8}\b|\boklch\(|\brgb\(/);
  assert.match(component, /fill-primary"/);
  assert.match(component, /fill-primary-foreground"/);
  assert.match(component, /currentColor/);
  assert.doesNotMatch(await readFile(join(ROOT, 'brand', 'logo-mark.svg'), 'utf8'), /<text/);
});

test('the brand files exist: favicon (svg + ico), apple touch icon, 192 and 512 icons and a 1200 x 630 share card; README says how to replace the logo', async () => {
  const pub = await readdir(join(STOREFRONT, 'public', 'brand'));
  for (const file of ['favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'og-image.png', 'logo-mark-mono.svg']) assert.ok(pub.includes(file), file);
  assert.ok((await readdir(join(STOREFRONT, 'public'))).includes('favicon.ico'));
  const og = await readFile(join(STOREFRONT, 'public', 'brand', 'og-image.png'));
  assert.equal(og.readUInt32BE(16), 1200);
  assert.equal(og.readUInt32BE(20), 630);
  assert.match(await readFile(join(ROOT, 'brand', 'README.md'), 'utf8'), /How to replace the logo/i);
});

test('the header shows only the mark (accessible name "<name> home"); the footer shows the mark and the name as text', async () => {
  const header = await read('components/marketing/layout/site-header.tsx');
  assert.match(header, /<BrandMark form="mark"/);
  const brand = await read('components/shared/brand-mark.tsx');
  assert.match(brand, /aria-label=\{form === "mark" \? `\$\{name\} home` : undefined\}/);
  assert.match(brand, /form === "lockup" \?/);
  assert.match(await read('components/marketing/layout/site-footer.tsx'), /<BrandMark brand=/);
});

test('one navbar for every theme: the logic is in the components, the themes only restyle it, every hook is styled in all three, and nothing reads the request', async () => {
  const css = await read('components/website/pages.css');
  for (const theme of ['dusk', 'editorial', 'playful']) assert.ok(css.includes(`[data-site="${theme}"] .mk-nav-bar`), theme);
  const files = ['site-header.tsx', 'nav-shell.tsx', 'mobile-nav.tsx'];
  const sources = await Promise.all(files.map((f) => read('components/marketing/layout/' + f)));
  for (const hook of ['mk-nav-bar', 'mk-nav-links', 'mk-nav-link', 'mk-nav-logo', 'mk-nav-cta', 'mk-menu', 'mk-menu-panel', 'mk-menu-link']) {
    assert.ok(css.includes('.' + hook), `pages.css does not style .${hook}`);
    assert.ok(sources.join('\n').includes(hook), `no navbar component carries ${hook}`);
  }
  for (const source of sources) assert.doesNotMatch(source, /\b(headers|cookies)\(\)/);
  // No theme forks the logic: no component of the navbar mentions a website theme.
  for (const source of sources) assert.doesNotMatch(source, /data-site|"dusk"|"editorial"|"playful"/);
});

test('the navbar behaves: hides only while reading down, never with reduced motion, comes back on focus; the menu is a dialog with Escape and a focus trap and works as <details> without a script', async () => {
  const shell = await read('components/marketing/layout/nav-shell.tsx');
  assert.match(shell, /prefers-reduced-motion: reduce/);
  assert.match(shell, /data-motion/);
  assert.match(shell, /focusin/);
  assert.match(shell, /dataset\.hidden/);
  const menu = await read('components/marketing/layout/mobile-nav.tsx');
  assert.match(menu, /<details/);
  assert.match(menu, /<summary/);
  assert.match(menu, /event\.key === "Escape"/);
  assert.match(menu, /event\.key !== "Tab"/);
  assert.match(menu, /aria-modal/);
  assert.match(menu, /setAttribute\("inert"/);
  const css = await read('components/website/pages.css');
  assert.match(css, /\.mk-menu-link \{[^}]*min-height: 3\.5rem/);
  assert.match(css, /\.mk-menu-button \{[^}]*width: 2\.75rem; height: 2\.75rem/);
  assert.match(css, /\.mk-nav-bar \{[^}]*min-height: 3\.5rem/);
});

test('a page without its own picture shares the brand card, and the default icons are named in the root metadata', async () => {
  assert.match(await read('lib/seo.ts'), /BRAND_SHARE_IMAGE_PATH = "\/brand\/og-image\.png"/);
  const root = await read('lib/root-metadata.ts');
  for (const icon of ['/brand/favicon.svg', '/favicon.ico', '/brand/apple-touch-icon.png']) assert.ok(root.includes(icon), icon);
});
