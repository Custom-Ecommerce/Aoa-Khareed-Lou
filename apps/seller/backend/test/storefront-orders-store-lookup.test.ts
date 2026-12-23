// Storefront orders: the store and the order lookup. Split from test/storefront-orders.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/storefront-orders-world.ts.
import { STORE_ID, OTHER_STORE_ID, SHIRT, GHOST, setStoreRow, orders, setConnectFails, simulateOutage, activeStore, VARIANT_OF, CUSTOMER, newKey, order, lookup, stock, placed } from './support/storefront-orders-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storefrontOrderLookupResponseSchema } from '@/lib/contracts';

/* ------------------------------------------- the store ------------------------------------------- */

test('a malformed or unknown store is 404 STORE_NOT_FOUND', async () => {
  assert.equal((await order({}, { 'idempotency-key': newKey() }, 'nope')).status, 404);
  setStoreRow(null);
  const res = await order();
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'STORE_NOT_FOUND');
});

test('a store that is not active takes no orders', async () => {
  setStoreRow({ ...activeStore(), status: 'pending' });
  const res = await order();
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.error.code, 'STORE_NOT_ACTIVE');
  assert.equal(body.status, 'pending');
  assert.equal(stock(SHIRT), 10);
});

test('a database outage is 503', async () => {
  simulateOutage();
  setConnectFails(true);
  assert.equal((await order()).status, 503);
});

test('creating orders is rate limited per client, with Retry-After', async () => {
  const headers = () => ({ 'idempotency-key': newKey(), 'x-forwarded-for': '203.0.113.9' });
  let last: Response | null = null;
  for (let i = 0; i < 21; i += 1) last = await order({ lines: [{ productId: GHOST, qty: 1 }] }, headers());
  assert.equal(last!.status, 429);
  assert.equal((await last!.json()).error.code, 'RATE_LIMITED');
  assert.ok(Number(last!.headers.get('retry-after')) >= 1);

  // A different client is not affected.
  const other = await order({}, { 'idempotency-key': newKey(), 'x-forwarded-for': '198.51.100.7' });
  assert.equal(other.status, 201);
});

test('lookup returns the order for the right order id and phone, in any phone format', async () => {
  const orderId = await placed({ customer: { ...CUSTOMER, city: 'Lahore' } });
  for (const phone of ['03001234567', '+923001234567', '0300-1234567', '923001234567']) {
    const res = await lookup({ orderId, phone });
    assert.equal(res.status, 200, phone);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = await res.json();
    assert.equal(storefrontOrderLookupResponseSchema.safeParse(body).success, true);
    assert.equal(body.data.orderId, orderId);
    assert.equal(body.data.status, 'pending');
    assert.equal(body.data.total, 3250);
    assert.equal(body.data.customerName, 'Sara Khan');
    assert.equal(body.data.city, 'Lahore');
    assert.deepEqual(body.data.items, [
      { productId: SHIRT, variantId: VARIANT_OF[SHIRT], title: 'Blue shirt', variantTitle: 'Default', unitPrice: 1500, qty: 2, lineTotal: 3000 },
    ]);
  }
});

test('lookup exposes no internal fields', async () => {
  const orderId = await placed();
  const text = JSON.stringify(await (await lookup({ orderId, phone: '03001234567' })).json());
  for (const hidden of ['idempotencyKey', 'requestFingerprint', 'orderGroupId', 'store', '_id', STORE_ID]) {
    assert.equal(text.includes(hidden), false, hidden);
  }
});

test('lookup tolerates a lowercase order id and a missing prefix', async () => {
  const orderId = await placed();
  assert.equal((await lookup({ orderId: orderId.toLowerCase(), phone: '03001234567' })).status, 200);
  assert.equal((await lookup({ orderId: orderId.replace('ORD-', ''), phone: '03001234567' })).status, 200);
});

test('a wrong phone, an unknown order, and another store all give the same 404', async () => {
  const orderId = await placed();
  const wrongPhone = await lookup({ orderId, phone: '03009999999' });
  const unknown = await lookup({ orderId: 'ORD-ZZZZZZZZ', phone: '03001234567' });
  assert.equal(wrongPhone.status, 404);
  assert.equal(unknown.status, 404);
  const a = await wrongPhone.json();
  const b = await unknown.json();
  assert.deepEqual(a, b);
  assert.equal(a.error.code, 'ORDER_NOT_FOUND');

  // The same order id asked of another store.
  setStoreRow({ ...activeStore(), _id: OTHER_STORE_ID });
  const foreign = await lookup({ orderId, phone: '03001234567' }, {}, OTHER_STORE_ID);
  assert.equal(foreign.status, 404);
  assert.deepEqual(await foreign.json(), a);
});

test('an older order with a local-format phone can still be tracked', async () => {
  orders.push({
    store: STORE_ID,
    orderId: 'ORD-LEGACY01',
    status: 'dispatched',
    phone: '0300-1234567',
    customerName: 'Old Customer',
    address: 'Somewhere in town',
    items: [{ productId: 'p9', variantId: 'v9', productTitle: 'Old thing', variantTitle: 'Default', unitPrice: 500, quantity: 1 }],
    subtotal: 500,
    deliveryCharges: 0,
    total: 500,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  });
  const res = await lookup({ orderId: 'ORD-LEGACY01', phone: '03001234567' });
  assert.equal(res.status, 200);
  const { data } = await res.json();
  assert.equal(data.status, 'dispatched');
  assert.equal(data.paymentMethod, 'cod');
  assert.equal(data.phone, '+923001234567');
  assert.equal(data.city, null);
});

test('an order with no stored phone can never be matched', async () => {
  orders.push({ store: STORE_ID, orderId: 'ORD-NOPHONE1', status: 'pending', items: [], total: 0 });
  assert.equal((await lookup({ orderId: 'ORD-NOPHONE1', phone: '03001234567' })).status, 404);
});

test('lookup validates its body: malformed phone and missing fields are 400', async () => {
  assert.equal((await lookup({ orderId: 'ORD-AAAAAAAA', phone: 'abc' })).status, 400);
  assert.equal((await lookup({ orderId: '', phone: '03001234567' })).status, 400);
  assert.equal((await lookup({ phone: '03001234567' })).status, 400);
  assert.equal((await lookup('{nope')).status, 400);
});

test('lookup is rate limited, so order ids cannot be walked', async () => {
  const headers = { 'x-forwarded-for': '203.0.113.50' };
  let last: Response | null = null;
  for (let i = 0; i < 11; i += 1) last = await lookup({ orderId: 'ORD-AAAAAAA' + (i % 10), phone: '03001234567' }, headers);
  assert.equal(last!.status, 429);
  assert.equal((await last!.json()).error.code, 'RATE_LIMITED');
  assert.ok(last!.headers.get('retry-after'));
});

test('lookup follows the store rules: malformed id 404, inactive 403, outage 503', async () => {
  assert.equal((await lookup({ orderId: 'ORD-AAAAAAAA', phone: '03001234567' }, {}, 'nope')).status, 404);
  setStoreRow({ ...activeStore(), status: 'archived' });
  assert.equal((await lookup({ orderId: 'ORD-AAAAAAAA', phone: '03001234567' })).status, 403);
  setStoreRow(activeStore());
  simulateOutage();
  setConnectFails(true);
  assert.equal((await lookup({ orderId: 'ORD-AAAAAAAA', phone: '03001234567' })).status, 503);
});
