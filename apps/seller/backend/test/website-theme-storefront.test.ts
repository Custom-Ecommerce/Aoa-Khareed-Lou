import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { BUNDLED_APPEARANCE, readAppearanceBody, resolveAppearance, type AppearanceDeps, type PlatformAppearance } from '../../../storefront/lib/platform-appearance-chain';
import { APPEARANCE_FILE, createAppearanceStore } from '../../../storefront/lib/platform-appearance-store';
import { WEBSITE_THEME_IDS } from '../../../../packages/design-tokens/src/index';

// Sprint 15 phase 7: how the marketing site resolves the website theme (the chain), what the live and the preview pages are allowed to read, and that the preview
// stays out of search. The chain is the storefront's own pure code; nothing here needs a server, a network or a database.

const STOREFRONT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'storefront');
const read = (path: string) => readFile(join(STOREFRONT, path), 'utf8');

async function files(dir: string, out: string[] = []): Promise<string[]> {
  for (const entry of await readdir(join(STOREFRONT, dir), { withFileTypes: true })) {
    const path = dir + '/' + entry.name;
    if (entry.isDirectory()) await files(path, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(path);
  }
  return out;
}

const body = (website: unknown, theme: unknown = 'claude', font: unknown = 'playfair') => ({ data: { theme, font, website } });

// ------------------------------------------------------------------------------------------------------------------------------ reading the answer

test('the answer of the endpoint is read axis by axis: each value is checked against its own whitelist and a bad one is its own default only', () => {
  assert.deepEqual(readAppearanceBody(body('playful', 'caffeine', 'lora')), { theme: 'caffeine', font: 'lora', website: 'playful', name: 'AoaKhareedLou' });
  assert.deepEqual(readAppearanceBody(body('editorial')), { theme: 'claude', font: 'playfair', website: 'editorial', name: 'AoaKhareedLou' });
  // The old endpoint (before phase 7) has no website field: dusk.
  assert.deepEqual(readAppearanceBody({ data: { theme: 'candyland', font: 'cinzel' } }), { theme: 'candyland', font: 'cinzel', website: 'dusk', name: 'AoaKhareedLou' });
  // A bad font does not reset the website theme, and a bad website theme does not reset the font.
  assert.deepEqual(readAppearanceBody(body('playful', 'claude', 'comic-sans')), { theme: 'claude', font: 'playfair', website: 'playful', name: 'AoaKhareedLou' });
  for (const website of ['Dusk', 'concept-a', 'toString', '__proto__', '', 4, null, undefined, {}, ['dusk']]) {
    assert.equal(readAppearanceBody(body(website, 'caffeine', 'rozha'))!.website, 'dusk', String(website));
    assert.equal(readAppearanceBody(body(website, 'caffeine', 'rozha'))!.font, 'rozha', String(website));
  }
});

test('phase 7B: the platform name is the fourth axis: a valid name is kept (trimmed), a bad or missing one is the built-in name and never resets the other axes', () => {
  const read = (name: unknown) => readAppearanceBody({ data: { theme: 'caffeine', font: 'lora', website: 'playful', name } })!;
  assert.deepEqual(read('  Dukaan Hub '), { theme: 'caffeine', font: 'lora', website: 'playful', name: 'Dukaan Hub' });
  for (const bad of ['', ' ', 'A', 'x'.repeat(41), '<b>Hub</b>', '{{x}}', 7, null, undefined, {}, ['Hub']]) {
    assert.deepEqual(read(bad), { theme: 'caffeine', font: 'lora', website: 'playful', name: 'AoaKhareedLou' }, JSON.stringify(bad));
  }
  assert.equal(BUNDLED_APPEARANCE.name, 'AoaKhareedLou');
});

test('a body that is not the endpoint\'s shape at all is null (nothing usable), never a throw', () => {
  for (const value of [null, undefined, 'dusk', 42, [], {}, { data: null }, { data: 'dusk' }, { error: 'x' }]) {
    assert.equal(readAppearanceBody(value), null, JSON.stringify(value));
  }
  assert.equal(readAppearanceBody({ data: [] }), null);
  assert.deepEqual(readAppearanceBody({ data: {} }), BUNDLED_APPEARANCE);
});

// ------------------------------------------------------------------------------------------------------------------------------ the chain

function deps(over: Partial<AppearanceDeps> & { saved?: PlatformAppearance[] } = {}): AppearanceDeps & { reasons: string[]; saved: PlatformAppearance[] } {
  const saved = over.saved ?? [];
  const reasons: string[] = [];
  return {
    fetchLive: over.fetchLive ?? (async () => null),
    readLastGood: over.readLastGood ?? (async () => null),
    writeLastGood: over.writeLastGood ?? (async (a) => void saved.push(a)),
    onFallback: (source, reason) => void reasons.push(source + ': ' + reason),
    reasons,
    saved,
  };
}

test('1 fresh: a good answer is used and kept as the last good copy', async () => {
  const d = deps({ fetchLive: async () => body('editorial') });
  const result = await resolveAppearance(d);
  assert.deepEqual([result.source, result.appearance.website], ['live', 'editorial']);
  assert.deepEqual(d.saved.map((a) => a.website), ['editorial']);
  assert.deepEqual(d.reasons, []);
});

test('3 last good: the endpoint gives nothing, so the copy of the last good answer is used', async () => {
  const d = deps({ readLastGood: async () => ({ theme: 'caffeine', font: 'lora', website: 'playful', name: 'AoaKhareedLou' }) });
  const result = await resolveAppearance(d);
  assert.deepEqual([result.source, result.appearance], ['last-good', { theme: 'caffeine', font: 'lora', website: 'playful', name: 'AoaKhareedLou' }]);
  assert.equal(d.saved.length, 0, 'a stale copy is never written back');
  assert.match(d.reasons[0]!, /^last-good/);
});

test('4 bundled: nothing answers and there is no copy (or a broken one), so the site renders in claude, playfair and dusk', async () => {
  for (const stored of [null, undefined, 'dusk', 7, [], { website: 'playful', name: 'AoaKhareedLou' }.constructor]) {
    const result = await resolveAppearance(deps({ readLastGood: async () => stored as never }));
    assert.deepEqual([result.source, result.appearance], ['bundled', { theme: 'claude', font: 'playfair', website: 'dusk', name: 'AoaKhareedLou' }], String(stored));
  }
  const d = deps({ fetchLive: async () => { throw new Error('down'); }, readLastGood: async () => { throw new Error('disk'); } });
  const result = await resolveAppearance(d);
  assert.deepEqual([result.source, result.appearance.website], ['bundled', 'dusk']);
  assert.match(d.reasons[0]!, /^bundled/);
});

test('a saved copy with a value that is no longer on a whitelist is read through the whitelist (dusk), not trusted', async () => {
  const result = await resolveAppearance(deps({ readLastGood: async () => ({ theme: 'claude', font: 'playfair', website: 'retired-theme' }) }));
  assert.deepEqual([result.source, result.appearance.website], ['last-good', 'dusk']);
});

test('the bundled default is dusk, the first of the three, and every theme id is accepted by the chain', async () => {
  assert.equal(BUNDLED_APPEARANCE.website, 'dusk');
  assert.equal(WEBSITE_THEME_IDS[0], 'dusk');
  for (const id of WEBSITE_THEME_IDS) assert.equal((await resolveAppearance(deps({ fetchLive: async () => body(id) }))).appearance.website, id);
});

test('a copy that cannot be written never fails the page', async () => {
  const result = await resolveAppearance(deps({ fetchLive: async () => body('playful'), writeLastGood: async () => { throw new Error('read-only disk'); } }));
  assert.deepEqual([result.source, result.appearance.website], ['live', 'playful']);
});

// ------------------------------------------------------------------------------------------------------------------------------ the saved copy on disk

test('the last good copy: written atomically, read back, skipped when unchanged, and a corrupt or oversize file reads as nothing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'markaz-appearance-'));
  try {
    const store = createAppearanceStore(join(dir, 'nested'));
    assert.equal(await store.read(), null);
    await store.write({ theme: 'claude', font: 'playfair', website: 'editorial', name: 'AoaKhareedLou' });
    const file = join(dir, 'nested', APPEARANCE_FILE);
    assert.deepEqual(await store.read(), { theme: 'claude', font: 'playfair', website: 'editorial', name: 'AoaKhareedLou' });
    const first = (await stat(file)).mtimeMs;
    await new Promise((r) => setTimeout(r, 15));
    await store.write({ theme: 'claude', font: 'playfair', website: 'editorial', name: 'AoaKhareedLou' });
    assert.equal((await stat(file)).mtimeMs, first, 'unchanged: not rewritten');
    await store.write({ theme: 'claude', font: 'playfair', website: 'playful', name: 'AoaKhareedLou' });
    assert.equal(((await store.read()) as { website: string }).website, 'playful');
    assert.deepEqual((await readdir(join(dir, 'nested'))).filter((n) => n.endsWith('.tmp')), []);

    await writeFile(file, '{not json');
    assert.equal(await store.read(), null);
    await writeFile(file, JSON.stringify({ data: { website: 'x'.repeat(10_000) } }));
    assert.equal(await store.read(), null);
    // Writing into a place that cannot exist is swallowed.
    await createAppearanceStore(join(file, 'inside-a-file')).write({ theme: 'claude', font: 'playfair', website: 'dusk', name: 'AoaKhareedLou' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------------------------------------------------------------------------ static pages stay static

test('the live and preview pages, the root layout, the theme components and the loader never read the request (no headers(), no cookies()): they stay static and refresh on a timer or on the owner\'s save', async () => {
  const paths = [
    ...(await files('app/(marketing)/(live)')),
    ...(await files('app/(marketing)/theme-preview')),
    ...(await files('app/(marketing)/concepts')),
    ...(await files('components/website')),
    'app/(marketing)/layout.tsx',
    'lib/platform-theme.ts',
    'lib/platform-appearance-chain.ts',
    'lib/platform-appearance-store.ts',
  ];
  assert.ok(paths.length > 25, 'the check looks at the real files');
  for (const path of paths) {
    const source = (await read(path)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(source, /from ["']next\/headers["']/, path);
    assert.doesNotMatch(source, /\b(headers|cookies)\(\)/, path);
    assert.doesNotMatch(source, /export const dynamic\s*=\s*["']force-dynamic["']/, path);
  }
});

test('the root layout puts the saved website theme on <html data-site>, and the live home page renders that theme from the same cached read', async () => {
  const layout = await read('app/(marketing)/layout.tsx');
  assert.match(layout, /const \{ theme, font, website \} = await loadPlatformAppearance\(\)/);
  assert.match(layout, /data-site=\{website\}/);
  const page = await read('app/(marketing)/(live)/page.tsx');
  assert.match(page, /const \{ website \} = await loadPlatformAppearance\(\)/);
  assert.match(page, /<ThemedHome theme=\{website\} site=\{site\} \/>/);
  const loader = await read('lib/platform-theme.ts');
  assert.match(loader, /tags: \[PLATFORM_THEME_TAG\]/);
  assert.match(loader, /revalidate: 60/);
});

test('the three themes are one component set: the live page, the preview and /concepts/a, b, c all render the same ThemedHome (no copies)', async () => {
  const themed = await read('components/website/themed-home.tsx');
  for (const name of ['HomeDusk', 'HomeEditorial', 'HomePlayful']) assert.match(themed, new RegExp(name));
  const preview = await read('components/website/theme-preview.tsx');
  assert.match(preview, /<ThemedHome theme=\{theme\} site=\{site\} \/>/);
  const expected: Record<string, string> = { a: 'dusk', b: 'editorial', c: 'playful' };
  for (const [letter, theme] of Object.entries(expected)) {
    const page = await read(`app/(marketing)/concepts/${letter}/page.tsx`);
    assert.match(page, new RegExp(`<ThemePreview theme="${theme}" />`));
    assert.doesNotMatch(page, /<section|className/, 'a concept page holds no markup of its own');
  }
  assert.match(await read('app/(marketing)/theme-preview/[theme]/page.tsx'), /<ThemePreview theme=\{theme\} \/>/);
  // The old copy of the concept kit is gone.
  await assert.rejects(() => stat(join(STOREFRONT, 'app/(marketing)/concepts/_kit')));
  await assert.rejects(() => stat(join(STOREFRONT, 'app/(marketing)/concepts/concepts.css')));
});

// ------------------------------------------------------------------------------------------------------------------------------ the preview is read-only, not indexed, not linked

test('the preview and the concept routes are noindex, nofollow and send no referrer; an unknown theme is not rendered', async () => {
  for (const path of ['app/(marketing)/theme-preview/[theme]/layout.tsx', 'app/(marketing)/concepts/layout.tsx']) {
    const source = await read(path);
    assert.match(source, /robots:\s*\{[^}]*index: false[^}]*follow: false/, path);
    assert.match(source, /referrer: "no-referrer"/, path);
  }
  const layout = await read('app/(marketing)/theme-preview/[theme]/layout.tsx');
  assert.match(layout, /dynamicParams = false/);
  assert.match(layout, /WEBSITE_THEME_IDS\.map/);
  assert.match(await read('app/(marketing)/theme-preview/[theme]/page.tsx'), /if \(theme === null\) notFound\(\)/);
});

test('robots.txt keeps crawlers out of the preview, the concepts and the site preview; the sitemap lists none of them; nothing on the site links to them', async () => {
  const robots = await read('app/robots.ts');
  for (const path of ['/theme-preview', '/concepts', '/site-preview']) assert.ok(robots.includes(`"${path}"`), path);
  const sitemap = await read('app/sitemap.ts');
  assert.doesNotMatch(sitemap, /theme-preview|concepts/);
  const offenders: string[] = [];
  for (const path of [...(await files('components')), ...(await files('content')), ...(await files('lib'))]) {
    if (path.startsWith('components/website/theme-preview')) continue;
    const source = await read(path);
    if (/theme-preview|\/concepts\//.test(source)) offenders.push(relative('.', path));
  }
  assert.deepEqual(offenders, []);
});

test('the preview does not write anything: its files import no write helper, no revalidate and no fetch with a method', async () => {
  for (const path of [...(await files('app/(marketing)/theme-preview')), 'components/website/theme-preview.tsx', 'components/website/theme-scope.tsx']) {
    const source = await read(path);
    assert.doesNotMatch(source, /revalidateTag|revalidatePath|method:\s*["'](POST|PUT|PATCH|DELETE)["']|fs\/promises|writeFile/, path);
  }
});

// ------------------------------------------------------------------------------------------------------------------------------ part C: the shared parts

test('the shared parts of every page wear the theme: the stylesheet is loaded by the marketing layout and every hook class it styles is in a component', async () => {
  assert.match(await read('app/(marketing)/layout.tsx'), /import "@\/components\/website\/pages\.css"/);
  const css = await read('components/website/pages.css');
  for (const id of WEBSITE_THEME_IDS) assert.ok(css.includes(`[data-site="${id}"]`), `pages.css has no rule for ${id}`);
  const components = (await Promise.all((await files('components/marketing')).map(read))).join('\n');
  for (const hook of ['mk-page-header', 'mk-footer', 'mk-card', 'mk-faq-list']) {
    assert.ok(css.includes('.' + hook), `pages.css does not style .${hook}`);
    assert.ok(components.includes(hook), `no component carries .${hook}`);
  }
});

test('the shared stylesheet takes colours from tokens only and never leaves the marketing site: it is imported nowhere but the marketing layout', async () => {
  const css = await read('components/website/pages.css');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|\b(rgb|rgba|hsl|hsla|oklch)\(/);
  const importers: string[] = [];
  for (const path of [...(await files('app')), ...(await files('components'))]) if (/pages\.css/.test(await read(path))) importers.push(path);
  assert.deepEqual(importers, ['app/(marketing)/layout.tsx']);
});
