import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLATFORM_NAME_DEFAULT, PLATFORM_SHORT_NAME_DEFAULT, applyPlatformName, normalizePlatformName, parsePlatformName, platformNameOrDefault } from '../src/brand';

test('the built-in name is AoaKhareedLou, written exactly so', () => {
  assert.equal(PLATFORM_NAME_DEFAULT, 'AoaKhareedLou');
  assert.equal(PLATFORM_SHORT_NAME_DEFAULT, 'AoaKhareedLou');
});

test('a platform name is trimmed, collapsed and must be 2 to 40 characters of plain text', () => {
  assert.deepEqual(parsePlatformName('  Aoa   Khareed Lou  '), { ok: true, name: 'Aoa Khareed Lou' });
  assert.deepEqual(parsePlatformName('اوآ'), { ok: true, name: 'اوآ' });
  assert.equal(parsePlatformName('A').ok, false);
  assert.equal(parsePlatformName('  ').ok, false);
  assert.equal(parsePlatformName('x'.repeat(40)).ok, true);
  assert.equal(parsePlatformName('x'.repeat(41)).ok, false);
  // The length counts characters, not UTF-16 units.
  assert.equal(parsePlatformName('😀'.repeat(40) + 'a').ok, false);
  assert.equal(parsePlatformName('😀a').ok, true);
});

test('HTML, template markers, control characters, symbols only and non-text are refused', () => {
  for (const bad of ['<b>Shop</b>', 'a > b', 'Shop {{storeName}}', '}}', 'Shop\u0000', '!!!', '---', 42, null, undefined, {}, ['Shop']]) {
    assert.equal(parsePlatformName(bad).ok, false, String(bad));
  }
  assert.equal(parsePlatformName('Aoa & Co').ok, true);
  assert.deepEqual(parsePlatformName('Shop\nName'), { ok: true, name: 'Shop Name' });
});

test('reading a stored value never throws and falls back to the default', () => {
  assert.equal(normalizePlatformName('My Shop'), 'My Shop');
  assert.equal(normalizePlatformName('<x>'), null);
  assert.equal(platformNameOrDefault(undefined), 'AoaKhareedLou');
  assert.equal(platformNameOrDefault('<x>'), 'AoaKhareedLou');
  assert.equal(platformNameOrDefault(' My Shop '), 'My Shop');
});

test('the live name replaces the default word in a built-in text, and nothing else', () => {
  assert.equal(applyPlatformName('AoaKhareedLou admin', 'Bazaar'), 'Bazaar admin');
  assert.equal(applyPlatformName('AoaKhareedLou admin', 'AoaKhareedLou'), 'AoaKhareedLou admin');
  assert.equal(applyPlatformName('AoaKhareedLou admin', '<bad>'), 'AoaKhareedLou admin');
  assert.equal(applyPlatformName('no brand here', 'Bazaar'), 'no brand here');
});
