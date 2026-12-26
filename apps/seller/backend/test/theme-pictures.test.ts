import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { before, test } from 'node:test';

// Sprint 17 (D-144, decision 4): every theme on /themes has a picture. The one uploaded in Site content wins; until then the shipped screenshot is shown.

const STOREFRONT = join(process.cwd(), '..', '..', 'storefront');
const THEMES = ['stiletto', 'milli', 'rang', 'noor'];

interface Pages {
  list: string;
  detail: Record<string, string>;
}
let pages: { shipped: Pages; uploaded: Pages };

before(() => {
  const out = execFileSync(process.execPath, ['--import', 'tsx', join('test', 'support', 'draw-themes-pages.ts')], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    // production: next/image's development-only check of the picture hosts needs the built next.config.
    env: { ...process.env, NODE_ENV: 'production', TSX_TSCONFIG_PATH: join(STOREFRONT, 'tsconfig.json') },
  });
  pages = JSON.parse(out) as typeof pages;
});

const images = (html: string): string[] => html.match(/<img[^>]*>/g) ?? [];
const attribute = (tag: string, name: string): string => new RegExp(' ' + name + '="([^"]*)"').exec(tag)?.[1] ?? '';

test('/themes shows one shipped picture per theme, with alt text and a fixed width and height (the page does not shift)', () => {
  const found = images(pages.shipped.list);
  assert.equal(found.length, THEMES.length);
  THEMES.forEach((slug, i) => {
    assert.ok(decodeURIComponent(attribute(found[i]!, 'src')).includes('/themes/' + slug + '-home.webp'), slug);
    assert.ok(attribute(found[i]!, 'alt').length > 20, slug + ' alt');
    assert.equal(attribute(found[i]!, 'width'), '1280');
    assert.equal(attribute(found[i]!, 'height'), '800');
  });
  // The frame has the picture's own shape, so no side of the shop window is cut off.
  assert.equal(pages.shipped.list.split('aspect-[16/10]').length - 1, THEMES.length);
});

test('each theme page shows its own shipped picture', () => {
  for (const slug of THEMES) {
    const found = images(pages.shipped.detail[slug]!);
    assert.equal(found.length, 1, slug);
    assert.ok(decodeURIComponent(attribute(found[0]!, 'src')).includes('/themes/' + slug + '-home.webp'), slug);
    assert.equal(attribute(found[0]!, 'width'), '1280');
    assert.equal(attribute(found[0]!, 'height'), '800');
  }
});

test('a picture uploaded in Site content wins, on the list and on the theme page; the other themes keep the shipped one', () => {
  const inList = images(pages.uploaded.list);
  assert.equal(inList.length, THEMES.length);
  const noor = inList[THEMES.indexOf('noor')]!;
  assert.ok(decodeURIComponent(attribute(noor, 'src')).includes('noor-uploaded.png'));
  assert.equal(attribute(noor, 'alt'), 'Uploaded Noor picture');
  assert.ok(!decodeURIComponent(pages.uploaded.list).includes('noor-home.webp'));
  assert.ok(decodeURIComponent(inList[0]!).includes('/themes/stiletto-home.webp'));

  const onPage = images(pages.uploaded.detail.noor!);
  assert.equal(onPage.length, 1);
  assert.equal(attribute(onPage[0]!, 'alt'), 'Uploaded Noor picture');
});

test('the four shipped files exist: webp, 1280 x 800, under 150 KB', () => {
  for (const slug of THEMES) {
    const file = join(STOREFRONT, 'public', 'themes', slug + '-home.webp');
    assert.ok(statSync(file).size < 150 * 1024, slug + ' size');
    const bytes = readFileSync(file);
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP', slug);
    assert.deepEqual(webpSize(bytes), { width: 1280, height: 800 }, slug);
  }
});

/** The picture size of a lossy ("VP8 ") or extended ("VP8X") webp file. */
function webpSize(bytes: Buffer): { width: number; height: number } | null {
  const kind = bytes.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8X') return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  return null;
}
