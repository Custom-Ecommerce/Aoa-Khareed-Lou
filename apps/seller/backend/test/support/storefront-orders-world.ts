// S13-B3: the shared world of the storefront-orders tests (split from test/storefront-orders.test.ts): imports, stubs, hooks and helpers.
// Every *.test.ts that imports this file gets the same before/beforeEach/afterEach hooks the single file had.

import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { BlockedContact, Order, Product, StockMovement, Store } from '@/lib/services';
import { storefrontOrderCreatedResponseSchema, storefrontOrderLookupResponseSchema } from '@/lib/contracts';
import { resetRateLimits } from '../../src/lib/storefront/rate-limit';
import { textConditionsHold } from './text-condition';

export const STORE_ID = '65a000000000000000000011';
export const OTHER_STORE_ID = '65a000000000000000000012';
export const SHIRT = '65a0000000000000000000b1';
export const MUG = '65a0000000000000000000b2';
export const DRAFT = '65a0000000000000000000b3';
export const FOREIGN = '65a0000000000000000000b4';
export const DEMO = '65a0000000000000000000b5';
export const TRASHED = '65a0000000000000000000b6';
export const GHOST = '65a0000000000000000000ff';

export const StoreModel = Store as any;
export const ProductModel = Product as any;
export const OrderModel = Order as any;
export const MovementModel = StockMovement as unknown as { create: (doc: Record<string, unknown>) => Promise<unknown> };

export let createPOST: (r: NextRequest, c: any) => Promise<Response>;
export let lookupPOST: (r: NextRequest, c: any) => Promise<Response>;

before(async () => {
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  process.env.TRUSTED_PROXY_HOPS = '1';
  // Sprint 5 EP-11.US02: the order route asks the blocklist one question before it places an order. These tests have no blocked contact.
  (BlockedContact as any).exists = async () => null;
  createPOST = (await import('../../src/app/api/storefront/v1/stores/[id]/orders/route')).POST;
  lookupPOST = (await import('../../src/app/api/storefront/v1/stores/[id]/orders/lookup/route')).POST;
});

/* ----------------------------- an in-memory world behind the models ----------------------------- */

export let storeRow: Record<string, any> | null;
export const setStoreRow = (value: typeof storeRow): typeof storeRow => (storeRow = value);
export let products: Map<string, Record<string, any>>;
export let orders: Array<Record<string, any>>;
export let movements: Array<Record<string, unknown>>;
export let reads: { staleOrderReads: number; afterProductFind?: () => void };
export let createError: Error | null;
export const setCreateError = (value: typeof createError): typeof createError => (createError = value);
export let connectFails: boolean;
export const setConnectFails = (value: typeof connectFails): typeof connectFails => (connectFails = value);
export let restore: () => void;

/** connectSellerDb caches its first successful connection per process; an outage test has to drop that cache first. */
export function simulateOutage(): void {
  const cache = (globalThis as any).__sellerMongo;
  if (cache) cache.promise = null;
}

export function dupKeyError(keyPattern: Record<string, number>) {
  return Object.assign(new Error('E11000 duplicate key error'), { code: 11000, keyPattern });
}

beforeEach(() => {
  resetRateLimits();
  storeRow = activeStore();
  products = new Map(
    [
      product(SHIRT, { title: 'Blue shirt', price: 1500, stockQuantity: 10, deliveryCharge: null }),
      product(MUG, { title: 'Mug', price: 400, stockQuantity: 3, deliveryCharge: 100 }),
      product(DRAFT, { title: 'Draft', price: 100, stockQuantity: 5, isPublished: false }),
      product(FOREIGN, { title: 'Foreign', price: 100, stockQuantity: 5, store: OTHER_STORE_ID }),
      product(DEMO, { title: 'Demo', price: 100, stockQuantity: 5, isDemo: true }),
      product(TRASHED, { title: 'Trashed', price: 100, stockQuantity: 5, deletedAt: new Date() }),
    ].map((p) => [p._id, p]),
  );
  orders = [];
  movements = [];
  reads = { staleOrderReads: 0 };
  createError = null;
  connectFails = false;

  const saved = {
    connect: (mongoose as any).connect,
    sFindById: StoreModel.findById,
    pFind: ProductModel.find,
    pFOAU: ProductModel.findOneAndUpdate,
    pExists: ProductModel.exists,
    mCreate: MovementModel.create,
    oFindOne: OrderModel.findOne,
    oCreate: OrderModel.create,
  };

  (mongoose as any).connect = async () => {
    if (connectFails) throw new Error('down');
    return mongoose;
  };
  StoreModel.findById = () => {
    const q: any = { select: () => q, lean: async () => storeRow };
    return q;
  };

  ProductModel.find = (filter: any) => {
    const ids: string[] = filter._id.$in;
    const q: any = {
      select: () => q,
      lean: async () => {
        const rows = ids
          .map((id) => products.get(id.toLowerCase()))
          .filter((p): p is Record<string, any> => !!p && String(p.store) === String(filter.store))
          .map((p) => structuredClone(p));
        reads.afterProductFind?.();
        return rows;
      },
    };
    return q;
  };

  // The conditional write: matches only while that one variant still covers the quantity.
  const matchVariant = (filter: VariantFilter): Record<string, unknown> | null => {
    const p = products.get(String(filter._id).toLowerCase());
    if (!p || String(p.store) !== String(filter.store)) return null;
    if (filter.isPublished !== undefined && p.isPublished !== filter.isPublished) return null;
    if (filter.deletedAt === null && p.deletedAt) return null;
    if (filter.isDemo !== undefined && p.isDemo === true) return null;
    const wanted = filter.variants.$elemMatch;
    const variant: Record<string, unknown> | undefined = p.variants.find(
      (candidate: Record<string, unknown>) => String(candidate._id).toLowerCase() === wanted._id.toLowerCase(),
    );
    if (!variant) return null;
    if (wanted.trackQuantity !== undefined && variant.trackQuantity !== wanted.trackQuantity) return null;
    if (wanted.stockQuantity && Number(variant.stockQuantity) < wanted.stockQuantity.$gte) return null;
    return variant;
  };
  ProductModel.findOneAndUpdate = (filter: VariantFilter, update: { $inc: Record<string, number> }) => {
    const q: { select: () => typeof q; lean: () => Promise<unknown> } = {
      select: () => q,
      lean: async () => {
        const variant = matchVariant(filter);
        if (!variant) return null;
        variant.stockQuantity = Number(variant.stockQuantity) + update.$inc['variants.$.stockQuantity'];
        return { variants: products.get(String(filter._id).toLowerCase())!.variants };
      },
    };
    return q;
  };
  ProductModel.exists = async (filter: VariantFilter) => matchVariant(filter);
  MovementModel.create = async (doc) => {
    movements.push(doc);
    return doc;
  };

  OrderModel.findOne = (filter: any) => {
    const q: any = {
      lean: async () => {
        if (filter.idempotencyKey !== undefined && reads.staleOrderReads > 0) {
          reads.staleOrderReads -= 1;
          return null;
        }
        const hit = orders.find((o) => Object.entries(filter).every(([k, v]) => (k === '$and' ? textConditionsHold(o, v) : String(o[k]) === String(v))));
        return hit ? structuredClone(hit) : null;
      },
    };
    return q;
  };
  OrderModel.create = async (doc: any) => {
    await Promise.resolve();
    if (createError) throw createError;
    if (orders.some((o) => String(o.store) === String(doc.store) && o.idempotencyKey === doc.idempotencyKey)) {
      throw dupKeyError({ store: 1, idempotencyKey: 1 });
    }
    if (orders.some((o) => String(o.store) === String(doc.store) && o.orderId === doc.orderId)) {
      throw dupKeyError({ store: 1, orderId: 1 });
    }
    const now = new Date('2026-10-14T10:00:00.000Z');
    const saved = { _id: '65a0000000000000000a' + String(orders.length).padStart(4, '0'), ...structuredClone(doc), createdAt: now, updatedAt: now };
    orders.push(saved);
    return saved;
  };

  restore = () => {
    (mongoose as any).connect = saved.connect;
    StoreModel.findById = saved.sFindById;
    ProductModel.find = saved.pFind;
    ProductModel.findOneAndUpdate = saved.pFOAU;
    ProductModel.exists = saved.pExists;
    MovementModel.create = saved.mCreate;
    OrderModel.findOne = saved.oFindOne;
    OrderModel.create = saved.oCreate;
  };
});

afterEach(() => restore());

export function activeStore(sf: Record<string, any> = {}, pay: Record<string, any> = {}) {
  return {
    _id: STORE_ID,
    status: 'active',
    storefront: { deliveryRate: 250, freeDeliveryThreshold: 5000, ...sf },
    paymentSettings: { codEnabled: true, cardEnabled: false, ...pay },
  };
}

export interface VariantFilter {
  _id: string;
  store: string;
  isPublished?: boolean;
  isDemo?: { $ne: boolean };
  deletedAt?: null;
  variants: { $elemMatch: { _id: string; trackQuantity?: boolean; stockQuantity?: { $gte: number } } };
}

export const VARIANT_OF: Record<string, string> = {};

/** Every fixture is a product with one Default variant unless it brings its own variants. */
export function product(id: string, { price, stockQuantity, ...overrides }: Record<string, unknown>) {
  const variantId = id.slice(0, -2) + 'e' + id.slice(-1);
  VARIANT_OF[id] = variantId;
  const defaults = { _id: variantId, title: 'Default', sku: null, price, trackQuantity: true, stockQuantity, lowStockThreshold: null };
  return { _id: id, store: STORE_ID, isPublished: true, variants: [defaults], ...overrides };
}

export const variant = (id: string): Record<string, unknown> => products.get(id)!.variants[0];

export const CUSTOMER = { customerName: 'Sara Khan', phone: '0300 1234567', address: 'House 12, Street 4, Block 5', city: 'Karachi' };
export let keySeq = 0;
export const newKey = () => 'idem-test-' + String(++keySeq).padStart(6, '0');

export function post(handler: typeof createPOST, id: string, path: string, body: unknown, headers: Record<string, string> = {}) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  const req = new NextRequest('http://localhost/api/storefront/v1/stores/' + id + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: raw,
  });
  return handler(req, { params: Promise.resolve({ id }) });
}

export const order = (body: Record<string, any> = {}, headers: Record<string, string> = { 'idempotency-key': newKey() }, id = STORE_ID) =>
  post(createPOST, id, '/orders', { customer: CUSTOMER, lines: [{ productId: SHIRT, qty: 2 }], ...body }, headers);

export const lookup = (body: unknown, headers: Record<string, string> = {}, id = STORE_ID) => post(lookupPOST, id, '/orders/lookup', body, headers);

export const stock = (id: string) => variant(id).stockQuantity as number;

/* ------------------------------------------- create ------------------------------------------- */

export const line = (id: string, title: string, unitPrice: number, quantity: number) => ({
  productId: id,
  variantId: VARIANT_OF[id],
  productTitle: title,
  variantTitle: 'Default',
  sku: null,
  unitPrice,
  quantity,
  stockDeducted: true,
});

// Helpers used by more than one of the split files (they stood between the tests before S13-B3).

/* ------------------------------------------- lookup ------------------------------------------- */

export async function placed(overrides: Record<string, any> = {}) {
  const res = await order(overrides);
  return (await res.json()).data.orderId as string;
}
