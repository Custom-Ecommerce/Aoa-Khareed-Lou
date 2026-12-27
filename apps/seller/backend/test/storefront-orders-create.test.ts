// Storefront orders: create and idempotency. Split from test/storefront-orders.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/storefront-orders-world.ts.
import { STORE_ID, OTHER_STORE_ID, SHIRT, MUG, OrderModel, createPOST, orders, products, movements, reads, dupKeyError, VARIANT_OF, variant, CUSTOMER, newKey, post, order, stock, line } from './support/storefront-orders-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storefrontOrderCreatedResponseSchema } from '@/lib/contracts';

test('creates an order: server totals, stock taken, customer and key saved, contract-valid, uncached', async () => {
  const key = newKey();
  const res = await order({ customer: { ...CUSTOMER, city: 'Karachi' } }, { 'idempotency-key': key });
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('idempotent-replayed'), null);

  const body = await res.json();
  assert.equal(storefrontOrderCreatedResponseSchema.safeParse(body).success, true);
  // 2 x 1500 = 3000, below the 5000 threshold, store rate 250.
  assert.equal(body.data.subtotal, 3000);
  assert.equal(body.data.deliveryCharges, 250);
  assert.equal(body.data.total, 3250);
  assert.equal(body.data.status, 'pending');
  assert.equal(body.data.paymentMethod, 'cod');
  assert.match(body.data.orderId, /^ORD-[A-Z0-9]{8}$/);

  assert.equal(stock(SHIRT), 8);
  assert.equal(orders.length, 1);
  const saved = orders[0];
  assert.equal(String(saved.store), STORE_ID);
  assert.equal(saved.idempotencyKey, key);
  assert.equal(saved.customerName, 'Sara Khan');
  assert.equal(saved.phone, '+923001234567', 'phone is stored as E.164');
  assert.equal(saved.phoneKey, '+923001234567', 'Sprint 5 EP-10 (D-108): the normalized phone the customers are grouped by is stored with the order');
  assert.equal(saved.address, CUSTOMER.address);
  assert.equal(saved.city, 'Karachi');
  assert.equal(saved.paymentMethod, 'cod');
  assert.ok(saved.orderGroupId);
  assert.ok(saved.requestFingerprint);
  assert.deepEqual(saved.items, [line(SHIRT, 'Blue shirt', 1500, 2)]);
});

test('the Idempotency-Key header is accepted, and so is body.idempotencyKey', async () => {
  const viaBody = await order({ idempotencyKey: 'body-key-0001' }, {});
  assert.equal(viaBody.status, 201);
  assert.equal(orders[0].idempotencyKey, 'body-key-0001');

  const both = await order({ idempotencyKey: 'body-key-0002' }, { 'idempotency-key': 'header-key-0002' });
  assert.equal(both.status, 201);
  assert.equal(orders[1].idempotencyKey, 'header-key-0002', 'the header wins');
});

test('prices and totals sent by the client are ignored: the catalog decides', async () => {
  const res = await post(
    createPOST,
    STORE_ID,
    '/orders',
    {
      customer: CUSTOMER,
      lines: [{ productId: SHIRT, qty: 2, price: 1, unitPrice: 1, total: 1 }],
      subtotal: 1,
      deliveryCharges: 0,
      total: 1,
    },
    { 'idempotency-key': newKey() },
  );
  assert.equal(res.status, 201);
  const { data } = await res.json();
  assert.equal(data.total, 3250);
  assert.equal(orders[0].items[0].unitPrice, 1500);
  assert.equal(orders[0].total, 3250);
});

test('a price change between cart and checkout is honoured at checkout price', async () => {
  variant(SHIRT).price = 1700;
  const { data } = await (await order()).json();
  assert.equal(data.subtotal, 3400);
});

test('delivery: free at the threshold, product charge applies to a small order', async () => {
  // 4 x 1500 = 6000 >= 5000: free.
  const free = await (await order({ lines: [{ productId: SHIRT, qty: 4 }] })).json();
  assert.equal(free.data.deliveryCharges, 0);
  assert.equal(free.data.total, 6000);

  // A mug (own charge 100) alone: 400 + 100.
  const mug = await (await order({ lines: [{ productId: MUG, qty: 1 }] })).json();
  assert.equal(mug.data.deliveryCharges, 100);
  assert.equal(mug.data.total, 500);

  // Shirt (store rate 250) with a mug (100): one parcel pays the highest, 250.
  const mixed = await (await order({ lines: [{ productId: SHIRT, qty: 1 }, { productId: MUG, qty: 1 }] })).json();
  assert.equal(mixed.data.deliveryCharges, 250);
  assert.equal(mixed.data.total, 1900 + 250);
});

test('the same product on two lines is one line with the summed quantity', async () => {
  const res = await order({ lines: [{ productId: SHIRT, qty: 2 }, { productId: SHIRT.toUpperCase(), qty: 3 }] });
  assert.equal(res.status, 201);
  assert.deepEqual(orders[0].items, [line(SHIRT, 'Blue shirt', 1500, 5)]);
  assert.equal(stock(SHIRT), 5);
});

test('a stock movement records the sale', async () => {
  await order();
  assert.equal(movements.length, 1);
  assert.equal(movements[0].reason, 'storefront_order');
  assert.equal(movements[0].quantity, 8);
  assert.equal(movements[0].previousQuantity, 10);
  assert.equal(movements[0].delta, -2);
  assert.equal(movements[0].variantId, VARIANT_OF[SHIRT]);
  assert.equal(String(movements[0].store), STORE_ID);
});

test('taking the last units leaves the next shopper out of stock', async () => {
  const res = await order({ lines: [{ productId: MUG, qty: 3 }] });
  assert.equal(res.status, 201);
  assert.equal(stock(MUG), 0);
  assert.equal((await order({ lines: [{ productId: MUG, qty: 1 }] })).status, 409);
});

/* ---------------------------------------- idempotency ---------------------------------------- */

test('a retry with the same key returns the first order: 200, replay header, no new order, stock moved once', async () => {
  const key = newKey();
  const first = await order({}, { 'idempotency-key': key });
  const second = await order({}, { 'idempotency-key': key });
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.headers.get('idempotent-replayed'), 'true');

  const a = await first.json();
  const b = await second.json();
  assert.deepEqual(b, a);
  assert.equal(orders.length, 1);
  assert.equal(stock(SHIRT), 8);
});

test('a replay does not re-price: it returns the original total even after a price change', async () => {
  const key = newKey();
  const a = await (await order({}, { 'idempotency-key': key })).json();
  variant(SHIRT).price = 9999;
  const b = await (await order({}, { 'idempotency-key': key })).json();
  assert.equal(b.data.total, a.data.total);
});

test('a replay still works after the product sold out (no stock check on replay)', async () => {
  const key = newKey();
  await order({ lines: [{ productId: MUG, qty: 3 }] }, { 'idempotency-key': key });
  assert.equal(stock(MUG), 0);
  const again = await order({ lines: [{ productId: MUG, qty: 3 }] }, { 'idempotency-key': key });
  assert.equal(again.status, 200);
});

test('a key reused for a different order is 409 IDEMPOTENCY_CONFLICT and changes nothing', async () => {
  const key = newKey();
  await order({}, { 'idempotency-key': key });
  const res = await order({ lines: [{ productId: MUG, qty: 1 }] }, { 'idempotency-key': key });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error.code, 'IDEMPOTENCY_CONFLICT');
  assert.equal(orders.length, 1);
  assert.equal(stock(MUG), 3);
});

test('the key is scoped to the store: a key held by another store is not a replay here', async () => {
  const key = newKey();
  orders.push({ store: OTHER_STORE_ID, idempotencyKey: key, orderId: 'ORD-OTHER000', requestFingerprint: 'x' });
  const res = await order({}, { 'idempotency-key': key });
  assert.equal(res.status, 201);
  assert.equal(orders.length, 2);
});

test('two simultaneous submissions with one key save one order and take stock once', async () => {
  // Both requests read "no order yet" before either writes: the unique index has to decide.
  reads.staleOrderReads = 2;
  const key = newKey();
  const [a, b] = await Promise.all([order({}, { 'idempotency-key': key }), order({}, { 'idempotency-key': key })]);

  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  const [bodyA, bodyB] = [await a.json(), await b.json()];
  assert.equal(bodyA.data.orderId, bodyB.data.orderId);
  assert.equal(orders.length, 1);
  assert.equal(stock(SHIRT), 8, 'the losing request gave its units back');
});

test('BUG-S16-078: a double submit that takes the last units answers both with the saved order, never "out of stock"', async () => {
  reads.staleOrderReads = 2;
  products.get(SHIRT)!.variants[0].stockQuantity = 2;
  const key = newKey();
  const [a, b] = await Promise.all([order({}, { 'idempotency-key': key }), order({}, { 'idempotency-key': key })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal((await a.json()).data.orderId, (await b.json()).data.orderId);
  assert.equal(orders.length, 1);
  assert.equal(stock(SHIRT), 0);
  // Another shopper is still told the truth.
  assert.equal((await order({}, { 'idempotency-key': newKey() })).status, 409);
});

test('an order-id collision is retried with a fresh id', async () => {
  let first = true;
  const realCreate = OrderModel.create;
  OrderModel.create = async (doc: any) => {
    if (first) {
      first = false;
      throw dupKeyError({ store: 1, orderId: 1 });
    }
    return realCreate(doc);
  };
  const res = await order();
  assert.equal(res.status, 201);
  assert.equal(orders.length, 1);
  assert.equal(stock(SHIRT), 8, 'one collision does not take stock twice');
});
