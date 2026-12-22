// S13-B3: the shared world of the subscription-payments tests (split from test/subscription-payments.test.ts): imports, stubs, hooks and helpers.
// Every *.test.ts that imports this file gets the same before/beforeEach/afterEach hooks the single file had.

import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { internalRequestHeaders } from '@markaz/platform-kit/internal-signature';
import { ApiKey, AuditLog, PlatformSettingsModel, Product, Referral, Store, StoreMember, Subscription, SubscriptionCredit, SubscriptionPayment, SubscriptionPlanModel, User, signSession } from '@/lib/services';
import { SELLER_AUDIENCE } from '@/lib/accounts';
import { useMemoryAuthLimits } from '@/lib/account-support';
import { setSessionUserLoader } from '@/lib/session-user';
import {
  adminPaymentListSchema,
  ownPaymentSchema,
  ownSubscriptionResponseSchema,
  paymentInstructionsSchema,
} from '../../../../../packages/contracts/src/subscription-payments';
import { resolveEffectivePlan, setPlanLoader, type PlanDoc } from '../../src/lib/plan';
import { claimPayment, requestUpgrade } from '../../src/lib/subscription-payments';
import { confirmPayment, rejectPayment, voidPayment } from '../../src/lib/subscription-payment-admin';
import { addMonthsUtc } from '../../src/lib/subscription-period';

// Sprint 6 EP-14 (S6-B4, D-118): manual subscription payments, downgrade and cancel, on the seller backend: the seller's routes and the signed
// calls of the admin console. The models are stubbed in memory (with the compare-and-set and the unique open-payment index emulated); the real
// plan resolver runs through setPlanLoader. No database.

export const AUTH_SECRET = 'x'.repeat(40);
export const MOD_SECRET = 'm'.repeat(40);
export const A = '65a000000000000000000001';
export const B = '65a000000000000000000002';
export const ADMIN = '65a000000000000000000003';
export const STORE_A = '65a000000000000000000011';
export const STORE_A2 = '65a000000000000000000013';
export const NOW = new Date('2026-11-20T10:00:00.000Z');
export const DAY = 86_400_000;
export const at = (days: number): Date => new Date(NOW.getTime() + days * DAY);

export const limits = (stores: number | null, products: number | null, staffSeats: number | null, apiKeys: number | null) => ({ stores, products, staffSeats, apiKeys, customDomain: false });
export const FREE = { key: 'free', name: 'Free', priceRs: 0, isActive: true, limits: limits(1, 10, 0, 0) };
export const STARTER = { key: 'starter', name: 'Starter', priceRs: 900, isActive: true, limits: limits(2, 100, 1, 1) };
export const GROWTH = { key: 'growth', name: 'Growth', priceRs: 2500, isActive: true, limits: limits(3, null, 3, 3) };
export const PRO = { key: 'pro', name: 'Pro', priceRs: 6000, isActive: true, limits: limits(null, null, null, null) };

export type Row = Record<string, any>;

export const PaymentModel = SubscriptionPayment as any;
export const SubModel = Subscription as any;
export const PlanModel = SubscriptionPlanModel as any;
export const UserModel = User as any;
export const StoreModel = Store as any;
export const ProductModel = Product as any;
export const MemberModel = StoreMember as any;
export const ApiKeyModel = ApiKey as any;
export const SettingsModel = PlatformSettingsModel as any;
export const AuditModel = AuditLog as any;

export let payments: Row[];
export const setPayments = (value: typeof payments): typeof payments => (payments = value);
export let subs: Row[];
export const setSubs = (value: typeof subs): typeof subs => (subs = value);
export let plans: Row[];
export const setPlans = (value: typeof plans): typeof plans => (plans = value);
export let users: Record<string, Row>;
export let storeRows: Array<{ _id: string; owner: string }>;
export const setStoreRows = (value: typeof storeRows): typeof storeRows => (storeRows = value);
export let productCounts: Record<string, number>;
export const setProductCounts = (value: typeof productCounts): typeof productCounts => (productCounts = value);
/** Seats held and live keys, by store id (S8-B4). */
export let seatCounts: Record<string, number>;
export const setSeatCounts = (value: typeof seatCounts): typeof seatCounts => (seatCounts = value);
export let keyCounts: Record<string, number>;
export const setKeyCounts = (value: typeof keyCounts): typeof keyCounts => (keyCounts = value);
export let settingsDoc: Row | null;
export const setSettingsDoc = (value: typeof settingsDoc): typeof settingsDoc => (settingsDoc = value);
export let audits: Row[];
export let seq = 0;
export let clock = 0;
export let failSubscriptionUpdate = false;
export const setFailSubscriptionUpdate = (value: typeof failSubscriptionUpdate): typeof failSubscriptionUpdate => (failSubscriptionUpdate = value);
export let failSubscriptionCreate = false;
export const setFailSubscriptionCreate = (value: typeof failSubscriptionCreate): typeof failSubscriptionCreate => (failSubscriptionCreate = value);
export let tokenA = '';
export let tokenB = '';
export let tokenAdmin = '';
export let restore: () => void = () => {};

export let subscriptionGET: (r: NextRequest) => Promise<Response>;
export let instructionsGET: (r: NextRequest) => Promise<Response>;
export let paymentsPOST: (r: NextRequest) => Promise<Response>;
export let claimPOST: (r: NextRequest) => Promise<Response>;
export let downgradePOST: (r: NextRequest) => Promise<Response>;
export let cancelPOST: (r: NextRequest) => Promise<Response>;
export let internalListGET: (r: NextRequest) => Promise<Response>;
export let confirmPOST: (r: NextRequest) => Promise<Response>;
export let rejectPOST: (r: NextRequest) => Promise<Response>;
export let voidPOST: (r: NextRequest) => Promise<Response>;

before(async () => {
  process.env.SELLER_AUTH_SECRET = AUTH_SECRET;
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  tokenA = await signSession({ sub: A, role: 'seller' }, AUTH_SECRET, SELLER_AUDIENCE);
  tokenB = await signSession({ sub: B, role: 'seller' }, AUTH_SECRET, SELLER_AUDIENCE);
  tokenAdmin = await signSession({ sub: ADMIN, role: 'admin' }, AUTH_SECRET, SELLER_AUDIENCE);
  subscriptionGET = (await import('../../src/app/api/subscription/route')).GET;
  instructionsGET = (await import('../../src/app/api/subscription/instructions/route')).GET;
  paymentsPOST = (await import('../../src/app/api/subscription/payments/route')).POST;
  claimPOST = (await import('../../src/app/api/subscription/payments/claim/route')).POST;
  downgradePOST = (await import('../../src/app/api/subscription/downgrade/route')).POST;
  cancelPOST = (await import('../../src/app/api/subscription/cancel/route')).POST;
  internalListGET = (await import('../../src/app/api/internal/subscription-payments/route')).GET;
  confirmPOST = (await import('../../src/app/api/internal/subscription-payments/confirm/route')).POST;
  rejectPOST = (await import('../../src/app/api/internal/subscription-payments/reject/route')).POST;
  voidPOST = (await import('../../src/app/api/internal/subscription-payments/void/route')).POST;
});

// ------------------------------------------------------------------------------------------------------------------ the in-memory world

export const chain = (value: () => unknown) => {
  const q: any = { select: () => q, sort: () => q, skip: () => q, limit: () => q, lean: async () => value() };
  return q;
};

export const dup = () => Object.assign(new Error('E11000 duplicate key error'), { code: 11000 });

export const matchValue = (actual: unknown, expected: any): boolean => {
  if (expected !== null && typeof expected === 'object' && !(expected instanceof Date) && '$in' in expected) {
    return (expected.$in as unknown[]).some((candidate) => (candidate === null || candidate === undefined ? actual === null || actual === undefined : String(actual) === String(candidate)));
  }
  if (expected === null) return actual === null || actual === undefined;
  return String(actual) === String(expected);
};
export const matches = (row: Row, filter: Row): boolean => Object.entries(filter).every(([key, value]) => matchValue(row[key], value));

/** Emulates findOneAndUpdate: the first row that matches the filter gets $set and $inc, and a copy comes back. null when nothing matches. */
export function update(rows: Row[], filter: Row, change: Row, uniqueOpen: boolean): Row | null {
  const row = rows.find((candidate) => matches(candidate, filter));
  if (!row) return null;
  if (uniqueOpen && change.$set?.isOpen === true && rows.some((other) => other !== row && other.seller === row.seller && other.isOpen === true)) throw dup();
  Object.assign(row, change.$set ?? {});
  row.revision = (row.revision ?? 0) + (change.$inc?.revision ?? 0);
  return { ...row };
}

export function payment(overrides: Row = {}): Row {
  seq += 1;
  return {
    _id: '65a0000000000000000e' + String(seq).padStart(4, '0'),
    seller: A,
    planKey: 'growth',
    amountRs: 2500,
    status: 'requested',
    isOpen: true,
    method: null,
    reference: null,
    proofUrl: null,
    periodStart: null,
    periodEnd: null,
    decidedBy: null,
    decidedAt: null,
    reason: null,
    claimedAt: null,
    subscriptionBefore: null,
    subscriptionRevisionAfter: null,
    revision: 0,
    createdAt: new Date(NOW.getTime() + ++clock * 1000),
    ...overrides,
  };
}

export const claimed = (overrides: Row = {}): Row => payment({ status: 'claimed', method: 'jazzcash', reference: 'TX-1001', claimedAt: at(-1), ...overrides });

export function sub(overrides: Row = {}): Row {
  return { _id: '65a0000000000000000f0001', seller: A, planKey: 'growth', status: 'active', periodStart: at(-10), currentPeriodEnd: at(20), graceUntil: null, trialEndsAt: null, source: 'manual', cancelAtPeriodEnd: false, pendingPlanKey: null, revision: 0, ...overrides };
}

beforeEach(() => {
  process.env.MODERATION_API_SECRET = MOD_SECRET;
  payments = [];
  subs = [];
  plans = [FREE, STARTER, GROWTH, PRO].map((plan) => ({ ...plan }));
  users = { [A]: { _id: A, name: 'Ayesha Khan', email: 'ayesha@example.com' }, [B]: { _id: B, name: 'Bilal Raza', email: 'bilal@example.com' } };
  storeRows = [{ _id: STORE_A, owner: A }];
  productCounts = { [STORE_A]: 4, [STORE_A2]: 2 };
  seatCounts = {};
  keyCounts = {};
  settingsDoc = { paymentInstructions: 'Pay to AoaKhareedLou, IBAN PK00 TEST 0000 0000.', graceDays: 7, trialDays: 0, supportEmail: 'billing@markazify.test', supportPhone: '+92 300 0000000' };
  audits = [];
  failSubscriptionUpdate = false;
  failSubscriptionCreate = false;
  useMemoryAuthLimits();
  setSessionUserLoader(async (id) => ({ role: id === ADMIN ? 'admin' : 'seller', accountStatus: 'active', tokenVersion: 0, emailVerified: true, emailVerifiedAt: new Date() }) as any);
  setPlanLoader(async (ownerId) =>
    resolveEffectivePlan({
      subscription: subs.find((candidate) => String(candidate.seller) === ownerId) ?? null,
      plans: { free: FREE as PlanDoc, starter: STARTER as PlanDoc, growth: GROWTH as PlanDoc, pro: PRO as PlanDoc },
      now: NOW,
      graceDays: 7,
    }),
  );

  const saved = {
    connect: (mongoose as any).connect,
    payment: Object.fromEntries(['find', 'findOne', 'findOneAndUpdate', 'create', 'countDocuments'].map((name) => [name, PaymentModel[name]])),
    sub: Object.fromEntries(['findOne', 'findOneAndUpdate', 'create'].map((name) => [name, SubModel[name]])),
    plan: { findOne: PlanModel.findOne, find: PlanModel.find },
    user: { findById: UserModel.findById, find: UserModel.find },
    store: { find: StoreModel.find, findOne: StoreModel.findOne },
    productAggregate: ProductModel.aggregate,
    memberAggregate: MemberModel.aggregate,
    keyAggregate: ApiKeyModel.aggregate,
    settings: SettingsModel.findOne,
    audit: AuditModel.create,
    referral: (Referral as any).findOne,
    credit: { find: (SubscriptionCredit as any).find, updateMany: (SubscriptionCredit as any).updateMany },
  };
  (mongoose as any).connect = async () => mongoose;
  // S8-B6: nobody here was referred and nobody holds referral months (test/referral-reward.test.ts covers both).
  (Referral as any).findOne = () => chain(() => null);
  (SubscriptionCredit as any).find = () => chain(() => []);
  (SubscriptionCredit as any).updateMany = async () => ({ modifiedCount: 0 });

  // lean() gives a copy, as the real driver does: a later write must not change what an earlier read holds.
  const copyOf = (row: Row | undefined): Row | null => (row ? { ...row } : null);
  PaymentModel.findOne = (filter: Row) => chain(() => copyOf(payments.find((row) => matches(row, filter))));
  PaymentModel.find = (filter: Row) => {
    let list = payments.filter((row) => matches(row, filter));
    const q: any = {
      select: () => q,
      sort: () => {
        list = [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return q;
      },
      skip: (count: number) => {
        list = list.slice(count);
        return q;
      },
      limit: (count: number) => {
        list = list.slice(0, count);
        return q;
      },
      lean: async () => list.map((row) => ({ ...row })),
    };
    return q;
  };
  PaymentModel.countDocuments = async (filter: Row) => payments.filter((row) => matches(row, filter)).length;
  PaymentModel.findOneAndUpdate = (filter: Row, change: Row) => chain(() => update(payments, filter, change, true));
  PaymentModel.create = async (doc: Row) => {
    if (payments.some((row) => row.seller === String(doc.seller) && row.isOpen === true)) throw dup();
    const row = payment({ ...doc, seller: String(doc.seller) });
    payments.push(row);
    return { ...row };
  };

  SubModel.findOne = (filter: Row) => chain(() => copyOf(subs.find((row) => matches(row, filter))));
  SubModel.findOneAndUpdate = (filter: Row, change: Row) =>
    chain(() => {
      if (failSubscriptionUpdate) return null;
      return update(subs, filter, change, false);
    });
  SubModel.create = async (doc: Row) => {
    if (failSubscriptionCreate || subs.some((row) => String(row.seller) === String(doc.seller))) throw dup();
    const row = sub({ ...doc, _id: '65a0000000000000000f1' + String(++seq).padStart(3, '0'), seller: String(doc.seller) });
    subs.push(row);
    return { ...row };
  };

  PlanModel.findOne = (filter: Row) => chain(() => plans.find((row) => row.key === filter.key) ?? null);
  PlanModel.find = (filter: Row) => chain(() => plans.filter((row) => filter.key.$in.includes(row.key)));
  UserModel.findById = (id: unknown) => chain(() => users[String(id)] ?? null);
  UserModel.find = (filter: Row) => chain(() => filter._id.$in.map((id: string) => users[id]).filter(Boolean));
  StoreModel.find = (filter: Row) => chain(() => storeRows.filter((row) => row.owner === String(filter.owner)));
  StoreModel.findOne = (filter: Row) => chain(() => storeRows.find((row) => row.owner === String(filter.owner)) ?? null);
  const groupedFrom = (counts: () => Record<string, number>) => async (pipeline: any[]) =>
    pipeline[0].$match.store.$in.map(String).flatMap((id: string) => (counts()[id] ? [{ _id: id, n: counts()[id] }] : []));
  MemberModel.aggregate = groupedFrom(() => seatCounts);
  ApiKeyModel.aggregate = groupedFrom(() => keyCounts);
  ProductModel.aggregate = async (pipeline: any[]) => {
    const ids: string[] = pipeline[0].$match.store.$in.map(String);
    return ids.map((id) => ({ _id: id, n: productCounts[id] ?? 0 })).filter((row) => row.n > 0);
  };
  SettingsModel.findOne = () => chain(() => settingsDoc);
  AuditModel.create = async (doc: Row) => {
    audits.push(doc);
    return { _id: new mongoose.Types.ObjectId() };
  };

  restore = () => {
    (mongoose as any).connect = saved.connect;
    for (const [name, fn] of Object.entries(saved.payment)) PaymentModel[name] = fn;
    for (const [name, fn] of Object.entries(saved.sub)) SubModel[name] = fn;
    PlanModel.findOne = saved.plan.findOne;
    PlanModel.find = saved.plan.find;
    UserModel.findById = saved.user.findById;
    UserModel.find = saved.user.find;
    StoreModel.find = saved.store.find;
    StoreModel.findOne = saved.store.findOne;
    ProductModel.aggregate = saved.productAggregate;
    MemberModel.aggregate = saved.memberAggregate;
    ApiKeyModel.aggregate = saved.keyAggregate;
    SettingsModel.findOne = saved.settings;
    AuditModel.create = saved.audit;
    (Referral as any).findOne = saved.referral;
    Object.assign(SubscriptionCredit as any, saved.credit);
    setPlanLoader(null);
    setSessionUserLoader(null);
    delete process.env.MODERATION_API_SECRET;
  };
});

afterEach(() => restore());

// ---------------------------------------------------------------------------------------------------------------------------- requests

export const sellerReq = (method: 'GET' | 'POST', path: string, token: string | null, body?: unknown): NextRequest =>
  new NextRequest('http://seller.test' + path, {
    method,
    headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });

export const signed = (method: 'GET' | 'POST', path: string, body?: unknown, secret: string = MOD_SECRET): NextRequest => {
  const raw = body === undefined ? '' : JSON.stringify(body);
  return new NextRequest('http://seller.test' + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...internalRequestHeaders(secret, { method, path, adminId: ADMIN, body: raw }) },
    ...(body === undefined ? {} : { body: raw }),
  });
};

export const json = async (res: Response): Promise<any> => res.json();
export const errorOf = async (res: Response): Promise<{ status: number; code: string | undefined; field: string | undefined; message: string }> => {
  const body = await json(res);
  return { status: res.status, code: body.code, field: body.field, message: body.errors?.[0]?.message ?? '' };
};
