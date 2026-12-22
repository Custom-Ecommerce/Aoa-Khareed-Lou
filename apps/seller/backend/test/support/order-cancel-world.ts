// S13-B3: the shared world of the order-cancel tests (split from test/order-cancel.test.ts): imports, stubs, hooks and helpers.
// Every *.test.ts that imports this file gets the same before/beforeEach/afterEach hooks the single file had.

import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import * as contractsNs from '@markaz/contracts';
import { unwrapCjs } from '@/lib/cjs';
import { AuditLog, Discount, Order, Product, StockMovement, Store, signSession } from '@/lib/services';
import { SELLER_AUDIENCE } from '@/lib/accounts';
import { lineName, restoreOrderStock, stockRestoreSummary } from '@/lib/order-stock';
import { toDashboardOrderDetail } from '@/lib/orders';
import { stripeClient } from '../../src/lib/storefront/card-payment';

// EP-02 OB-3: POST /api/orders/:id/cancel and the stock restore (D-064, D-066, D-067). Models are stubbed; no database.

export const { orderCancelResponseSchema } = unwrapCjs(contractsNs) as typeof contractsNs;

export const SECRET = 'x'.repeat(40);
export const USER_A = '65a000000000000000000001';
export const USER_B = '65a000000000000000000002';
export const ADMIN = '65a000000000000000000003';
export const STORE_A = '65a000000000000000000011';
export const STORE_B = '65a000000000000000000012';
export const ORDER_A = '65a0000000000000000a0001';
export const ORDER_B = '65a0000000000000000a0002';

// Products and variants.
export const SHIRT = '65a0000000000000000c0001';
export const SHIRT_S = '65a0000000000000000d0001';
export const SHIRT_M = '65a0000000000000000d0002';
export const MUG = '65a0000000000000000c0002';
export const MUG_DEFAULT = '65a0000000000000000d0003';
export const CAP = '65a0000000000000000c0003';
export const CAP_DEFAULT = '65a0000000000000000d0004';
export const GONE = '65a0000000000000000c0009';
export const GONE_VARIANT = '65a0000000000000000d0009';

export const OrderModel = Order as any;
export const StoreModel = Store as any;
export const ProductModel = Product as any;
export const MovementModel = StockMovement as any;
export const AuditModel = AuditLog as any;

export const stores = [
  { _id: STORE_A, owner: USER_A },
  { _id: STORE_B, owner: USER_B },
];

export interface VariantRow {
  _id: string;
  title: string;
  trackQuantity: boolean;
  stockQuantity: number;
}

export let orders: Array<Record<string, any>> = [];
export const setOrders = (value: typeof orders): typeof orders => (orders = value);
export let products: Array<{ _id: string; store: string; deletedAt: Date | null; isPublished: boolean; variants: VariantRow[] }> = [];
export let movements: Array<Record<string, any>> = [];
export let audits: Array<Record<string, any>> = [];
export const setAudits = (value: typeof audits): typeof audits => (audits = value);
export let auditFails = false;
export const setAuditFails = (value: typeof auditFails): typeof auditFails => (auditFails = value);
export let failingProduct: string | null = null;
export const setFailingProduct = (value: typeof failingProduct): typeof failingProduct => (failingProduct = value);
export let tokenA = '';
export let tokenB = '';
export let tokenAdmin = '';
export let cancelPOST: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response>;

before(async () => {
  process.env.SELLER_AUTH_SECRET = SECRET;
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  tokenA = await signSession({ sub: USER_A, role: 'seller' }, SECRET, SELLER_AUDIENCE);
  tokenB = await signSession({ sub: USER_B, role: 'seller' }, SECRET, SELLER_AUDIENCE);
  tokenAdmin = await signSession({ sub: ADMIN, role: 'admin' }, SECRET, SELLER_AUDIENCE);
  cancelPOST = (await import('../../src/app/api/orders/[id]/cancel/route')).POST;
});

// ---------------------------------------------------------------------------------------------------------------------
// Stubs. Each findOneAndUpdate matches and writes in one synchronous step, as MongoDB does for one document.

export function orderMatches(row: Record<string, any>, filter: Record<string, any>): boolean {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === 'object' && '$exists' in value) return (row[key] !== undefined) === Boolean(value.$exists);
    if (value && typeof value === 'object' && '$ne' in value) return row[key] !== value.$ne;
    return String(row[key]) === String(value);
  });
}

export function findVariant(filter: Record<string, any>): VariantRow | null | undefined {
  const product = products.find((p) => p._id === String(filter._id) && p.store === String(filter.store));
  if (!product) return undefined;
  const wanted = filter.variants?.$elemMatch;
  if (!wanted) return null;
  const variant = product.variants.find((v) => v._id === String(wanted._id));
  if (!variant) return undefined;
  if (wanted.trackQuantity !== undefined && variant.trackQuantity !== wanted.trackQuantity) return undefined;
  return variant;
}

export const copy = (row: Record<string, any>): Record<string, any> => ({ ...row, statusHistory: [...(row.statusHistory ?? [])] });

export interface ReadGate {
  expected: number;
  arrived: number;
  release: () => void;
  released: Promise<void>;
  onAllArrived?: () => void;
}
export let gate: ReadGate | null = null;

export function holdReads(expected: number, onAllArrived?: () => void): void {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  gate = { expected, arrived: 0, release, released, onAllArrived };
}

export let restore: (() => void) | null = null;
export let cancelWrites = 0;

beforeEach(() => {
  const saved = {
    connect: (mongoose as any).connect,
    oFindOne: OrderModel.findOne,
    oFOAU: OrderModel.findOneAndUpdate,
    sExists: StoreModel.exists,
    sFindOne: StoreModel.findOne,
    pFOAU: ProductModel.findOneAndUpdate,
    pExists: ProductModel.exists,
    pFind: ProductModel.find,
    pFindOne: ProductModel.findOne,
    mCreate: MovementModel.create,
    aCreate: AuditModel.create,
  };
  orders = [];
  movements = [];
  audits = [];
  auditFails = false;
  failingProduct = null;
  gate = null;
  cancelWrites = 0;
  products = [
    {
      _id: SHIRT, store: STORE_A, deletedAt: null, isPublished: true,
      variants: [
        { _id: SHIRT_S, title: 'S', trackQuantity: true, stockQuantity: 4 },
        { _id: SHIRT_M, title: 'M', trackQuantity: true, stockQuantity: 1 },
      ],
    },
    { _id: MUG, store: STORE_A, deletedAt: null, isPublished: true, variants: [{ _id: MUG_DEFAULT, title: 'Default', trackQuantity: true, stockQuantity: 0 }] },
    { _id: CAP, store: STORE_A, deletedAt: null, isPublished: true, variants: [{ _id: CAP_DEFAULT, title: 'Default', trackQuantity: false, stockQuantity: 0 }] },
  ];

  (mongoose as any).connect = async () => mongoose;
  OrderModel.findOne = (filter: any) => ({
    lean: async () => {
      const found = orders.find((row) => orderMatches(row, filter));
      const snapshot = found ? copy(found) : null;
      if (gate && gate.arrived < gate.expected) {
        gate.arrived += 1;
        if (gate.arrived === gate.expected) {
          gate.onAllArrived?.();
          gate.release();
        }
        await gate.released;
      }
      return snapshot;
    },
  });
  OrderModel.findOneAndUpdate = (filter: any, update: any, options: any) => ({
    lean: async () => {
      assert.equal(options?.new, true);
      const row = orders.find((r) => orderMatches(r, filter));
      if (!row) return null;
      if (update.$set?.status === 'cancelled') cancelWrites += 1;
      Object.assign(row, update.$set ?? {});
      for (const [key, value] of Object.entries(update.$push ?? {})) row[key] = [...(row[key] ?? []), value];
      return copy(row);
    },
  });
  StoreModel.exists = async (filter: any) => (stores.some((s) => orderMatches(s, filter)) ? { _id: filter._id } : null);
  StoreModel.findOne = (filter: any) => {
    const q: any = { sort: () => q, select: () => q, lean: async () => stores.find((s) => orderMatches(s, filter)) ?? null };
    return q;
  };
  ProductModel.findOneAndUpdate = (filter: any, update: any) => {
    const q: any = {
      select: () => q,
      lean: async () => {
        if (failingProduct === String(filter._id)) throw new Error('product write failed');
        // The restore never filters on the trash or on being Live.
        assert.equal('deletedAt' in filter, false);
        assert.equal('isPublished' in filter, false);
        const variant = findVariant(filter);
        if (!variant) return null;
        variant.stockQuantity += update.$inc['variants.$.stockQuantity'];
        const product = products.find((p) => p._id === String(filter._id))!;
        return { variants: product.variants.map((v) => ({ ...v })) };
      },
    };
    return q;
  };
  ProductModel.exists = async (filter: any) => {
    const product = products.find((p) => p._id === String(filter._id) && p.store === String(filter.store));
    if (!product) return null;
    if (!filter.variants) return { _id: product._id };
    return product.variants.some((v) => v._id === String(filter.variants.$elemMatch._id)) ? { _id: product._id } : null;
  };
  const untouched = () => {
    throw new Error('the cancel endpoint must not read products this way');
  };
  ProductModel.find = untouched;
  ProductModel.findOne = untouched;
  MovementModel.create = async (doc: Record<string, any>) => {
    movements.push(doc);
    return doc;
  };
  AuditModel.create = async (doc: Record<string, any>) => {
    if (auditFails) throw new Error('audit store down');
    audits.push(doc);
    return { _id: new mongoose.Types.ObjectId() };
  };

  restore = () => {
    (mongoose as any).connect = saved.connect;
    OrderModel.findOne = saved.oFindOne;
    OrderModel.findOneAndUpdate = saved.oFOAU;
    StoreModel.exists = saved.sExists;
    StoreModel.findOne = saved.sFindOne;
    ProductModel.findOneAndUpdate = saved.pFOAU;
    ProductModel.exists = saved.pExists;
    ProductModel.find = saved.pFind;
    ProductModel.findOne = saved.pFindOne;
    MovementModel.create = saved.mCreate;
    AuditModel.create = saved.aCreate;
  };
});

afterEach(() => {
  restore?.();
  restore = null;
});

// ---------------------------------------------------------------------------------------------------------------------
// Data and helpers

export function item(productId: string, variantId: string, title: string, variantTitle: string, quantity: number, stockDeducted?: boolean) {
  return {
    productId,
    variantId,
    productTitle: title,
    variantTitle,
    sku: variantTitle === 'Default' ? null : 'SKU-' + variantTitle,
    unitPrice: 1000,
    quantity,
    ...(stockDeducted === undefined ? {} : { stockDeducted }),
  };
}

export function seedOrder(status: string, fields: Record<string, any> = {}): Record<string, any> {
  const row = {
    _id: ORDER_A,
    store: STORE_A,
    orderId: 'ORD-ABCD2345',
    status,
    paymentMethod: 'cod',
    customerName: 'Sara Khan',
    items: [item(SHIRT, SHIRT_M, 'T-Shirt', 'M', 2, true)],
    subtotal: 2000,
    deliveryCharges: 0,
    total: 2000,
    idempotencyKey: 'idem-key-1',
    requestFingerprint: 'fp-1',
    statusHistory: [],
    notes: [],
    createdAt: new Date('2026-11-01T10:00:00Z'),
    updatedAt: new Date('2026-11-01T10:00:00Z'),
    ...fields,
  };
  orders.push(row);
  return row;
}

export function post(id: string, body: unknown, token: string | null = tokenA, headers: Record<string, string> = {}) {
  const h: Record<string, string> = { 'content-type': 'application/json', ...headers };
  if (token) h.authorization = 'Bearer ' + token;
  return cancelPOST(
    new NextRequest('http://seller.test/api/orders/' + id + '/cancel', {
      method: 'POST',
      headers: h,
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
}

export async function cancel(id = ORDER_A, body: unknown = { reason: 'Customer asked to cancel' }, token: string | null = tokenA, headers: Record<string, string> = {}) {
  const res = await post(id, body, token, headers);
  return { status: res.status, body: (await res.json()) as any, headers: res.headers };
}

export const stored = (id = ORDER_A) => orders.find((row) => String(row._id) === id)!;
export const units = (productId: string, variantId: string) =>
  products.find((p) => p._id === productId)!.variants.find((v) => v._id === variantId)!.stockQuantity;

export function quietly<T>(run: () => Promise<T>): Promise<T> {
  const original = console.error;
  console.error = () => {};
  return run().finally(() => {
    console.error = original;
  });
}
