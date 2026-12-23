// Storefront orders: stock, bad products and validation. Split from test/storefront-orders.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/storefront-orders-world.ts.
import { STORE_ID, SHIRT, MUG, DRAFT, FOREIGN, DEMO, TRASHED, GHOST, createPOST, setStoreRow, products, orders, reads, setCreateError, activeStore, variant, CUSTOMER, newKey, post, order, lookup, stock } from './support/storefront-orders-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';

/* ------------------------------------------ stock ------------------------------------------ */

test('asking for more than is available is 409 OUT_OF_STOCK with the product, and nothing changes', async () => {
  const res = await order({ lines: [{ productId: MUG, qty: 4 }] });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.error.code, 'OUT_OF_STOCK');
  assert.equal(body.productId, MUG);
  assert.equal(orders.length, 0);
  assert.equal(stock(MUG), 3);
});

test('the first problem line is the one reported', async () => {
  const res = await order({ lines: [{ productId: SHIRT, qty: 1 }, { productId: MUG, qty: 50 }] });
  assert.equal((await res.json()).productId, MUG);
  assert.equal(stock(SHIRT), 10);
});

test('losing a stock race on a later line gives back the lines already taken', async () => {
  // The pre-check passes, then someone else buys every mug before this order reserves them.
  reads.afterProductFind = () => {
    variant(MUG).stockQuantity = 0;
  };
  const res = await order({ lines: [{ productId: SHIRT, qty: 2 }, { productId: MUG, qty: 1 }] });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).productId, MUG);
  assert.equal(stock(SHIRT), 10, 'the shirts reserved first were released');
  assert.equal(orders.length, 0);
});

test('stock is never taken twice for one order, and never goes negative under contention', async () => {
  // Five shoppers, each wants 2 of the 3 mugs: exactly one can win.
  const results = await Promise.all(
    [1, 2, 3, 4, 5].map(() => order({ lines: [{ productId: MUG, qty: 2 }] }, { 'idempotency-key': newKey() })),
  );
  const statuses = results.map((r) => r.status).sort();
  assert.equal(statuses.filter((s) => s === 201).length, 1);
  assert.equal(statuses.filter((s) => s === 409).length, 4);
  assert.equal(stock(MUG), 1);
  assert.equal(orders.length, 1);
});

test('if saving the order fails, the stock is given back and the client gets a 500', async () => {
  setCreateError(new Error('disk full'));
  const original = console.error;
  console.error = () => {};
  try {
    const res = await order();
    assert.equal(res.status, 500);
    assert.equal((await res.json()).error.code, 'INTERNAL_ERROR');
  } finally {
    console.error = original;
  }
  assert.equal(stock(SHIRT), 10);
  assert.equal(orders.length, 0);
});

/* ---------------------------------------- bad products ---------------------------------------- */

test('a draft, an unedited demo and a trashed product are 422 PRODUCT_UNAVAILABLE, and no stock moves (D-037)', async () => {
  for (const productId of [DRAFT, DEMO, TRASHED]) {
    const res = await order({ lines: [{ productId: SHIRT, qty: 1 }, { productId, qty: 1 }] });
    assert.equal(res.status, 422, productId);
    const body = await res.json();
    assert.equal(body.error.code, 'PRODUCT_UNAVAILABLE');
    assert.equal(body.productId, productId);
  }
  assert.equal(orders.length, 0);
  assert.equal(variant(SHIRT).stockQuantity, 10);
});

test('a product trashed after the order was priced is refused at the stock write, and earlier lines are given back', async () => {
  reads.afterProductFind = () => {
    products.get(MUG)!.deletedAt = new Date();
  };
  const res = await order({ lines: [{ productId: SHIRT, qty: 1 }, { productId: MUG, qty: 1 }] });
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error.code, 'PRODUCT_UNAVAILABLE');
  assert.equal(orders.length, 0);
  assert.equal(variant(SHIRT).stockQuantity, 10);
});

test('an order keeps its own snapshot after the product is gone from the catalog', async () => {
  assert.equal((await order({ lines: [{ productId: SHIRT, qty: 1 }] })).status, 201);
  products.delete(SHIRT);
  const item = orders[0].items[0];
  assert.equal(item.productTitle, 'Blue shirt');
  assert.equal(item.variantTitle, 'Default');
  assert.equal(item.unitPrice, 1500);
  assert.equal(item.quantity, 1);
});

test('an unknown, foreign, or malformed product id is 422 UNKNOWN_PRODUCT', async () => {
  for (const productId of [GHOST, FOREIGN, 'not-an-object-id']) {
    const res = await order({ lines: [{ productId, qty: 1 }] });
    assert.equal(res.status, 422, productId);
    const body = await res.json();
    assert.equal(body.error.code, 'UNKNOWN_PRODUCT');
    assert.equal(body.productId, productId);
  }
  assert.equal(orders.length, 0);
});

/* ------------------------------------------ validation ------------------------------------------ */

test('an empty cart is 400 EMPTY_ORDER', async () => {
  const res = await order({ lines: [] });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'EMPTY_ORDER');
});

test('a bad quantity is 400 INVALID_QUANTITY with the product', async () => {
  for (const qty of [0, -1, 1.5, 100]) {
    const res = await order({ lines: [{ productId: SHIRT, qty }] });
    assert.equal(res.status, 400, String(qty));
    const body = await res.json();
    assert.equal(body.error.code, 'INVALID_QUANTITY');
    assert.equal(body.productId, SHIRT);
  }
  // Two lines that are each fine but add up past the cap.
  const merged = await order({ lines: [{ productId: SHIRT, qty: 60 }, { productId: SHIRT, qty: 60 }] });
  assert.equal(merged.status, 400);
  assert.equal((await merged.json()).error.code, 'INVALID_QUANTITY');
});

test('an Idempotency-Key is required and must be well formed', async () => {
  const missing = await order({}, {});
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).error.code, 'INVALID_REQUEST');
  for (const bad of ['short', 'has space in it!', 'x'.repeat(129)]) {
    assert.equal((await order({}, { 'idempotency-key': bad })).status, 400, bad);
  }
});

test('customer details are validated: phone, name, address', async () => {
  const cases: Array<Record<string, any>> = [
    { ...CUSTOMER, phone: '12345' },
    { ...CUSTOMER, phone: '+14155550123' },
    { ...CUSTOMER, customerName: 'A' },
    { ...CUSTOMER, address: 'short' },
  ];
  for (const customer of cases) {
    const res = await order({ customer });
    assert.equal(res.status, 400, JSON.stringify(customer));
    assert.equal((await res.json()).error.code, 'INVALID_REQUEST');
  }
  assert.equal(orders.length, 0);
});

test('every Pakistani phone format is stored as E.164', async () => {
  for (const phone of ['03001234567', '3001234567', '+92 300 1234567', '0092-300-1234567']) {
    await order({ customer: { ...CUSTOMER, phone } });
  }
  assert.deepEqual([...new Set(orders.map((o) => o.phone))], ['+923001234567']);
  assert.deepEqual([...new Set(orders.map((o) => o.phoneKey))], ['+923001234567'], 'one phoneKey for every spelling');
});

test('every refused customer field is a 400 that names the field, with the UI bypassed', async () => {
  const cases: Array<[Record<string, unknown>, string]> = [
    [{ customerName: '' }, 'customer.customerName'],
    [{ customerName: 'x'.repeat(81) }, 'customer.customerName'],
    [{ phone: '12345' }, 'customer.phone'],
    [{ phone: { $gt: '' } }, 'customer.phone'],
    [{ address: 'short' }, 'customer.address'],
    [{ address: 'x'.repeat(301) }, 'customer.address'],
    [{ city: '' }, 'customer.city'],
    [{ city: null }, 'customer.city'],
    [{ city: undefined }, 'customer.city'],
    [{ city: 'x'.repeat(61) }, 'customer.city'],
    [{ email: 'not-an-email' }, 'customer.email'],
    [{ note: 'x'.repeat(501) }, 'customer.note'],
  ];
  for (const [change, field] of cases) {
    const res = await order({ customer: { ...CUSTOMER, ...change } });
    assert.equal(res.status, 400, field);
    const body = (await res.json()) as { error: { code: string; message: string }; field: string };
    assert.equal(body.error.code, 'INVALID_REQUEST', field);
    assert.equal(body.field, field);
    assert.ok(body.error.message.startsWith(field + ': '), body.error.message);
  }
  assert.equal(orders.length, 0, 'nothing refused is saved');
});

test('Urdu digits, spaces and dashes are stored as the one format, and the same number finds the order', async () => {
  const urdu = (digits: string) => digits.replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d)));
  for (const phone of [urdu('03001234567'), urdu('0300-1234567'), '+' + urdu('92 300 1234567')]) {
    const res = await order({ customer: { ...CUSTOMER, phone } });
    assert.equal(res.status, 201, phone);
    const { data } = (await res.json()) as { data: { orderId: string } };
    assert.equal((await lookup({ orderId: data.orderId, phone })).status, 200, phone);
  }
  assert.deepEqual([...new Set(orders.map((o) => o.phone))], ['+923001234567']);
});

test('script-like text is stored as text and comes back only as JSON text', async () => {
  const script = '<script>alert(1)</script>';
  const res = await order({ customer: { ...CUSTOMER, customerName: script, address: '<img src=x onerror=alert(1)> House 5', city: script, note: script } });
  assert.equal(res.status, 201);
  assert.equal((await res.clone().text()).includes('<script'), false, 'the created answer carries no customer text');

  const saved = orders[0]!;
  assert.equal(saved.customerName, script);
  assert.equal(saved.address, '<img src=x onerror=alert(1)> House 5');
  assert.equal(saved.city, script);
  assert.equal(saved.customerNote, script);

  const { data } = (await res.json()) as { data: { orderId: string } };
  const found = await lookup({ orderId: data.orderId, phone: CUSTOMER.phone });
  assert.match(found.headers.get('content-type') ?? '', /application\/json/);
  assert.equal(((await found.json()) as { data: { customerName: string } }).data.customerName, script);
});

test('a refusal never repeats what was sent', async () => {
  const script = '<script>alert(1)</script>';
  for (const change of [{ phone: script }, { email: script }, { customerName: script.repeat(10) }]) {
    const text = await (await order({ customer: { ...CUSTOMER, ...change } })).text();
    assert.equal(text.includes('<script'), false, text);
  }
});

test('optional email and note are stored, separate from the seller notes, and blank reads as none', async () => {
  await order({ customer: { ...CUSTOMER, email: ' Sara@Example.PK ', note: 'Ring the bell' } });
  const saved = orders[0]!;
  assert.equal(saved.customerEmail, 'sara@example.pk');
  assert.equal(saved.customerNote, 'Ring the bell');
  assert.equal(saved.notes, undefined, 'the seller\'s internal notes are not written by checkout');

  await order({ customer: { ...CUSTOMER, email: '', note: '  ' } });
  assert.equal(orders[1]!.customerEmail, null);
  assert.equal(orders[1]!.customerNote, null);
});

test('prices in an order body are ignored, wherever they are put', async () => {
  const res = await order({ lines: [{ productId: SHIRT, qty: 1, unitPrice: 1, price: 1 }], subtotal: 1, total: 1, discount: 9999 });
  assert.equal(res.status, 201);
  const saved = orders[0]! as Record<string, any>;
  assert.equal(saved.items[0].unitPrice > 1, true);
  assert.equal(saved.total > 1, true);
});

test('an empty order and a bad quantity name their field too', async () => {
  const empty = (await (await order({ lines: [] })).json()) as { error: { code: string }; field: string };
  assert.equal(empty.error.code, 'EMPTY_ORDER');
  assert.equal(empty.field, 'lines');
  const bad = (await (await order({ lines: [{ productId: SHIRT, qty: 0 }] })).json()) as { error: { code: string }; field: string };
  assert.equal(bad.error.code, 'INVALID_QUANTITY');
  assert.equal(bad.field, 'lines.0.qty');
});

test('a retry with the same key and the same email and note is the same order; a changed note is not', async () => {
  const key = newKey();
  const customer = { ...CUSTOMER, email: 'sara@example.pk', note: 'Ring the bell' };
  assert.equal((await order({ customer }, { 'idempotency-key': key })).status, 201);
  assert.equal((await order({ customer }, { 'idempotency-key': key })).status, 200);
  assert.equal((await order({ customer: { ...customer, note: 'Leave at the gate' } }, { 'idempotency-key': key })).status, 409);
  assert.equal(orders.length, 1);
});

test('a malformed or oversized body is 400, never 500', async () => {
  const notJson = await post(createPOST, STORE_ID, '/orders', '{nope', { 'idempotency-key': newKey() });
  assert.equal(notJson.status, 400);
  const empty = await post(createPOST, STORE_ID, '/orders', '', { 'idempotency-key': newKey() });
  assert.equal(empty.status, 400);
  const wrongShape = await post(createPOST, STORE_ID, '/orders', { hello: 'world' }, { 'idempotency-key': newKey() });
  assert.equal(wrongShape.status, 400);
  const huge = await post(createPOST, STORE_ID, '/orders', { customer: CUSTOMER, lines: [], pad: 'x'.repeat(40_000) }, { 'idempotency-key': newKey() });
  assert.equal(huge.status, 400);
});

test('card payment is refused, and so is cash on delivery when the store turned it off', async () => {
  const card = await order({ paymentMethod: 'card' });
  assert.equal(card.status, 422, 'Sprint 4 EP-04.US03: 422');
  assert.equal((await card.json()).error.code, 'PAYMENT_METHOD_UNAVAILABLE');

  setStoreRow(activeStore({}, { codEnabled: false }));
  const cod = await order();
  assert.equal(cod.status, 422);
  assert.equal((await cod.json()).error.code, 'PAYMENT_METHOD_UNAVAILABLE');
  assert.equal(orders.length, 0);
  assert.equal(stock(SHIRT), 10);
});
