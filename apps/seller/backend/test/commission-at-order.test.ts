import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { AuditLog, CommissionEntry, Discount, Order, PlatformSettingsModel, Product, Return, StockMovement, Store } from '@/lib/services';
import { commissionAtPlacement, commissionPercentInForce, recordCardEntries, recordCodCommission, reverseForReturn, reverseLedgerForOrder, type LedgerOrder } from '@/lib/commission';
import { backfillCommission } from '@/lib/commission-backfill';
import { toOrderCreatedDto, toOrderDto, type OrderRow } from '@/lib/storefront/order-dto';
import { placeOrder } from '../src/lib/storefront/order-service';
import type { ParsedOrderRequest } from '../src/lib/storefront/order-request';

// Sprint 17 B2 (D-144, decision 26): the commission percent is fixed on the order when it is placed. Later changes of the platform or the store percent
// never change that order; an order without the field (every order from before) keeps the old rule, the percent in force when the cash is collected.
// Models are stubbed in memory; no database.

const STORE = '65a000000000000000000011';
const PRODUCT = '65a0000000000000000000b1';
const VARIANT = '65a0000000000000000000e1';
const RETURN = '65a0000000000000000e0001';

type Any = Record<string, any>;
const stub = (model: unknown): Any => model as Any;

let entries: Any[];
let orders: Any[];
let store: Any;
let defaultRate: number;
let codRate: number;
let settingsFail: boolean;
let settingsReads: number;
let price: number;
let undo: Array<() => void>;

function patch(target: Any, key: string, value: unknown): void {
  const own = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { value, configurable: true, writable: true });
  undo.push(() => {
    if (own) Object.defineProperty(target, key, own);
    else delete target[key];
  });
}

const chain = (value: () => unknown): Any => {
  const query: Any = { select: () => query, sort: () => query, limit: () => query, lean: async () => value() };
  return query;
};

beforeEach(() => {
  undo = [];
  entries = [];
  orders = [];
  store = {};
  defaultRate = 4;
  codRate = 5;
  settingsFail = false;
  settingsReads = 0;
  price = 6499;
  patch(mongoose.connection as unknown as Any, 'readyState', 1);
  patch(mongoose as unknown as Any, 'connect', async () => mongoose);
  patch(stub(PlatformSettingsModel), 'findOne', () =>
    chain(() => {
      settingsReads += 1;
      if (settingsFail) throw new Error('read failed: mongodb://user:password@host/db');
      return { defaultCommissionRate: defaultRate, codCommissionPercent: codRate };
    }),
  );
  patch(stub(Store), 'findById', () => chain(() => ({ _id: STORE, ...store })));
  patch(stub(Discount), 'findOne', () => chain(() => null));
  patch(stub(AuditLog), 'create', async () => ({ _id: RETURN }));
  patch(stub(Return), 'find', () => chain(() => []));
  patch(stub(Order), 'findOne', (filter: Any) => chain(() => orders.find((o) => filter.idempotencyKey !== undefined && o.idempotencyKey === filter.idempotencyKey) ?? null));
  patch(stub(Order), 'create', async (doc: Any) => {
    orders.push(doc);
    return doc;
  });
  patch(stub(Product), 'find', () =>
    chain(() => [{ _id: PRODUCT, isPublished: true, title: 'Shirt', slug: 'shirt', deliveryCharge: null, variants: [{ _id: VARIANT, title: 'Default', price, trackQuantity: true, stockQuantity: 50 }] }]),
  );
  patch(stub(Product), 'findOneAndUpdate', () => chain(() => ({ variants: [{ _id: VARIANT, stockQuantity: 49 }] })));
  patch(stub(Product), 'exists', async () => ({ _id: PRODUCT }));
  patch(stub(StockMovement), 'create', async () => ({}));
  patch(stub(CommissionEntry), 'create', async (doc: Any) => {
    if (entries.some((e) => String(e.order) === String(doc.order) && e.type === doc.type && e.reversesType === doc.reversesType && String(e.returnId) === String(doc.returnId))) {
      throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    }
    entries.push({ ...doc });
    return doc;
  });
  const match = (e: Any, f: Any) => String(e.order) === String(f.order) && (typeof f.type === 'string' ? e.type === f.type : f.type?.$ne === undefined || e.type !== f.type.$ne) && (f.reversesType === undefined || e.reversesType === f.reversesType);
  patch(stub(CommissionEntry), 'find', (filter: Any) => chain(() => entries.filter((e) => match(e, filter))));
  patch(stub(CommissionEntry), 'findOne', (filter: Any) => chain(() => entries.find((e) => match(e, filter)) ?? null));
});

afterEach(() => {
  for (const back of undo.reverse()) back();
});

let nextKey = 0;
const commerce = { id: STORE, deliveryRate: 250, freeDeliveryThreshold: 50000, codEnabled: true, cardEnabled: true };
const request = (fields: Partial<ParsedOrderRequest> = {}): ParsedOrderRequest => ({
  idempotencyKey: 'commission-at-order-' + (nextKey += 1),
  fingerprint: 'f' + nextKey,
  customer: { customerName: 'Sara', phone: '+923001234567', whatsapp: null, address: 'House 12, Street 4', city: 'Karachi', email: null, note: null },
  paymentMethod: 'cod',
  discountCode: null,
  lines: [{ productId: PRODUCT, variantId: VARIANT, qty: 1 }],
  ...fields,
});
const place = async (fields: Partial<ParsedOrderRequest> = {}): Promise<Any> => (await placeOrder(STORE, commerce, request(fields))).order as unknown as Any;
/** The order as it is once the parcel is delivered and the cash collected (or the card paid). */
const collected = (order: Any): LedgerOrder => ({ ...order, status: 'delivered', paymentStatus: order.paymentMethod === 'card' ? 'paid' : 'collected' }) as unknown as LedgerOrder;
const commissionOf = (order: Any): Any => entries.find((e) => String(e.order) === String(order._id) && (e.type === 'cod_commission' || e.type === 'card_commission'))!;
const old = (extra: Any = {}): LedgerOrder => ({ _id: '65a0000000000000000a0001', store: STORE, paymentMethod: 'cod', status: 'delivered', paymentStatus: 'collected', subtotal: 2000, discountAmount: 0, total: 2250, ...extra }) as LedgerOrder;

test('placing an order stores the percent in force and where it came from', async () => {
  const order = await place();
  assert.deepEqual([order.commissionPercentAtOrder, order.commissionPercentSource], [5, 'platform']);
});

test('the platform percent changes after the order: this order keeps its percent, the next one gets the new percent', async () => {
  const first = await place();
  codRate = 8;
  const second = await place();
  assert.equal(await recordCodCommission(collected(first)), 'created');
  assert.equal(await recordCodCommission(collected(second)), 'created');
  assert.deepEqual([commissionOf(first).rate, commissionOf(first).balanceEffect], [5, -325]);
  assert.deepEqual([commissionOf(second).rate, commissionOf(second).balanceEffect], [8, -520]); // 519.92
});

test('an order placed at 0 percent stays at 0, whatever the percent is later', async () => {
  codRate = 0;
  const order = await place();
  assert.equal(order.commissionPercentAtOrder, 0);
  codRate = 8;
  await recordCodCommission(collected(order));
  assert.deepEqual([commissionOf(order).rate, commissionOf(order).balanceEffect], [0, 0]);
});

test('an old order without the field (or with an unusable one) uses the percent in force at collection', async () => {
  codRate = 7;
  await recordCodCommission(old());
  assert.deepEqual([entries[0]!.rate, entries[0]!.balanceEffect], [7, -140]);
  for (const bad of [null, undefined, NaN, -1, 101, '5']) {
    entries = [];
    await recordCodCommission(old({ commissionPercentAtOrder: bad }));
    assert.equal(entries[0]!.rate, 7, String(bad));
  }
});

test('precedence: a card order takes the store percent first, then the platform default; cash on delivery takes the platform COD percent only (D-116)', async () => {
  const card = { store: STORE, paymentMethod: 'card' };
  const cod = { store: STORE, paymentMethod: 'cod' };
  store = { commissionMode: 'custom', commissionRate: 6.5 };
  assert.deepEqual(await commissionPercentInForce(card), { percent: 6.5, source: 'store' });
  assert.deepEqual(await commissionPercentInForce(cod), { percent: 5, source: 'platform' });
  store = { commissionMode: 'inherit', commissionRate: 6.5 };
  assert.deepEqual(await commissionPercentInForce(card), { percent: 4, source: 'platform' });
  store = { commissionMode: 'custom', commissionRate: 250 };
  assert.deepEqual(await commissionPercentInForce(card), { percent: 4, source: 'platform' });
});

test('a card order keeps the store percent of the day it was placed, on both of its entries', async () => {
  store = { commissionMode: 'custom', commissionRate: 6 };
  const order = await place({ paymentMethod: 'card' });
  assert.deepEqual([order.commissionPercentAtOrder, order.commissionPercentSource], [6, 'store']);
  store = { commissionMode: 'custom', commissionRate: 10 };
  assert.equal(await recordCardEntries(collected(order)), 'ok');
  assert.deepEqual(entries.map((e) => [e.type, e.rate, e.balanceEffect]), [['card_sale', 6, 6749], ['card_commission', 6, -390]]); // 389.94
});

test('a return and a full reversal after a percent change give back at the stored percent', async () => {
  const order = await place();
  codRate = 9;
  await recordCodCommission(collected(order));
  codRate = 1;
  assert.deepEqual(await reverseForReturn({ returnId: RETURN, order: collected(order), returnedBase: 3000 }), { outcome: 'created', amount: 150 });
  assert.equal(entries.find((e) => e.type === 'reversal')!.rate, 5);

  const second = await place({});
  assert.equal(second.commissionPercentAtOrder, 1);
  codRate = 9;
  await recordCodCommission(collected(second));
  await reverseLedgerForOrder(String(second._id), 'cancelled');
  assert.deepEqual(entries.filter((e) => String(e.order) === String(second._id)).map((e) => [e.rate, e.balanceEffect]), [[1, -65], [1, 65]]);
});

test('the retry job writes a missed entry at the stored percent', async () => {
  const order = await place();
  codRate = 9;
  patch(stub(Order), 'aggregate', async () => [collected(order)]);
  await backfillCommission();
  assert.deepEqual([commissionOf(order).rate, commissionOf(order).balanceEffect], [5, -325]);
});

test('rounding at the stored percent: whole rupees, a half rupee goes up', async () => {
  for (const [base, percent, commission] of [[6499, 5, 325], [6490, 5, 325], [6489, 5, 324], [6510, 5, 326], [10, 5, 1], [9, 5, 0], [1050, 4.5, 47], [1000, 0, 0]] as const) {
    entries = [];
    await recordCodCommission(old({ subtotal: base, commissionPercentAtOrder: percent }));
    assert.equal(entries[0]!.balanceEffect + 0, commission === 0 ? 0 : -commission, base + ' at ' + percent);
  }
});

test('a counter sale has no percent and no commission, even if a percent is on it', async () => {
  assert.equal(await commissionPercentInForce({ store: STORE, channel: 'pos', paymentMethod: 'cash' }), null);
  assert.deepEqual(await commissionAtPlacement({ store: STORE, channel: 'pos', paymentMethod: 'card' }), {});
  assert.equal(await recordCodCommission(old({ channel: 'pos', commissionPercentAtOrder: 5 })), 'not_due');
  assert.equal(await recordCardEntries(old({ channel: 'pos', paymentMethod: 'card', paymentStatus: 'paid', commissionPercentAtOrder: 5 })), 'not_due');
  assert.equal(entries.length, 0);
});

test('when the settings cannot be read the order is still placed, without a guessed percent, and nothing secret is logged', async () => {
  settingsFail = true;
  const logged: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => logged.push(JSON.stringify(args));
  let order: Any;
  try {
    order = await place();
  } finally {
    console.error = original;
  }
  assert.equal(orders.length, 1);
  assert.equal('commissionPercentAtOrder' in order, false);
  assert.equal('commissionPercentSource' in order, false);
  assert.ok(settingsReads > 0);
  assert.equal(logged.length, 1);
  assert.equal(logged[0]!.includes('password'), false);
  settingsFail = false;
  codRate = 3;
  await recordCodCommission(collected(order));
  assert.equal(commissionOf(order).rate, 3, 'the old rule applies to it');
});

test('a shopper never receives the percent', async () => {
  const order = { ...(await place()), orderId: 'ORD-ABCD2345', createdAt: new Date() } as unknown as OrderRow;
  assert.equal(/commission/i.test(JSON.stringify([toOrderCreatedDto(order), toOrderDto(order)])), false);
});
