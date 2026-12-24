import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CommissionEntry, Order, Product } from '@/lib/services';
import { retentionFilter } from '@/lib/trash';
import { buildStoreLookup } from '@/lib/storefront/store-key';

// Sprint 16 T10. Measured on a store with 5,000 orders and one with 1,000 products (scripts/test/seed-big-data.mjs).

type Key = Record<string, number>;
const declares = (model: unknown, key: Key): boolean =>
  (model as { schema: { indexes(): Array<[Key, unknown]> } }).schema.indexes().some(([k]) => JSON.stringify(k) === JSON.stringify(key));
const source = (path: string): string => readFileSync(join(process.cwd(), 'src', path), 'utf8');

test('BUG-S16-076: a lookup on a partial index says that the value is text, else Mongo reads every record of the store', () => {
  // The planner uses an index that is partial on { $type: 'string' } only for a query that has the same $type condition.
  const domain = buildStoreLookup('shop.zara.pk', 'domain');
  assert.equal(domain?.filter.domain, 'shop.zara.pk');
  assert.deepEqual(domain?.filter.$and, [{ domain: { $type: 'string' } }]);

  const lookups: Array<[string, RegExp, number]> = [
    ['lib/storefront/order-service.ts', /Order\.findOne\(\{ store: storeId, idempotencyKey, \.\.\.isText\('idempotencyKey'\) \}\)/g, 1],
    ['lib/pos-sales.ts', /Order\.findOne\(\{ store: storeId, idempotencyKey, \.\.\.isText\('idempotencyKey'\) \}\)/g, 3],
    ['lib/product-variants.ts', /'variants\.sku': \{ \$in: skus, \$type: 'string' \}/g, 1],
    ['lib/product-duplicate.ts', /'variants\.sku': \{ \$in: wanted, \$type: 'string' \}/g, 1],
    ['lib/referrals.ts', /User\.findOne\(\{ referralCode: code, role: 'seller', \.\.\.isText\('referralCode'\) \}/g, 1],
    ['lib/team.ts', /tokenHash: hashAuthToken\(token\), \.\.\.isText\('tokenHash'\)/g, 2],
    ['app/api/stores/[id]/domain/connect/route.ts', /domain: host, \.\.\.isText\('domain'\), _id/g, 1],
  ];
  for (const [file, pattern, count] of lookups) assert.equal((source(file).match(pattern) ?? []).length, count, file);
  for (const file of ['lib/storefront/order-service.ts', 'lib/pos-sales.ts']) assert.doesNotMatch(source(file), /idempotencyKey \}\)\.lean/, file);
});

test('BUG-S16-077: the main lists have an index for their filter and their order, so none of them reads the whole collection', () => {
  assert.ok(declares(Order, { createdAt: -1, _id: -1 }), 'console orders, and the numbers of today');
  assert.ok(declares(Order, { status: 1, createdAt: -1, _id: -1 }), 'console orders of one status');
  assert.ok(declares(Product, { createdAt: -1, _id: -1 }), 'console products');
  assert.ok(declares(Product, { deletedAt: 1 }), 'the clean-up of the trash');
  assert.ok(declares(Product, { store: 1, deletedAt: 1, createdAt: -1, _id: -1 }), 'the product list of the portal');
  assert.ok(declares(CommissionEntry, { store: 1, createdAt: -1, _id: -1 }), 'the earnings list');
  assert.equal((retentionFilter(new Date()).deletedAt as { $type?: string }).$type, 'date', 'the partial index is used only with $type');
});
