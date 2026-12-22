import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Discount, Order, Product, StockMovement, Store } from '@/lib/services';
import { StorefrontHttpError, storefrontError } from '@/lib/storefront/errors';
import { parseCreateOrderRequest } from '../src/lib/storefront/order-request';
import { placeOrder } from '../src/lib/storefront/order-service';
import { resetRateLimits } from '../src/lib/storefront/rate-limit';
import type { ParsedOrderRequest } from '../src/lib/storefront/order-request';

// S12-B6 (D4): the order endpoint's optional "total the shopper was shown". Equal: the order is placed. Different: 409 PRICE_CHANGED with the new total, and NOTHING is
// created or moved. Missing: exactly as before. A sold-out product is still refused by the conditional stock write, whatever page the shopper came from.

const STORE = '65a000000000000000000011';
const PRODUCT = '65a0000000000000000000b1';
const VARIANT = '65a0000000000000000000e1';

type Any = Record<string, any>;
const OrderStub = Order as unknown as Any;
const ProductStub = Product as unknown as Any;
const MovementStub = StockMovement as unknown as Any;
const StoreStub = Store as unknown as Any;
const DiscountStub = Discount as unknown as Any;

const chain = (value: unknown): Any => {
  const query: Any = { select: () => query, lean: async () => value };
  return query;
};

const commerce = { id: STORE, deliveryRate: 250, freeDeliveryThreshold: 5000, codEnabled: true, cardEnabled: false };

let orders: Any[];
let movements: number;
let stock: number;
let price: number;
let stockWrites: number;
let restore: () => void;

let nextKey = 0;
const request = (fields: Partial<ParsedOrderRequest> = {}): ParsedOrderRequest => ({
  idempotencyKey: 'expected-total-key-' + (nextKey += 1),
  fingerprint: 'f' + nextKey,
  customer: { customerName: 'Sara', phone: '+923001234567', whatsapp: null, address: 'House 12, Street 4', city: 'Karachi', email: null, note: null },
  paymentMethod: 'cod',
  discountCode: null,
  lines: [{ productId: PRODUCT, variantId: VARIANT, qty: 1 }],
  ...fields,
});

beforeEach(() => {
  orders = [];
  movements = 0;
  stock = 10;
  price = 1000; // + 250 delivery = 1250
  stockWrites = 0;
  resetRateLimits();
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  const saved = {
    connect: (mongoose as Any).connect,
    oFindOne: OrderStub.findOne,
    oCreate: OrderStub.create,
    pFind: ProductStub.find,
    pUpdate: ProductStub.findOneAndUpdate,
    pExists: ProductStub.exists,
    mCreate: MovementStub.create,
    sFind: StoreStub.findById,
    dFindOne: DiscountStub.findOne,
  };
  (mongoose as Any).connect = async () => mongoose;
  DiscountStub.findOne = () => ({ lean: async () => null });
  OrderStub.findOne = (filter: Any) => ({ lean: async () => orders.find((o) => o.idempotencyKey === filter.idempotencyKey) ?? null });
  OrderStub.create = async (doc: Any) => {
    orders.push(doc);
    return doc;
  };
  ProductStub.find = () =>
    chain([{ _id: PRODUCT, isPublished: true, title: 'Shirt', slug: 'shirt', deliveryCharge: null, variants: [{ _id: VARIANT, title: 'Default', price, trackQuantity: true, stockQuantity: stock }] }]);
  // The conditional write: it only takes stock that is there (stockQuantity >= qty), as in the database.
  ProductStub.findOneAndUpdate = (filter: Any, update: Any) => {
    const wanted = filter.variants?.$elemMatch?.stockQuantity?.$gte ?? 0;
    if (stock < wanted) return chain(null);
    stockWrites += 1;
    stock += update.$inc['variants.$.stockQuantity'];
    return chain({ variants: [{ _id: VARIANT, stockQuantity: stock }] });
  };
  ProductStub.exists = async (filter: Any) => (filter.variants?.$elemMatch?.trackQuantity === false ? null : { _id: PRODUCT });
  MovementStub.create = async () => ((movements += 1), {});
  StoreStub.findById = () => chain({ _id: STORE, status: 'active', storefront: { deliveryRate: 250, freeDeliveryThreshold: 5000 }, paymentSettings: { codEnabled: true } });
  restore = () => {
    (mongoose as Any).connect = saved.connect;
    OrderStub.findOne = saved.oFindOne;
    OrderStub.create = saved.oCreate;
    ProductStub.find = saved.pFind;
    ProductStub.findOneAndUpdate = saved.pUpdate;
    ProductStub.exists = saved.pExists;
    MovementStub.create = saved.mCreate;
    StoreStub.findById = saved.sFind;
    DiscountStub.findOne = saved.dFindOne;
  };
});

afterEach(() => restore());

const refusalOf = async (work: Promise<unknown>): Promise<StorefrontHttpError> => {
  const err = await work.then(() => null, (caught: unknown) => caught);
  assert.ok(err instanceof StorefrontHttpError, 'expected a refusal');
  return err;
};

const body = (extra: Record<string, unknown> = {}) => ({
  customer: { customerName: 'Sara Khan', phone: '03001234567', address: 'House 12, Street 4', city: 'Karachi' },
  lines: [{ productId: PRODUCT, variantId: VARIANT, qty: 1 }],
  ...extra,
});

/* ------------------------------------------- the check ------------------------------------------- */

test('the shown total equals the server total: the order is placed as always', async () => {
  const { order, replayed } = await placeOrder(STORE, commerce, request({ expectedTotal: 1250 }));
  assert.equal(replayed, false);
  assert.equal(order.total, 1250);
  assert.equal(orders.length, 1);
  assert.equal(stock, 9);
  assert.equal(movements, 1);
});

test('the shown total is not the server total: 409 PRICE_CHANGED with the new total, and nothing is created or moved', async () => {
  price = 1200; // the seller raised the price after the shopper was shown 1250
  const err = await refusalOf(placeOrder(STORE, commerce, request({ expectedTotal: 1250 })));
  assert.equal(err.status, 409);
  assert.equal(err.code, 'PRICE_CHANGED');
  assert.equal(err.extra.total, 1450);
  assert.equal(err.extra.expectedTotal, 1250);
  assert.equal(orders.length, 0, 'no order');
  assert.equal(stock, 10, 'no stock change');
  assert.equal(stockWrites, 0, 'the stock was not even touched');
  assert.equal(movements, 0, 'no stock movement');
});

test('a lower price is refused the same way (the shopper confirms what they pay, in either direction)', async () => {
  price = 800;
  const err = await refusalOf(placeOrder(STORE, commerce, request({ expectedTotal: 1250 })));
  assert.equal(err.code, 'PRICE_CHANGED');
  assert.equal(err.extra.total, 1050);
  assert.equal(orders.length, 0);
});

test('the field is missing (API v1, POS, older pages): behaviour is exactly as before, whatever the price', async () => {
  price = 1200;
  const { order } = await placeOrder(STORE, commerce, request());
  assert.equal(order.total, 1450);
  const explicitNull = await placeOrder(STORE, commerce, request({ expectedTotal: null }));
  assert.equal(explicitNull.order.total, 1450);
  assert.equal(orders.length, 2);
});

test('a retry of an order that was already placed returns it, even if the price has changed since (a retry is not a new order)', async () => {
  const first = request({ expectedTotal: 1250 });
  await placeOrder(STORE, commerce, first);
  price = 1200;
  const again = await placeOrder(STORE, commerce, { ...first });
  assert.equal(again.replayed, true);
  assert.equal(orders.length, 1);
  assert.equal(stock, 9, 'stock was taken once');
});

test('the 409 reaches the shopper as { error: { code, message }, total, expectedTotal } with no caching', async () => {
  price = 1200;
  const err = await refusalOf(placeOrder(STORE, commerce, request({ expectedTotal: 1250 })));
  const response = storefrontError(err);
  assert.equal(response.status, 409);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { error: { code: 'PRICE_CHANGED', message: 'The price changed, please check your order.' }, total: 1450, expectedTotal: 1250 });
});

/* ------------------------------------------- the request ------------------------------------------- */

test('the request carries the shown total, and it is not part of what the order is (the fingerprint)', () => {
  const withTotal = parseCreateOrderRequest(body({ expectedTotal: 1250 }), 'idem-key-12345');
  const without = parseCreateOrderRequest(body(), 'idem-key-12345');
  assert.equal(withTotal.expectedTotal, 1250);
  assert.equal(without.expectedTotal, null);
  assert.equal(withTotal.fingerprint, without.fingerprint);
});

test('a total that is not whole rupees is a 400 naming the field; a price in the body is still ignored', () => {
  for (const bad of [-1, 12.5, '1250', null]) {
    let refusal: unknown = null;
    try {
      parseCreateOrderRequest(body({ expectedTotal: bad }), 'idem-key-12345');
    } catch (caught) {
      refusal = caught;
    }
    assert.ok(refusal instanceof StorefrontHttpError, String(bad));
    assert.equal(refusal.status, 400);
    assert.equal(refusal.extra.field, 'expectedTotal');
  }
  const stripped = parseCreateOrderRequest(body({ total: 1, subtotal: 1, lines: [{ productId: PRODUCT, variantId: VARIANT, qty: 1, price: 1 }] }), 'idem-key-12345');
  assert.equal(stripped.expectedTotal, null, 'only expectedTotal is read; `total` is not a field');
});

/* ------------------------------------------- sold out ------------------------------------------- */

test('a sold-out product cannot be bought from a page that still showed it: the conditional write refuses, and no order exists', async () => {
  stock = 0; // sold out after the page was cached
  const err = await refusalOf(placeOrder(STORE, commerce, request({ expectedTotal: 1250 })));
  assert.equal(err.status, 409);
  assert.equal(err.code, 'OUT_OF_STOCK');
  assert.equal(orders.length, 0);
  assert.equal(stock, 0, 'stock never goes below zero');
  const noTotal = await refusalOf(placeOrder(STORE, commerce, request()));
  assert.equal(noTotal.code, 'OUT_OF_STOCK');
});

test('two shoppers on the last unit: one order, one refusal, stock ends at zero', async () => {
  stock = 1;
  const results = await Promise.allSettled([placeOrder(STORE, commerce, request({ expectedTotal: 1250 })), placeOrder(STORE, commerce, request({ expectedTotal: 1250 }))]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  const lost = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')!;
  assert.equal((lost.reason as StorefrontHttpError).code, 'OUT_OF_STOCK');
  assert.equal(orders.length, 1);
  assert.equal(stock, 0);
});
