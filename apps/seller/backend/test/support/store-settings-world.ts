// S13-B3: the shared world of the store-settings tests (split from test/store-settings.test.ts): imports, stubs, hooks and helpers.
// Every *.test.ts that imports this file gets the same before/beforeEach/afterEach hooks the single file had.

import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { AuditLog, Media, Order, PlatformSettingsModel, Product, signSession, Store, User } from '@/lib/services';
import { SELLER_AUDIENCE } from '@/lib/accounts';
import { settleRevalidations } from '../../src/lib/revalidate';
import { settleAdminCalls } from '../../src/lib/admin-go-live';
import { newStoreStatus } from '../../src/lib/workspace';
import { computeTotals, priceCart } from '../../src/lib/storefront/pricing';

// Sprint 4 EP-04 (D-094, D-088, D-095): PATCH /api/stores/:id, GET .../settings, readiness, go-live, and the delivery
// pricing. Models are stubbed; no database. The storefront purge is observed through a stubbed fetch.

export const SECRET = 'x'.repeat(40);
export const USER_A = '65a000000000000000000001';
export const USER_B = '65a000000000000000000002';
export const ADMIN = '65a000000000000000000003';
export const STORE_A = '65a000000000000000000011';
export const STORE_B = '65a000000000000000000012';
export const LOGO = '65a0000000000000000c0001';
export const FOREIGN_MEDIA = '65a0000000000000000c0002';
export const T0 = new Date('2026-11-14T10:00:00Z');

export const StoreModel = Store as any;
export const MediaModel = Media as any;
export const ProductModel = Product as any;
export const AuditModel = AuditLog as any;
export const SettingsModel = PlatformSettingsModel as any;
export const UserModel = User as any;
export const OrderModel = Order as any;

export let stores: Record<string, Record<string, any>>;
export let audits: Array<Record<string, any>> = [];
export let purges: string[] = [];
export let publishedProduct = true;
export const setPublishedProduct = (value: typeof publishedProduct): typeof publishedProduct => (publishedProduct = value);
export let approvalRequired = false;
export const setApprovalRequired = (value: typeof approvalRequired): typeof approvalRequired => (approvalRequired = value);
export let emailVerified = true;
export const setEmailVerified = (value: typeof emailVerified): typeof emailVerified => (emailVerified = value);
export let tokenA = '';
export let tokenB = '';
export let tokenAdmin = '';
export let restore: () => void = () => {};
export let patch: (r: NextRequest, c: { params: Promise<{ id: string }> }) => Promise<Response>;
export let settingsGET: (r: NextRequest, c: { params: Promise<{ id: string }> }) => Promise<Response>;
export let readinessGET: (r: NextRequest, c: { params: Promise<{ id: string }> }) => Promise<Response>;
export let goLivePOST: (r: NextRequest, c: { params: Promise<{ id: string }> }) => Promise<Response>;

before(async () => {
  process.env.SELLER_AUTH_SECRET = SECRET;
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  tokenA = await signSession({ sub: USER_A, role: 'seller' }, SECRET, SELLER_AUDIENCE);
  tokenB = await signSession({ sub: USER_B, role: 'seller' }, SECRET, SELLER_AUDIENCE);
  tokenAdmin = await signSession({ sub: ADMIN, role: 'admin' }, SECRET, SELLER_AUDIENCE);
  patch = (await import('../../src/app/api/stores/[id]/route')).PATCH;
  settingsGET = (await import('../../src/app/api/stores/[id]/settings/route')).GET;
  readinessGET = (await import('../../src/app/api/stores/[id]/readiness/route')).GET;
  goLivePOST = (await import('../../src/app/api/stores/[id]/go-live/route')).POST;
});

export const chain = (value: () => unknown) => {
  const q: any = { select: () => q, sort: () => q, lean: async () => value() };
  return q;
};
export const same = (a: unknown, b: unknown) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : String(a) === String(b));

beforeEach(() => {
  stores = {
    [STORE_A]: { _id: STORE_A, owner: USER_A, slug: 'zara', name: 'Zara Lawn', status: 'pending', storefront: { deliveryRate: 250 }, paymentSettings: {}, updatedAt: T0 },
    [STORE_B]: { _id: STORE_B, owner: USER_B, slug: 'bilal', name: 'Bilal Shoes', status: 'pending', storefront: {}, paymentSettings: {}, updatedAt: T0 },
  };
  audits = [];
  purges = [];
  publishedProduct = true;
  approvalRequired = false;
  emailVerified = true;
  process.env.STOREFRONT_URL = 'https://ourplatform.pk';
  process.env.REVALIDATE_SECRET = 'r'.repeat(40);
  const saved = {
    connect: (mongoose as any).connect,
    fetch: globalThis.fetch,
    store: Object.fromEntries(['findOne', 'findOneAndUpdate', 'exists', 'findById'].map((m) => [m, StoreModel[m]])),
    media: Object.fromEntries(['exists', 'findOne'].map((m) => [m, MediaModel[m]])),
    product: Object.fromEntries(['exists', 'countDocuments'].map((m) => [m, ProductModel[m]])),
    audit: AuditModel.create,
    settings: SettingsModel.findOne,
    user: UserModel.findById,
    order: OrderModel.updateMany,
  };
  (mongoose as any).connect = async () => mongoose;
  globalThis.fetch = (async (url: string) => {
    purges.push(String(url));
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  StoreModel.findOne = (filter: any) =>
    chain(() => {
      const row = stores[String(filter._id)];
      if (!row || (filter.owner !== undefined && !same(row.owner, filter.owner))) return null;
      return structuredClone(row);
    });
  StoreModel.exists = async (filter: any) => (stores[String(filter._id)] && same(stores[String(filter._id)]!.owner, filter.owner) ? { _id: filter._id } : null);
  StoreModel.findById = (id: unknown) => chain(() => (stores[String(id)] ? { slug: stores[String(id)]!.slug } : null));
  StoreModel.findOneAndUpdate = (filter: any, update: any) =>
    chain(() => {
      const row = stores[String(filter._id)];
      if (!row || !same(row.owner, filter.owner)) return null;
      if ('updatedAt' in filter && !same(row.updatedAt, filter.updatedAt)) return null;
      if ('status' in filter && row.status !== filter.status) return null;
      Object.assign(row, structuredClone(update.$set ?? {}));
      row.updatedAt = new Date(row.updatedAt.getTime() + 1000);
      return structuredClone(row);
    });
  MediaModel.exists = async (filter: any) => (String(filter._id) === LOGO && String(filter.store) === STORE_A ? { _id: LOGO } : null);
  MediaModel.findOne = (filter: any) => chain(() => (String(filter._id) === LOGO ? { url: 'https://res.cloudinary.com/x/logo.png' } : null));
  ProductModel.exists = async () => (publishedProduct ? { _id: 'p' } : null);
  ProductModel.countDocuments = async () => 0;
  AuditModel.create = async (doc: Record<string, any>) => {
    audits.push(doc);
    return { _id: new mongoose.Types.ObjectId() };
  };
  SettingsModel.findOne = () => chain(() => ({ storeApprovalRequired: approvalRequired }));
  UserModel.findById = () => chain(() => ({ emailVerifiedAt: emailVerified ? T0 : null }));
  OrderModel.updateMany = () => {
    throw new Error('a store settings save must never touch an order');
  };
  restore = () => {
    (mongoose as any).connect = saved.connect;
    globalThis.fetch = saved.fetch;
    for (const [m, fn] of Object.entries(saved.store)) StoreModel[m] = fn;
    for (const [m, fn] of Object.entries(saved.media)) MediaModel[m] = fn;
    for (const [m, fn] of Object.entries(saved.product)) ProductModel[m] = fn;
    AuditModel.create = saved.audit;
    SettingsModel.findOne = saved.settings;
    UserModel.findById = saved.user;
    OrderModel.updateMany = saved.order;
    delete process.env.STOREFRONT_URL;
    delete process.env.REVALIDATE_SECRET;
  };
});

afterEach(() => restore());

export const params = (id: string) => ({ params: Promise.resolve({ id }) });
export const req = (id: string, token: string, body?: unknown, method = 'PATCH') =>
  new NextRequest('http://seller.test/api/stores/' + id, {
    method,
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
export const save = (body: unknown, token = tokenA, id = STORE_A) => patch(req(id, token, body), params(id));
export const fieldOf = async (res: Response) => ((await res.json()) as { field?: string }).field;

// Helpers used by more than one of the split files (they stood between the tests before S13-B3).

export type Body = { code?: string; field?: string; error?: string; errors?: Array<{ message: string }> };
export const goLive = () => goLivePOST(req(STORE_A, tokenA, undefined, 'POST'), params(STORE_A));
export const complete = () => {
  stores[STORE_A]!.storefront = { deliveryRate: 0, contactPhone: '+923001234567', city: 'Lahore' };
  stores[STORE_A]!.payoutDetails = { method: 'easypaisa', accountTitle: 'Zara', accountNumber: '03001234567', bankName: null };
};

// Sprint 5 EP-11.US04.T01 (D-107): COD-only mode in the settings answer and the checklist.
export const CARD_ENV = ['CARD_CHECKOUT_ENABLED', 'STRIPE_SECRET_KEY', 'STRIPE_ORDER_WEBHOOK_SECRET'] as const;
/** The platform offers card: the switch is on and Stripe is configured (STOREFRONT_URL is set by every test). */
export const CARD_ON = { STRIPE_SECRET_KEY: 'sk_test_stub', STRIPE_ORDER_WEBHOOK_SECRET: 'whsec_stub', CARD_CHECKOUT_ENABLED: 'true' } as const;
export async function withCardEnv(values: Partial<Record<(typeof CARD_ENV)[number], string>>, run: () => Promise<void>): Promise<void> {
  const saved = Object.fromEntries(CARD_ENV.map((key) => [key, process.env[key]]));
  for (const key of CARD_ENV) delete process.env[key];
  Object.assign(process.env, values);
  try {
    await run();
  } finally {
    for (const key of CARD_ENV) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

// --------------------------------------------------------------------------------------------------- delivery pricing

export const store = { deliveryRate: 250, freeDeliveryThreshold: 5000, cityRates: { karachi: 400, 'dera ghazi khan': 600 } };

// ------------------------------------------------------------------------------------------- Sprint 7 (S7-B7): the Stiletto theme config

export const readSettings = async () => ((await (await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { settings: any }).settings;
