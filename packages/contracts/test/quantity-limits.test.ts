import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INVENTORY_QUANTITY_MAX, productCreateRequestSchema, productUpdateRequestSchema } from '../src/product';
import { DISCOUNT_USES_MAX, createDiscountSchema, updateDiscountSchema } from '../src/discount';
import { failingPaths } from './helpers';

const CATEGORY = '65a0000000000000000000c1';
const VARIANT = '65a0000000000000000000e1';

/** BUG-S16-087: the product form took a stock of 99,999,999,999 that Inventory itself refuses (at most 1,000,000), so the seller could not correct it there. */
test('BUG-S16-087: a product takes no more stock than Inventory does', () => {
  const product = { title: 'Bangle', slug: 'bangle', categories: [CATEGORY], price: 100 };
  const options = [{ name: 'Size', values: ['S'] }];
  for (const field of ['stockQuantity', 'lowStockThreshold']) {
    const most = { [field]: INVENTORY_QUANTITY_MAX };
    const over = { [field]: INVENTORY_QUANTITY_MAX + 1 };
    assert.deepEqual(failingPaths(productCreateRequestSchema.safeParse({ ...product, ...most })), []);
    assert.deepEqual(failingPaths(productCreateRequestSchema.safeParse({ ...product, ...over })), [field]);
    assert.deepEqual(failingPaths(productCreateRequestSchema.safeParse({ title: 'Bangle', slug: 'bangle', categories: [CATEGORY], options, variants: [{ price: 100, optionValues: ['S'], ...over }] })), ['variants.0.' + field]);
    assert.ok(failingPaths(productUpdateRequestSchema.safeParse({ variants: [{ id: VARIANT, ...over }] })).includes('variants.0.' + field));
  }
});

test('BUG-S16-087: the number of uses of a discount code has a limit too', () => {
  const code = { code: 'EID', type: 'fixed_amount', value: 100 };
  assert.deepEqual(failingPaths(createDiscountSchema.safeParse({ ...code, maxUses: DISCOUNT_USES_MAX })), []);
  assert.deepEqual(failingPaths(createDiscountSchema.safeParse({ ...code, maxUses: DISCOUNT_USES_MAX + 1 })), ['maxUses']);
  assert.deepEqual(failingPaths(updateDiscountSchema.safeParse({ maxUses: DISCOUNT_USES_MAX + 1 })), ['maxUses']);
});
