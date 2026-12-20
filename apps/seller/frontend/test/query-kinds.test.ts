import assert from 'node:assert/strict';
import { test } from 'node:test';

import { kindOfUrl } from '../lib/query/kind-of-url';

test('the URLs the pages read through useDashboardFetch have their stale-time class', () => {
  assert.equal(kindOfUrl('/api/dashboard/inventory?q=&page=1&limit=50'), 'inventory');
  assert.equal(kindOfUrl('/api/dashboard/discounts'), 'discounts');
  assert.equal(kindOfUrl('/api/dashboard/discounts?archived=true'), 'discounts');
  assert.equal(kindOfUrl('/api/proxy/categories?limit=200'), 'categories');
});

test('a URL that is not listed is always read again', () => {
  assert.equal(kindOfUrl('/api/dashboard/orders/abc'), 'other');
  assert.equal(kindOfUrl('/api/dashboard/inventory-export'), 'other');
});
