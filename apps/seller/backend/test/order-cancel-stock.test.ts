// Order cancel: the stock restore, and the restore lib on its own. Split from test/order-cancel.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/order-cancel-world.ts.
import { USER_A, STORE_A, ORDER_A, SHIRT, SHIRT_S, SHIRT_M, MUG, MUG_DEFAULT, CAP, CAP_DEFAULT, GONE, GONE_VARIANT, products, movements, audits, setAuditFails, setFailingProduct, item, seedOrder, post, cancel, stored, units, quietly } from './support/order-cancel-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineName, restoreOrderStock, stockRestoreSummary } from '@/lib/order-stock';

// ---------------------------------------------------------------------------------------------------------------------
// The stock

test('cancel: variant stock goes back to the right variant, with one order_cancelled movement carrying the order id', async () => {
  seedOrder('confirmed', { items: [item(SHIRT, SHIRT_M, 'T-Shirt', 'M', 2, true)] });
  const { status, body } = await cancel();
  assert.equal(status, 200);
  assert.equal(units(SHIRT, SHIRT_M), 3);
  assert.equal(units(SHIRT, SHIRT_S), 4, 'the other size is untouched');
  assert.deepEqual(body.stockRestore, { restored: [{ name: 'T-Shirt (M)', sku: 'SKU-M', qty: 2 }], skipped: [], failed: [] });
  assert.equal(movements.length, 1);
  assert.equal(movements[0].reason, 'order_cancelled');
  assert.equal(String(movements[0].orderId), ORDER_A);
  assert.equal(movements[0].delta, 2);
  assert.equal(movements[0].previousQuantity, 1);
  assert.equal(movements[0].quantity, 3);
  assert.equal(String(movements[0].variantId), SHIRT_M);
  assert.equal(String(movements[0].actor), USER_A);
});

test('cancel: a product with only its Default variant (product-level stock) gets its units back', async () => {
  seedOrder('pending', { items: [item(MUG, MUG_DEFAULT, 'Mug', 'Default', 3, true)] });
  const { status, body } = await cancel();
  assert.equal(status, 200);
  assert.equal(units(MUG, MUG_DEFAULT), 3);
  assert.deepEqual(body.stockRestore.restored, [{ name: 'Mug', sku: null, qty: 3 }]);
});

test('cancel: a trashed product still gets its units back', async () => {
  products.find((p) => p._id === MUG)!.deletedAt = new Date();
  products.find((p) => p._id === MUG)!.isPublished = false;
  seedOrder('pending', { items: [item(MUG, MUG_DEFAULT, 'Mug', 'Default', 2, true)] });
  const { status, body } = await cancel();
  assert.equal(status, 200);
  assert.equal(units(MUG, MUG_DEFAULT), 2);
  assert.equal(body.stockRestore.restored.length, 1);
});

test('cancel: a permanently deleted product or variant is skipped and noted in the history and the audit', async () => {
  seedOrder('processing', {
    items: [
      item(GONE, GONE_VARIANT, 'Old scarf', 'Default', 1, true),
      item(SHIRT, GONE_VARIANT, 'T-Shirt', 'XL', 1, true),
      item(SHIRT, SHIRT_S, 'T-Shirt', 'S', 1, true),
    ],
  });
  const { status, body } = await cancel();
  assert.equal(status, 200);
  assert.deepEqual(body.stockRestore.skipped, [
    { name: 'Old scarf', why: 'product_deleted' },
    { name: 'T-Shirt (XL)', why: 'variant_deleted' },
  ]);
  assert.deepEqual(body.stockRestore.restored, [{ name: 'T-Shirt (S)', sku: 'SKU-S', qty: 1 }]);
  assert.equal(units(SHIRT, SHIRT_S), 5);
  // The cancel entry, then a note entry naming what did not go back. The detail lists newest first.
  assert.equal(stored().statusHistory.length, 2);
  const note = stored().statusHistory[1];
  assert.equal(note.from, 'cancelled');
  assert.equal(note.to, 'cancelled');
  assert.equal(note.note, 'Stock not returned: Old scarf (product deleted); T-Shirt (XL) (variant deleted)');
  assert.equal(body.order.statusHistory[0].note, note.note);
  assert.equal(audits[0].details.summary, note.note);
});

test('cancel: a line whose stock was not deducted at placement is skipped and not noted', async () => {
  seedOrder('pending', { items: [item(CAP, CAP_DEFAULT, 'Cap', 'Default', 5, false), item(MUG, MUG_DEFAULT, 'Mug', 'Default', 1, true)] });
  const { status, body } = await cancel();
  assert.equal(status, 200);
  assert.deepEqual(body.stockRestore.skipped, [{ name: 'Cap', why: 'not_deducted' }]);
  assert.equal(units(CAP, CAP_DEFAULT), 0);
  assert.equal(units(MUG, MUG_DEFAULT), 1);
  assert.equal(movements.length, 1);
  assert.equal(stored().statusHistory.length, 1, 'nothing to note');
});

test('cancel: an old order without the flag restores tracked variants and skips untracked ones', async () => {
  seedOrder('confirmed', { items: [item(SHIRT, SHIRT_S, 'T-Shirt', 'S', 2), item(CAP, CAP_DEFAULT, 'Cap', 'Default', 1)] });
  const { status, body } = await cancel();
  assert.equal(status, 200);
  assert.deepEqual(body.stockRestore.restored, [{ name: 'T-Shirt (S)', sku: 'SKU-S', qty: 2 }]);
  assert.deepEqual(body.stockRestore.skipped, [{ name: 'Cap', why: 'not_tracked' }]);
  assert.equal(units(SHIRT, SHIRT_S), 6);
  assert.equal(units(CAP, CAP_DEFAULT), 0);
  assert.equal(body.order.items.every((line: any) => line.stockDeducted === null), true);
});

test('cancel: a deducted line goes back even if the variant stopped tracking quantity since', async () => {
  products.find((p) => p._id === SHIRT)!.variants[1].trackQuantity = false;
  seedOrder('pending');
  const { body } = await cancel();
  assert.deepEqual(body.stockRestore.restored, [{ name: 'T-Shirt (M)', sku: 'SKU-M', qty: 2 }]);
  assert.equal(units(SHIRT, SHIRT_M), 3);
});

test('cancel: one failing line does not block the others, and is reported and noted', async () => {
  setFailingProduct(SHIRT);
  seedOrder('pending', { items: [item(SHIRT, SHIRT_M, 'T-Shirt', 'M', 2, true), item(MUG, MUG_DEFAULT, 'Mug', 'Default', 1, true)] });
  const { status, body } = await quietly(() => cancel());
  assert.equal(status, 200);
  assert.deepEqual(body.stockRestore.failed, [{ name: 'T-Shirt (M)' }]);
  assert.deepEqual(body.stockRestore.restored, [{ name: 'Mug', sku: null, qty: 1 }]);
  assert.equal(units(MUG, MUG_DEFAULT), 1);
  assert.equal(stored().status, 'cancelled');
  assert.equal(stored().statusHistory[1].note, 'Stock not returned: T-Shirt (M) (could not be restored)');
});

test('cancel: a failing audit write does not fail the request', async () => {
  setAuditFails(true);
  seedOrder('pending');
  const { status, body } = await quietly(() => cancel());
  assert.equal(status, 200);
  assert.equal(body.order.status, 'cancelled');
  assert.equal(units(SHIRT, SHIRT_M), 3);
});

test('cancel: the response never carries idempotencyKey or requestFingerprint', async () => {
  seedOrder('pending');
  const text = await (await post(ORDER_A, { reason: 'Out of stock' })).text();
  assert.equal(text.includes('idempotencyKey'), false);
  assert.equal(text.includes('requestFingerprint'), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// The restore lib on its own

test('restore lib: names, summaries and an empty order', async () => {
  assert.equal(lineName({ productTitle: 'T-Shirt', variantTitle: 'M' }), 'T-Shirt (M)');
  assert.equal(lineName({ productTitle: 'Mug', variantTitle: 'Default' }), 'Mug');
  assert.equal(lineName({ productTitle: '', variantTitle: null }), 'Item');
  assert.equal(stockRestoreSummary({ restored: [{ name: 'A', sku: null, qty: 1 }], skipped: [{ name: 'B', why: 'not_deducted' }], failed: [] }), null);
  const long = stockRestoreSummary({ restored: [], skipped: [], failed: Array.from({ length: 50 }, (_, i) => ({ name: 'Item number ' + i })) });
  assert.ok(long && long.length <= 500);
  assert.deepEqual(await restoreOrderStock(STORE_A, ORDER_A, USER_A, []), { restored: [], skipped: [], failed: [] });
});

test('restore lib: invalid ids are skipped without a write', async () => {
  const result = await restoreOrderStock(STORE_A, ORDER_A, USER_A, [
    { productId: 'p1', variantId: 'v1', productTitle: 'Old', variantTitle: 'Default', quantity: 1 },
    { productId: SHIRT, variantId: 'v1', productTitle: 'T-Shirt', variantTitle: 'L', quantity: 1, stockDeducted: true },
  ]);
  assert.deepEqual(result.skipped, [
    { name: 'Old', why: 'product_deleted' },
    { name: 'T-Shirt (L)', why: 'variant_deleted' },
  ]);
  assert.equal(movements.length, 0);
});
