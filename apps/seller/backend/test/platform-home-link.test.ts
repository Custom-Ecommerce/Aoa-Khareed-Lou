import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { platformHomeUrl } from '../../../storefront/lib/platform-home';

const page = (name: string): string => readFileSync(join(process.cwd(), '../../storefront/app/(system)', name, 'page.tsx'), 'utf8');

test('BUG-S16-011: the way back from a store that is not serving is the platform address, not the store address again', () => {
  assert.equal(platformHomeUrl('shop.example'), 'https://shop.example/');
  assert.equal(platformHomeUrl('https://shop.example/'), 'https://shop.example/');
  assert.equal(platformHomeUrl('localhost:3000'), 'http://localhost:3000/');
  for (const name of ['store-unavailable', 'store-not-found']) {
    assert.match(page(name), /<a href=\{platformHomeUrl\(\)\}/, name);
    assert.doesNotMatch(page(name), /href="\/"/, name);
  }
});
