// Storefront orders: variants, what placement took (OB-3), CB-5 and store tax (S8-B1). Split from test/storefront-orders.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/storefront-orders-world.ts.
import { STORE_ID, OTHER_STORE_ID, SHIRT, MUG, setStoreRow, products, orders, movements, setCreateError, activeStore, VARIANT_OF, product, CUSTOMER, newKey, order, lookup, stock, placed } from './support/storefront-orders-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storefrontOrderCreatedResponseSchema, storefrontOrderLookupResponseSchema } from '@/lib/contracts';

/* ------------------------------------------ variants ------------------------------------------ */

const TOP = '65a0000000000000000000b5';
const TOP_S = '65a0000000000000000000e7';
const TOP_M = '65a0000000000000000000e8';
const TOP_FREE = '65a0000000000000000000e9';

function addSizedTop(deliveryCharge: number | null = null): void {
  const size = (id: string, title: string, price: number, stockQuantity: number, trackQuantity = true) => ({
    _id: id,
    title,
    sku: 'TOP-' + title,
    price,
    trackQuantity,
    stockQuantity,
    lowStockThreshold: null,
  });
  products.set(
    TOP,
    product(TOP, {
      title: 'Lawn top',
      deliveryCharge,
      variants: [size(TOP_S, 'S', 1000, 2), size(TOP_M, 'M', 1200, 5), size(TOP_FREE, 'Free', 900, 0, false)],
    }),
  );
}

const units = (id: string): number =>
  products.get(TOP)!.variants.find((candidate: { _id: string }) => candidate._id === id).stockQuantity;

test('a product with several variants needs a variantId: 422 VARIANT_REQUIRED, and nothing moves', async () => {
  addSizedTop();
  const res = await order({ lines: [{ productId: TOP, qty: 1 }] });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.error.code, 'VARIANT_REQUIRED');
  assert.equal(body.productId, TOP);
  assert.equal(orders.length, 0);
  assert.equal(units(TOP_S), 2);
});

test('a product with one variant may leave variantId out, and the server resolves the Default', async () => {
  const res = await order({ lines: [{ productId: SHIRT, qty: 1 }] });
  assert.equal(res.status, 201);
  assert.equal(orders[0].items[0].variantId, VARIANT_OF[SHIRT]);
  assert.equal(orders[0].items[0].variantTitle, 'Default');
});

test('naming the Default variant and leaving it out are one line, so stock is judged once', async () => {
  const res = await order({ lines: [{ productId: MUG, qty: 2 }, { productId: MUG, variantId: VARIANT_OF[MUG], qty: 2 }] });
  assert.equal(res.status, 409, '4 mugs asked for, 3 in stock');
  assert.equal(stock(MUG), 3);
});

test('the variant decides the price and the stock, and the order line snapshots it', async () => {
  addSizedTop();
  const res = await order({ lines: [{ productId: TOP, variantId: TOP_M, qty: 2 }] });
  assert.equal(res.status, 201);
  assert.equal((await res.json()).data.subtotal, 2400);
  assert.equal(units(TOP_M), 3);
  assert.equal(units(TOP_S), 2, 'the other size is untouched');
  assert.deepEqual(orders[0].items, [
    { productId: TOP, variantId: TOP_M, productTitle: 'Lawn top', variantTitle: 'M', sku: 'TOP-M', unitPrice: 1200, quantity: 2, stockDeducted: true },
  ]);
});

test('two variants of one product are two lines', async () => {
  addSizedTop();
  const res = await order({ lines: [{ productId: TOP, variantId: TOP_S, qty: 1 }, { productId: TOP, variantId: TOP_M, qty: 1 }] });
  assert.equal(res.status, 201);
  assert.equal(orders[0].items.length, 2);
  assert.equal(orders[0].subtotal, 2200);
});

test('a variant of another product, or a malformed one, is 422 UNKNOWN_VARIANT', async () => {
  addSizedTop();
  for (const variantId of [VARIANT_OF[SHIRT], '65a0000000000000000000ff', 'nope']) {
    const res = await order({ lines: [{ productId: TOP, variantId, qty: 1 }] });
    assert.equal(res.status, 422, variantId);
    assert.equal((await res.json()).error.code, 'UNKNOWN_VARIANT');
  }
  assert.equal(orders.length, 0);
});

test('stock is judged per variant: S can run out while M is still for sale', async () => {
  addSizedTop();
  assert.equal((await order({ lines: [{ productId: TOP, variantId: TOP_S, qty: 3 }] })).status, 409);
  assert.equal((await order({ lines: [{ productId: TOP, variantId: TOP_M, qty: 3 }] })).status, 201);
});

test('a variant that does not track quantity sells without limit and is never decremented', async () => {
  addSizedTop();
  const res = await order({ lines: [{ productId: TOP, variantId: TOP_FREE, qty: 50 }] });
  assert.equal(res.status, 201);
  assert.equal(units(TOP_FREE), 0);
  assert.equal(movements.length, 0);
});

test('a product delivery override is charged once however many of its variants are ordered', async () => {
  addSizedTop(400);
  const res = await order({ lines: [{ productId: TOP, variantId: TOP_S, qty: 1 }, { productId: TOP, variantId: TOP_M, qty: 1 }] });
  const { data } = await res.json();
  assert.equal(data.deliveryCharges, 400, 'the override, once, not the store rate and not the sum');
  assert.equal(data.total, 2600);
});

test('order lookup carries the variant and never the sku', async () => {
  addSizedTop();
  const placed = await (await order({ lines: [{ productId: TOP, variantId: TOP_M, qty: 1 }] })).json();
  const res = await lookup({ orderId: placed.data.orderId, phone: CUSTOMER.phone });
  const raw = await res.text();
  assert.equal(raw.includes('TOP-M'), false);
  const { data } = storefrontOrderLookupResponseSchema.parse(JSON.parse(raw));
  assert.equal(data.items[0].variantId, TOP_M);
  assert.equal(data.items[0].variantTitle, 'M');
});

/* ------------------------------- EP-02 OB-3: what placement took (D-066) ------------------------------- */

test('each saved line records whether its stock was deducted: tracked true, untracked false', async () => {
  addSizedTop();
  const res = await order({ lines: [{ productId: TOP, variantId: TOP_M, qty: 1 }, { productId: TOP, variantId: TOP_FREE, qty: 4 }] });
  assert.equal(res.status, 201);
  const byVariant = new Map(orders[0].items.map((item: any) => [item.variantId, item.stockDeducted]));
  assert.equal(byVariant.get(TOP_M), true);
  assert.equal(byVariant.get(TOP_FREE), false);
});

test('the placement stock movement carries the id the order is saved with', async () => {
  const res = await order();
  assert.equal(res.status, 201);
  assert.equal(movements.length, 1);
  assert.ok(orders[0]._id, 'the order was saved with an id');
  assert.equal(String(movements[0].orderId), String(orders[0]._id));
});

test('when saving fails, only the deducted lines are given back, and the release movement names the same order id', async () => {
  addSizedTop();
  setCreateError(new Error('disk full'));
  const original = console.error;
  console.error = () => {};
  try {
    const res = await order({ lines: [{ productId: TOP, variantId: TOP_M, qty: 2 }, { productId: TOP, variantId: TOP_FREE, qty: 3 }] });
    assert.equal(res.status, 500);
  } finally {
    console.error = original;
  }
  assert.equal(units(TOP_M), 5);
  assert.equal(units(TOP_FREE), 0);
  assert.deepEqual(movements.map((m) => m.reason), ['storefront_order', 'storefront_order_released']);
  assert.ok(movements[0].orderId);
  assert.equal(String(movements[1].orderId), String(movements[0].orderId));
});

/* ------------------------------------------- EP-03 CB-5 ------------------------------------------- */

test('a placed order carries a token for this order and store; with no secret it carries none', async () => {
  process.env.ORDER_ACCESS_SECRET = 's'.repeat(40);
  try {
    const res = await order();
    const { data } = (await res.json()) as { data: { orderId: string; accessToken: string; createdAt: string } };
    const placedAt = Date.parse(data.createdAt);
    const { isValidOrderAccessToken } = await import('../src/lib/storefront/order-access');
    assert.equal(isValidOrderAccessToken(data.accessToken, data.orderId, STORE_ID, placedAt + 1000), true);
    assert.equal(isValidOrderAccessToken(data.accessToken, data.orderId, OTHER_STORE_ID, placedAt + 1000), false);
  } finally {
    delete process.env.ORDER_ACCESS_SECRET;
  }
  const without = (await (await order()).json()) as { data: { accessToken: unknown } };
  assert.equal(without.data.accessToken, null);
});

test('a separate WhatsApp number is stored in the one form, and a blank one is none', async () => {
  await order({ customer: { ...CUSTOMER, whatsapp: '0311 7654321' } });
  assert.equal(orders[0]!.customerWhatsapp, '+923117654321');
  assert.equal(orders[0]!.phone, '+923001234567');
  await order({ customer: { ...CUSTOMER, whatsapp: '' } });
  assert.equal(orders[1]!.customerWhatsapp, null);
  const res = await order({ customer: { ...CUSTOMER, whatsapp: 'nope' } });
  assert.equal(res.status, 400);
  assert.equal(((await res.json()) as { field: string }).field, 'customer.whatsapp');
});

/* ------------------------------ Sprint 8 (S8-B1, D-118): store tax on the order ------------------------------ */

const withTax = (rule: Record<string, unknown>): void => {
  setStoreRow(activeStore({ tax: rule }));
};
const GST17 = { enabled: true, ratePercent: 17, mode: 'exclusive', label: 'GST' };

test('S8-B1 tax off: the order keeps no tax fields, the answer says tax 0 and the total is what it always was', async () => {
  const res = await order();
  assert.equal(res.status, 201);
  const { data } = await res.json();
  assert.equal(data.taxAmount, 0);
  assert.equal(data.taxMode, null);
  assert.equal(data.taxLabel, null);
  assert.equal(data.total, 3250);
  for (const field of ['taxAmount', 'taxMode', 'taxRatePercent', 'taxLabel']) assert.equal(field in orders[0], false, field + ' is not stored for a store with tax off');
});

test('S8-B1 tax on and a stored rate that is off reads as no tax: an order of a store that switched tax off is not taxed', async () => {
  withTax({ enabled: false, ratePercent: 17, mode: 'exclusive', label: 'GST' });
  const { data } = await (await order()).json();
  assert.equal(data.taxAmount, 0);
  assert.equal(data.total, 3250);
  assert.equal('taxMode' in orders[0], false);
});

test('S8-B1 exclusive tax is added to the total and snapshotted on the order; delivery is not taxed and the commission base is untouched', async () => {
  withTax(GST17);
  const res = await order();
  assert.equal(res.status, 201);
  const { data } = await res.json();
  assert.equal(storefrontOrderCreatedResponseSchema.safeParse({ data }).success, true);
  // 2 x 1500 = 3000, 17% = 510, delivery 250 (below the threshold) is not taxed.
  assert.equal(data.subtotal, 3000);
  assert.equal(data.deliveryCharges, 250);
  assert.equal(data.taxAmount, 510);
  assert.equal(data.taxMode, 'exclusive');
  assert.equal(data.taxLabel, 'GST');
  assert.equal(data.total, 3000 + 510 + 250);
  const saved = orders[0];
  assert.equal(saved.taxAmount, 510);
  assert.equal(saved.taxMode, 'exclusive');
  assert.equal(saved.taxRatePercent, 17);
  assert.equal(saved.taxLabel, 'GST');
  assert.equal(saved.total, 3760);
  const { commissionBase } = await import('../src/lib/commission');
  assert.equal(commissionBase(saved as any), 3000, 'the commission base is subtotal minus discount: it never includes the tax (D-089)');
});

test('S8-B1 inclusive tax is extracted from the prices and the total does not change', async () => {
  withTax({ enabled: true, ratePercent: 17, mode: 'inclusive', label: 'Tax' });
  const { data } = await (await order()).json();
  assert.equal(data.taxAmount, 436, '3000 x 17 / 117 = 435.9');
  assert.equal(data.taxMode, 'inclusive');
  assert.equal(data.total, 3250, 'items plus delivery, as without tax');
  assert.equal(orders[0].total, 3250);
  assert.equal(orders[0].taxAmount, 436);
  assert.equal(orders[0].taxMode, 'inclusive');
});

test('S8-B1 delivery is never taxed: a free-delivery order is taxed on its items only', async () => {
  withTax({ enabled: true, ratePercent: 10, mode: 'exclusive', label: 'Tax' });
  const { data } = await (await order({ lines: [{ productId: SHIRT, qty: 4 }] })).json();
  assert.equal(data.deliveryCharges, 0);
  assert.equal(data.taxAmount, 600);
  assert.equal(data.total, 6600);
  const mug = await (await order({ lines: [{ productId: MUG, qty: 1 }] })).json();
  assert.equal(mug.data.deliveryCharges, 100);
  assert.equal(mug.data.taxAmount, 40, '10% of 400, not of 500');
  assert.equal(mug.data.total, 400 + 40 + 100);
});

test('S8-B1 a total, tax or rate sent by the client is ignored: the server calculation is the only source', async () => {
  withTax(GST17);
  const res = await order({ subtotal: 1, deliveryCharges: 0, total: 1, taxAmount: 0, taxMode: 'inclusive', taxRatePercent: 0, taxLabel: 'Nothing', tax: { enabled: false } });
  assert.equal(res.status, 201);
  const { data } = await res.json();
  assert.equal(data.total, 3760);
  assert.equal(data.taxAmount, 510);
  assert.equal(orders[0].total, 3760);
  assert.equal(orders[0].taxAmount, 510);
  assert.equal(orders[0].taxMode, 'exclusive');
  assert.equal(orders[0].taxRatePercent, 17);
  assert.equal(orders[0].taxLabel, 'GST');
});

test('S8-B1 the order keeps the tax it was placed with: a later change of the store tax does not rewrite it, and lookup shows the snapshot', async () => {
  withTax(GST17);
  const { data } = await (await order()).json();
  withTax({ enabled: true, ratePercent: 5, mode: 'inclusive', label: 'VAT' });
  const found = await (await lookup({ orderId: data.orderId, phone: CUSTOMER.phone })).json();
  assert.equal(storefrontOrderLookupResponseSchema.safeParse(found).success, true);
  assert.equal(found.data.taxAmount, 510);
  assert.equal(found.data.taxMode, 'exclusive');
  assert.equal(found.data.taxLabel, 'GST', 'the plain label the shopper saw; the theme adds "(included)" for an inclusive order');
  assert.equal(found.data.total, 3760);
  assert.equal(orders[0].taxAmount, 510);
});

test('S8-B1 an order from before tax (no tax fields) reads as tax 0 on lookup', async () => {
  const { data } = await (await order()).json();
  const found = await (await lookup({ orderId: data.orderId, phone: CUSTOMER.phone })).json();
  assert.equal(found.data.taxAmount, 0);
  assert.equal(found.data.taxMode, null);
  assert.equal(found.data.taxLabel, null);
  assert.equal(found.data.total, 3250);
});

test('S8-B1 a replay of the same key returns the same taxed order and does not tax it twice', async () => {
  withTax(GST17);
  const key = newKey();
  const first = await (await order({}, { 'idempotency-key': key })).json();
  const again = await order({}, { 'idempotency-key': key });
  assert.equal(again.headers.get('idempotent-replayed'), 'true');
  const second = await again.json();
  assert.equal(second.data.total, first.data.total);
  assert.equal(second.data.taxAmount, 510);
  assert.equal(orders.length, 1);
});
