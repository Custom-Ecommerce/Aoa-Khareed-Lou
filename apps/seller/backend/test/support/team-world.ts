// S13-B3: the shared world of the team tests (split from test/team.test.ts): imports, stubs, hooks and helpers.
// Every *.test.ts that imports this file gets the same before/beforeEach/afterEach hooks the single file had.

import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { AuditLog, NotificationOutbox, signSession, Store, StoreMember, User } from '@/lib/services';
import { SELLER_AUDIENCE } from '@/lib/accounts';
import { resolveStoreAccess, setMembershipListLoader, setMembershipLoader } from '../../src/lib/data-plane';
import { setPlanLoader } from '../../src/lib/plan';
import { setSessionUserLoader } from '../../src/lib/session-user';
import { textConditionsHold } from './text-condition';

// Sprint 8 (S8-B2, D-118): a store's team: the invite flow, the owner-only team routes, membership checked on every request, the roles of the settings groups
// (tax: owner and manager), the workspace list with roles. Models are in memory; no database; email goes to the stubbed outbox.

export const SECRET = 'x'.repeat(40);
export const OWNER = '65a000000000000000000001';
export const OWNER_B = '65a000000000000000000002';
export const MANAGER = '65a000000000000000000003';
export const STAFF = '65a000000000000000000004';
export const SUPPORT = '65a000000000000000000005';
export const STRANGER = '65a000000000000000000006';
export const INVITEE = '65a000000000000000000007';
export const ADMIN = '65a000000000000000000009';
export const STORE_A = '65a000000000000000000011';
export const STORE_B = '65a000000000000000000012';
export const T0 = new Date('2026-11-14T10:00:00Z');

export const StoreModel = Store as any;
export const MemberModel = StoreMember as any;
export const UserModel = User as any;
export const AuditModel = AuditLog as any;
export const OutboxModel = NotificationOutbox as any;

export type Row = Record<string, any>;
export let stores: Record<string, Row>;
export let users: Record<string, Row>;
export let members: Row[];
export let audits: Row[];
export let outbox: Row[];
export let seatLimit: number | null;
export const setSeatLimit = (value: typeof seatLimit): typeof seatLimit => (seatLimit = value);
export let tokens: Record<string, string> = {};
export let restore: () => void = () => {};
export let seq = 0;

export type Handler = (r: NextRequest, c: any) => Promise<Response>;
export let teamGET: Handler;
export let inviteRoute: Handler;
export let memberPATCH: Handler;
export let resendPOST: Handler;
export let disablePOST: Handler;
export let enablePOST: Handler;
export let removePOST: Handler;
export let acceptPOST: Handler;
export let infoGET: Handler;
export let settingsPATCH: Handler;
export let settingsGET: Handler;
export let workspaceGET: Handler;
export let meGET: Handler;

before(async () => {
  process.env.SELLER_AUTH_SECRET = SECRET;
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  for (const [name, id, role] of [['owner', OWNER, 'seller'], ['ownerB', OWNER_B, 'seller'], ['manager', MANAGER, 'seller'], ['staff', STAFF, 'seller'], ['support', SUPPORT, 'seller'], ['stranger', STRANGER, 'seller'], ['invitee', INVITEE, 'seller'], ['admin', ADMIN, 'admin']] as const) {
    tokens[name] = await signSession({ sub: id, role }, SECRET, SELLER_AUDIENCE);
  }
  teamGET = (await import('../../src/app/api/stores/[id]/team/route')).GET as Handler;
  inviteRoute = (await import('../../src/app/api/stores/[id]/team/invite/route')).POST as Handler;
  memberPATCH = (await import('../../src/app/api/stores/[id]/team/[memberId]/route')).PATCH as Handler;
  resendPOST = (await import('../../src/app/api/stores/[id]/team/[memberId]/resend/route')).POST as Handler;
  disablePOST = (await import('../../src/app/api/stores/[id]/team/[memberId]/disable/route')).POST as Handler;
  enablePOST = (await import('../../src/app/api/stores/[id]/team/[memberId]/enable/route')).POST as Handler;
  removePOST = (await import('../../src/app/api/stores/[id]/team/[memberId]/remove/route')).POST as Handler;
  acceptPOST = (await import('../../src/app/api/team/accept/route')).POST as Handler;
  infoGET = (await import('../../src/app/api/team/invite/route')).GET as Handler;
  settingsPATCH = (await import('../../src/app/api/stores/[id]/route')).PATCH as Handler;
  settingsGET = (await import('../../src/app/api/stores/[id]/settings/route')).GET as Handler;
  workspaceGET = (await import('../../src/app/api/workspace/route')).GET as Handler;
  meGET = (await import('../../src/app/api/users/me/route')).GET as Handler;
});

// ------------------------------------------------------------------------------------------------------------ the in-memory world

export const chain = (value: () => unknown) => {
  const q: any = { select: () => q, sort: () => q, lean: async () => value() };
  return q;
};
export const clone = <T>(value: T): T => structuredClone(value);
/** ObjectIds become their hex text, as the stubs compare ids as text. */
export const flat = (doc: Row): Row => Object.fromEntries(Object.entries(doc).map(([key, value]) => [key, value instanceof mongoose.Types.ObjectId ? String(value) : value]));
export const dup = () => Object.assign(new Error('E11000 duplicate key error'), { code: 11000 });
export const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

export function matches(row: Row, filter: Row): boolean {
  return Object.entries(filter).every(([key, wanted]: [string, any]) => {
    if (key === '$and') return textConditionsHold(row, wanted);
    if (wanted && typeof wanted === 'object' && !(wanted instanceof Date) && !(wanted instanceof mongoose.Types.ObjectId)) {
      if ('$in' in wanted) return wanted.$in.map(String).includes(String(row[key]));
      if ('$gt' in wanted) return row[key] instanceof Date && row[key].getTime() > wanted.$gt.getTime();
      if ('$ne' in wanted) return String(row[key]) !== String(wanted.$ne);
    }
    return String(row[key]) === String(wanted);
  });
}

beforeEach(() => {
  seq = 0;
  stores = {
    [STORE_A]: { _id: STORE_A, owner: OWNER, slug: 'zara', name: 'Zara Lawn', status: 'active', storefront: { deliveryRate: 250 }, paymentSettings: {}, updatedAt: T0 },
    [STORE_B]: { _id: STORE_B, owner: OWNER_B, slug: 'bilal', name: 'Bilal Shoes', status: 'active', storefront: {}, paymentSettings: {}, updatedAt: T0 },
  };
  users = {
    [OWNER]: { _id: OWNER, email: 'owner@zara.pk', name: 'Ayesha Khan' },
    [OWNER_B]: { _id: OWNER_B, email: 'owner@bilal.pk', name: 'Bilal' },
    [MANAGER]: { _id: MANAGER, email: 'manager@zara.pk', name: 'Mona' },
    [STAFF]: { _id: STAFF, email: 'staff@zara.pk', name: 'Sami' },
    [SUPPORT]: { _id: SUPPORT, email: 'support@zara.pk', name: 'Sana' },
    [STRANGER]: { _id: STRANGER, email: 'stranger@x.pk', name: 'Nobody' },
    [INVITEE]: { _id: INVITEE, email: 'new@zara.pk', name: 'Newcomer' },
  };
  members = [];
  audits = [];
  outbox = [];
  seatLimit = 3;
  process.env.APP_BASE_URL_SELLER = 'https://seller.ourplatform.pk';
  delete process.env.EMAIL_PROVIDER;
  delete process.env.STOREFRONT_URL;
  delete process.env.REVALIDATE_SECRET;

  const savedReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
  const saved = {
    connect: (mongoose as any).connect,
    store: Object.fromEntries(['findById', 'findOne', 'findOneAndUpdate', 'exists', 'find'].map((m) => [m, StoreModel[m]])),
    member: Object.fromEntries(['find', 'findOne', 'create', 'findOneAndUpdate', 'findOneAndDelete', 'countDocuments'].map((m) => [m, MemberModel[m]])),
    user: Object.fromEntries(['findById', 'find'].map((m) => [m, UserModel[m]])),
    audit: AuditModel.create,
    outbox: Object.fromEntries(['create', 'findOne', 'findOneAndUpdate'].map((m) => [m, OutboxModel[m]])),
  };
  (mongoose as any).connect = async () => mongoose;
  // An open connection: the outbox and the plan checks run. Every model the routes touch is stubbed below.
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
  setSessionUserLoader(async (id: string) => ({ role: id === ADMIN ? 'admin' : 'seller', accountStatus: 'active', tokenVersion: 0, emailVerifiedAt: T0 }) as never);
  setPlanLoader(async () => ({ key: 'growth', name: 'Growth', status: 'active', limits: { stores: 3, products: null, staffSeats: seatLimit, apiKeys: 1, customDomain: true } }) as never);
  // The member row is read from the live array on every request (never cached): the seam of data-plane.ts.
  setMembershipLoader(async (storeId, userId) => members.find((m) => String(m.store) === storeId && String(m.user) === userId && m.status === 'active') ?? null);
  setMembershipListLoader(async (userId) => members.filter((m) => String(m.user) === userId && m.status === 'active').map((m) => ({ store: m.store, role: m.role })));

  StoreModel.findById = (id: unknown) => chain(() => (stores[String(id)] ? clone(stores[String(id)]) : null));
  StoreModel.exists = async (filter: any) => (stores[String(filter._id)] && String(stores[String(filter._id)]!.owner) === String(filter.owner) ? { _id: filter._id } : null);
  StoreModel.findOne = (filter: any) =>
    chain(() => {
      if (filter._id !== undefined) return stores[String(filter._id)] ? clone(stores[String(filter._id)]) : null;
      const row = Object.values(stores).find((s) => String(s.owner) === String(filter.owner));
      return row ? clone(row) : null;
    });
  StoreModel.find = (filter: any) =>
    chain(() =>
      Object.values(stores)
        .filter((s) => (filter.owner !== undefined ? String(s.owner) === String(filter.owner) : (filter._id?.$in ?? []).map(String).includes(String(s._id))))
        .map(clone),
    );
  StoreModel.findOneAndUpdate = (filter: any, update: any) =>
    chain(() => {
      const row = stores[String(filter._id)];
      if (!row || String(row.owner) !== String(filter.owner)) return null;
      if ('updatedAt' in filter && row.updatedAt.getTime() !== filter.updatedAt.getTime()) return null;
      Object.assign(row, clone(update.$set ?? {}));
      row.updatedAt = new Date(row.updatedAt.getTime() + 1000);
      return clone(row);
    });

  MemberModel.find = (filter: any) => chain(() => members.filter((m) => matches(m, filter)).map(clone));
  MemberModel.findOne = (filter: any) => chain(() => {
    const row = members.find((m) => matches(m, filter));
    return row ? clone(row) : null;
  });
  MemberModel.countDocuments = async (filter: any) => members.filter((m) => matches(m, filter)).length;
  MemberModel.create = async (doc: Row) => {
    if (doc.status === 'invited' && members.some((m) => String(m.store) === String(doc.store) && m.email === doc.email && m.status === 'invited')) throw dup();
    if (doc.tokenHash && members.some((m) => m.tokenHash === doc.tokenHash)) throw dup();
    seq += 1;
    const row = { _id: '65a0000000000000000b' + String(seq).padStart(4, '0'), createdAt: new Date(T0.getTime() + seq * 1000), updatedAt: T0, ...clone(flat(doc)) };
    members.push(row);
    return clone(row);
  };
  MemberModel.findOneAndUpdate = (filter: any, update: any) =>
    chain(() => {
      const row = members.find((m) => matches(m, filter));
      if (!row) return null;
      const set = flat(update.$set ?? {});
      const next = set.user;
      if (next !== undefined && members.some((m) => m !== row && String(m.store) === String(row.store) && String(m.user) === String(next))) throw dup();
      Object.assign(row, clone(set));
      for (const key of Object.keys(update.$unset ?? {})) delete row[key];
      for (const [key, by] of Object.entries(update.$inc ?? {})) row[key] = (row[key] ?? 0) + (by as number);
      return clone(row);
    });
  MemberModel.findOneAndDelete = (filter: any) =>
    chain(() => {
      const index = members.findIndex((m) => matches(m, filter));
      if (index < 0) return null;
      return clone(members.splice(index, 1)[0]!);
    });

  UserModel.findById = (id: unknown) => chain(() => (users[String(id)] ? clone(users[String(id)]) : null));
  UserModel.find = (filter: any) => chain(() => Object.values(users).filter((u) => (filter._id?.$in ?? []).map(String).includes(String(u._id))).map(clone));
  AuditModel.create = async (doc: Row) => {
    audits.push(doc);
    return { _id: new mongoose.Types.ObjectId() };
  };
  OutboxModel.create = async (doc: Row) => {
    if (doc.dedupeKey !== undefined && outbox.some((r) => r.dedupeKey === doc.dedupeKey)) throw dup();
    const row = { _id: new mongoose.Types.ObjectId(), ...doc };
    outbox.push(row);
    return row;
  };
  OutboxModel.findOne = (filter: any) => chain(() => outbox.find((r) => r.dedupeKey === filter.dedupeKey) ?? null);
  // The first send claims nothing, so the provider is never asked.
  OutboxModel.findOneAndUpdate = () => chain(() => null);

  restore = () => {
    (mongoose as any).connect = saved.connect;
    if (savedReadyState) Object.defineProperty(mongoose.connection, 'readyState', savedReadyState);
    else delete (mongoose.connection as unknown as Row).readyState;
    for (const [m, fn] of Object.entries(saved.store)) StoreModel[m] = fn;
    for (const [m, fn] of Object.entries(saved.member)) MemberModel[m] = fn;
    for (const [m, fn] of Object.entries(saved.user)) UserModel[m] = fn;
    AuditModel.create = saved.audit;
    for (const [m, fn] of Object.entries(saved.outbox)) OutboxModel[m] = fn;
    setSessionUserLoader(null);
    setPlanLoader(null);
    setMembershipLoader(null);
    setMembershipListLoader(null);
  };
});

afterEach(() => restore());

// ------------------------------------------------------------------------------------------------------------ helpers

export const sha = (raw: string) => createHash('sha256').update(raw, 'utf8').digest('hex');

export function call(handler: Handler, method: string, path: string, options: { token?: string | null; body?: unknown; store?: string; memberId?: string; headers?: Record<string, string> } = {}) {
  const token = options.token === undefined ? tokens.owner : options.token;
  const headers: Record<string, string> = { 'content-type': 'application/json', ...(options.headers ?? {}) };
  if (token) headers.authorization = 'Bearer ' + token;
  const store = options.store ?? STORE_A;
  return handler(
    new NextRequest('http://seller.test' + path, { method, headers, body: options.body === undefined ? undefined : typeof options.body === 'string' ? options.body : JSON.stringify(options.body) }),
    { params: Promise.resolve({ id: store, ...(options.memberId === undefined ? {} : { memberId: options.memberId }) }) },
  );
}

export const json = async (res: Response) => (await res.json()) as any;
export const team = (options: Parameters<typeof call>[3] = {}) => call(teamGET, 'GET', '/api/stores/' + (options.store ?? STORE_A) + '/team', options);
export const invite = (body: unknown, options: Parameters<typeof call>[3] = {}) => call(inviteRoute, 'POST', '/api/stores/' + (options.store ?? STORE_A) + '/team/invite', { ...options, body });
export const member = (action: 'resend' | 'disable' | 'enable' | 'remove' | 'role', id: string, body: unknown, options: Parameters<typeof call>[3] = {}) => {
  const handler = { resend: resendPOST, disable: disablePOST, enable: enablePOST, remove: removePOST, role: memberPATCH }[action];
  const path = '/api/stores/' + (options.store ?? STORE_A) + '/team/' + id + (action === 'role' ? '' : '/' + action);
  return call(handler, action === 'role' ? 'PATCH' : 'POST', path, { ...options, memberId: id, body });
};
export const accept = (token: unknown, who: string | null = 'invitee') => call(acceptPOST, 'POST', '/api/team/accept', { token: who === null ? null : tokens[who], body: { token } });
export const info = (token: string | null) =>
  call(infoGET, 'GET', '/api/team/invite' + (token === null ? '' : '?token=' + encodeURIComponent(token)), { token: null });
export const patch = (body: unknown, who: string, store = STORE_A) => call(settingsPATCH, 'PATCH', '/api/stores/' + store, { token: tokens[who], store, body });

/** Seeds an active member of STORE_A. */
export function seedMember(user: string, role: string, status = 'active', fields: Row = {}): Row {
  seq += 1;
  const row = {
    _id: '65a0000000000000000c' + String(seq).padStart(4, '0'),
    store: STORE_A,
    user,
    email: users[user]!.email,
    role,
    status,
    invitedBy: OWNER,
    revision: 0,
    createdAt: new Date(T0.getTime() + seq * 1000),
    updatedAt: T0,
    ...fields,
  };
  members.push(row);
  return row;
}

/** Invites an address through the route and returns the raw token read out of the queued email (as the invitee would from the link). */
export async function inviteAndToken(email: string, role = 'manager', options: Parameters<typeof call>[3] = {}): Promise<{ id: string; raw: string; revision: number }> {
  const res = await invite({ email, role }, options);
  assert.equal(res.status, 201);
  await settle();
  const body = await json(res);
  const mail = outbox.filter((r) => r.template === 'staff_invite' && r.to === email.toLowerCase()).at(-1)!;
  const raw = /accept-invite\?token=([A-Za-z0-9_-]{43})/.exec(mail.bodyText)![1]!;
  return { id: body.member.id, raw, revision: body.member.revision };
}
