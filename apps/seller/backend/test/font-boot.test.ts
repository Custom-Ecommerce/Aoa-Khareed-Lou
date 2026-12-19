import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { FONT_IDS, fontPreloads, resolveFont } from '@markaz/design-tokens';
import { fontBootScript } from '../../../storefront/lib/theme-boot';

// Sprint 15 phase 5: the marketing site's head script for the font pairing, run the way the browser runs it. (The storefront has no test runner of its own.)

/** The server wrote <html data-font={platform}>; the script then runs against the visitor's cookie. */
function boot(cookie: string, platform = 'playfair'): { font: string; preloads: Array<Record<string, string>> } {
  const state = { font: platform };
  const preloads: Array<Record<string, string>> = [];
  const document = {
    cookie,
    documentElement: {
      getAttribute: () => state.font,
      setAttribute: (name: string, value: string) => {
        if (name === 'data-font') state.font = value;
      },
    },
    createElement: () => ({}) as Record<string, string>,
    head: { appendChild: (link: Record<string, string>) => preloads.push(link) },
  };
  runInNewContext(fontBootScript(), { document });
  return { font: state.font, preloads };
}

test('FONT SCRIPT: the cookie alone, the platform default alone, and the cookie over the default', () => {
  assert.equal(boot('mz-font=cinzel').font, 'cinzel');
  assert.equal(boot('', 'lora').font, 'lora');
  assert.equal(boot('a=1; mz-font=corben; b=2', 'lora').font, 'corben');
});

test('FONT SCRIPT: a pairing removed in phase 6 shows its replacement, or the platform default when it has none', () => {
  assert.equal(boot('mz-font=classic', 'lora').font, 'playfair');
  assert.equal(boot('mz-font=editorial', 'corben').font, 'lora');
  assert.equal(boot('mz-font=bold', 'corben').font, 'corben');
  assert.equal(boot('mz-font=toString', 'corben').font, 'corben');
});

test('FONT SCRIPT: agrees with the server-side resolution for every pairing and for junk', () => {
  for (const platform of FONT_IDS) {
    for (const value of [...FONT_IDS, 'classic', 'editorial', 'modern', 'friendly', 'bold', '', 'inter', 'Bold', 'lora.extra', '%6cora', 'constructor', '"><script>']) {
      assert.equal(boot('mz-font=' + value, platform).font, resolveFont({ cookie: value, platform }), `${platform} <- ${value}`);
    }
  }
});

test('FONT SCRIPT: preloads exactly the active pairing, as fonts, anonymously', () => {
  for (const id of FONT_IDS) {
    const { preloads } = boot('mz-font=' + id, 'playfair');
    assert.deepEqual(preloads.map((link) => link.href), fontPreloads(id), id);
    for (const link of preloads) assert.deepEqual([link.rel, link.as, link.type, link.crossOrigin], ['preload', 'font', 'font/woff2', 'anonymous']);
  }
});

test('FONT SCRIPT: one short line, no external address, no storage, and it never throws', () => {
  const script = fontBootScript();
  assert.ok(script.length < 900, 'tiny: ' + script.length);
  assert.ok(!script.includes('\n'));
  assert.ok(!/https?:|fetch|XMLHttpRequest|innerHTML|localStorage/.test(script));
  assert.doesNotThrow(() => runInNewContext(script, {}));
});
