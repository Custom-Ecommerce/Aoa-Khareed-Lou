import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { ApiKey, SELLER_ROLES, Store, signSession } from '@/lib/services';
import type { SellerRole } from '@markaz/auth';
import { SELLER_AUDIENCE } from '@/lib/accounts';
import { generateApiKey } from '../src/lib/api-keys';
import { setMembershipListLoader, setMembershipLoader } from '../src/lib/data-plane';
import { isCapabilityAccess, roleMayCall, routeEntries, type RouteAccess } from '../src/lib/route-capabilities';
import { setSessionUserLoader } from '../src/lib/session-user';

// Sprint 16 (T7, checklist section 8): the WHOLE role matrix against the REAL route handlers. Every entry of the capability map is called without a login, as every seller role, and by a
// stranger. There is no database: a call that passes the gate fails on its first read (never a 403), and a call the gate refuses answers 403 before any read. A route that is added
// without a body in BODIES and answers "invalid" before it looks at the role fails here, so no row of the matrix can be skipped without a word.

const SECRET = 'x'.repeat(40);
const ID = '65a0000000000000000a0099';
const STORE = '65a000000000000000000011';
const FOREIGN_STORE = '65a000000000000000000012';
const STRANGER = '65a000000000000000000019';
const ACCOUNT: Record<SellerRole, string> = {
  owner: '65a000000000000000000001',
  manager: '65a000000000000000000002',
  staff: '65a000000000000000000003',
  support: '65a000000000000000000004',
  cashier: '65a000000000000000000005',
};

const approval = { approverId: ID, pin: '4821' };
const line = { productId: ID, variantId: ID };

/** A valid body for each route that checks its body before it asks who is calling (the documented order: parse, then access). */
const BODIES: Readonly<Record<string, unknown>> = {
  'categories POST': { name: 'Socks' },
  'categories/[id] PATCH': { name: 'Socks' },
  'contactMessages/[id] PATCH': { revision: 0, status: 'read' },
  'contactMessages/[id]/reply POST': { revision: 0, text: 'Thank you for writing.' },
  'discounts POST': { code: 'EID10', type: 'percentage', value: 10 },
  'discounts/[id] PATCH': { value: 10 },
  'inventory/adjust POST': { lines: [{ ...line, delta: 1, reason: 'recount' }] },
  'media/[id] PATCH': { name: 'front.jpg' },
  'mobile/v1/orders/[id]/notes POST': { revision: 0, text: 'Call first' },
  'mobile/v1/orders/[id]/status POST': { revision: 0, status: 'confirmed' },
  'mobile/v1/products/[id]/price POST': { revision: 0, variantId: ID, price: 500 },
  'mobile/v1/products/[id]/stock POST': { revision: 0, variantId: ID, quantity: 1 },
  'orders/[id]/cancel POST': { reason: 'Customer asked' },
  'orders/[id]/notes POST': { text: 'Call first' },
  'orders/[id]/tracking POST': { courier: 'TCS' },
  'orders/[id]/transition POST': { status: 'confirmed' },
  'products POST': { title: 'Cotton socks', categories: [ID], price: 500 },
  'products/[id] PATCH': { title: 'Cotton socks' },
  'returns/[id] PATCH': { status: 'approved' },
  'reviews/[id] PATCH': { reply: 'Thank you' },
  'reviews/[id]/reply POST': { reply: 'Thank you' },
  'storeArticles POST': { title: 'Care guide', content: 'Wash cold.' },
  'storeArticles/[id] PATCH': { revision: 0, title: 'Care guide' },
  'storePages POST': { title: 'About us' },
  'storePages/[id] PATCH': { revision: 0, title: 'About us' },
  'storePages/from-template POST': { template: 'about' },
  'stores/[id] PATCH': { pos: { cashierDiscountLimitPercent: 5 } },
  'stores/[id]/abandoned-carts/[cartId] PATCH': { status: 'contacted' },
  'stores/[id]/api-keys POST': { name: 'Courier', scopes: ['orders:read'] },
  'stores/[id]/blocklist POST': { kind: 'phone', value: '03009990001' },
  'stores/[id]/broadcast POST': { subject: 'Eid sale', message: 'Everything is ten percent off.', expectedCount: 1 },
  'stores/[id]/broadcast/preview POST': { subject: 'Eid sale', message: 'Everything is ten percent off.' },
  'stores/[id]/customers/[key]/note PATCH': { note: 'Prefers calls' },
  'stores/[id]/domain/connect POST': { domain: 'shop.dailysocks.pk' },
  'stores/[id]/orders/[orderId]/confirmation POST': { result: 'confirmed' },
  'stores/[id]/pos/pin PUT': { pin: '4821' },
  'stores/[id]/pos/sales POST': { lines: [{ ...line, qty: 1 }], payments: [{ method: 'cash', amount: 500 }] },
  'stores/[id]/pos/sales/[saleId]/refunds POST': { items: [{ ...line, quantity: 1 }], method: 'cash', reason: 'other', approval },
  'stores/[id]/pos/sales/[saleId]/void POST': { reason: 'Wrong item', approval },
  'stores/[id]/pos/shifts POST': { register: 'Till 1', startingCash: 0 },
  'stores/[id]/pos/shifts/[shiftId]/close POST': { revision: 0, countedCash: 0 },
  'stores/[id]/returns/[returnId]/receive POST': { items: [{ ...line, quantity: 1, restock: true }] },
  'stores/[id]/returns/[returnId]/refund POST': { amount: 100, method: 'cash' },
  'stores/[id]/returns/[returnId]/reject POST': { reason: 'Too late' },
  'stores/[id]/team/[memberId] PATCH': { role: 'staff', revision: 0 },
  'stores/[id]/team/[memberId]/disable POST': { revision: 0 },
  'stores/[id]/team/[memberId]/enable POST': { revision: 0 },
  'stores/[id]/team/[memberId]/remove POST': { revision: 0 },
  'stores/[id]/team/[memberId]/resend POST': { revision: 0 },
  'stores/[id]/team/invite POST': { email: 'new@example.test', role: 'staff' },
};

/** Files: the routes that read a form, not JSON. */
const FORMS: Readonly<Record<string, () => FormData>> = {
  'media POST': () => form('file', 'a.png', 'image/png'),
  'products/import POST': () => form('file', 'a.csv', 'text/csv'),
  'stores/[id]/branding/[kind] POST': () => form('file', 'a.png', 'image/png'),
};
const QUERY: Readonly<Record<string, string>> = { 'inventory/history GET': '?productId=' + ID, 'orders/print GET': '?ids=' + ID };

function form(field: string, name: string, type: string): FormData {
  const data = new FormData();
  data.set('alt', 'A picture');
  data.set(field, new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], name, { type }));
  return data;
}

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
const tokens = new Map<string, string>();
const saved = { connect: mongoose.connect, exists: Store.exists, error: console.error, warn: console.warn, mobile: process.env.MOBILE_API_ENABLED };

async function call(key: string, userId: string | null, storeId: string = STORE, body: unknown = BODIES[key] ?? {}): Promise<Response> {
  const [path, method] = key.split(' ') as [string, string];
  const handler = ((await import('../src/app/api/' + path + '/route')) as Record<string, Handler>)[method]!;
  const params: Record<string, string> = {};
  for (const [, name] of path.matchAll(/\[(\w+)\]/g)) {
    params[name!] = path.startsWith('stores/[id]') && name === 'id' ? storeId : name === 'key' ? '03001234567' : name === 'kind' ? 'logo' : ID;
  }
  const headers: Record<string, string> = { 'x-store-id': storeId };
  if (userId !== null) headers.authorization = 'Bearer ' + tokens.get(userId);
  const data = FORMS[key]?.();
  if (method !== 'GET' && data === undefined) headers['content-type'] = 'application/json';
  headers['idempotency-key'] = 'role-matrix-0001';
  const url = 'http://seller.test/api/' + path.replace(/\[(\w+)\]/g, (_, name: string) => encodeURIComponent(params[name]!)) + (QUERY[key] ?? '');
  const request = new NextRequest(url, { method, headers, ...(method === 'GET' ? {} : { body: data ?? JSON.stringify(body) }) });
  return handler(request, { params: Promise.resolve(params) });
}

const errorCode = async (res: Response): Promise<string | undefined> => {
  const body = (await res.json().catch(() => ({}))) as { code?: string; errors?: Array<{ code?: string }> };
  return body.code ?? body.errors?.[0]?.code;
};
const entries = (wanted: (access: RouteAccess) => boolean): string[] => routeEntries().filter(([, access]) => wanted(access)).map(([key]) => key);
const STORE_ROUTES = entries(isCapabilityAccess);

before(async () => {
  process.env.SELLER_AUTH_SECRET = SECRET;
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  process.env.MOBILE_API_ENABLED = 'true';
  mongoose.set('bufferCommands', false);
  (mongoose as { connect: unknown }).connect = async () => mongoose;
  (Store as { exists: unknown }).exists = async (filter: { _id: unknown; owner: unknown }) => (String(filter._id) === STORE && String(filter.owner) === ACCOUNT.owner ? { _id: STORE } : null);
  console.error = () => {};
  console.warn = () => {};
  setSessionUserLoader(async () => ({ role: 'seller', accountStatus: 'active', tokenVersion: 0, emailVerifiedAt: new Date() }) as never);
  setMembershipListLoader(async () => []);
  setMembershipLoader(async (storeId, userId) => {
    const role = SELLER_ROLES.find((name) => name !== 'owner' && ACCOUNT[name] === userId);
    return storeId === STORE && role !== undefined ? { role } : null;
  });
  for (const userId of [...Object.values(ACCOUNT), STRANGER]) tokens.set(userId, await signSession({ sub: userId, role: 'seller' }, SECRET, SELLER_AUDIENCE));
});

after(() => {
  mongoose.set('bufferCommands', true);
  (mongoose as { connect: unknown }).connect = saved.connect;
  (Store as { exists: unknown }).exists = saved.exists;
  console.error = saved.error;
  console.warn = saved.warn;
  if (saved.mobile === undefined) delete process.env.MOBILE_API_ENABLED;
  else process.env.MOBILE_API_ENABLED = saved.mobile;
  setSessionUserLoader(null);
  setMembershipLoader(null);
  setMembershipListLoader(null);
});

test('without a login every store, account and owner-only route is 401', async () => {
  const wrong: string[] = [];
  const keys = entries((access) => access !== 'public' && access !== 'system');
  assert.ok(keys.length > 150, String(keys.length));
  for (const key of keys) {
    const { status } = await call(key, null);
    if (status !== 401) wrong.push(key + ' -> ' + status);
  }
  assert.deepEqual(wrong, []);
});

test('every store route as every role: a role without the capability is 403 CAPABILITY_DENIED, a role with it is never 401 or 403', async () => {
  const wrong: string[] = [];
  let rows = 0;
  for (const key of STORE_ROUTES) {
    for (const role of SELLER_ROLES) {
      rows += 1;
      const res = await call(key, ACCOUNT[role]);
      const code = await errorCode(res);
      if (roleMayCall(role, key) ? res.status === 401 || res.status === 403 : res.status !== 403 || code !== 'CAPABILITY_DENIED') wrong.push(role + ' ' + key + ' -> ' + res.status + ' ' + (code ?? ''));
    }
  }
  assert.deepEqual(wrong, []);
  assert.equal(rows, STORE_ROUTES.length * 5);
});

test('every store route for a store of somebody else: 403 for the owner and every member of another store, and for an account with no store', async () => {
  const wrong: string[] = [];
  for (const key of STORE_ROUTES) {
    for (const [name, userId, storeId] of [...SELLER_ROLES.map((role) => [role, ACCOUNT[role], FOREIGN_STORE] as const), ['stranger', STRANGER, STORE] as const]) {
      const { status } = await call(key, userId, storeId);
      if (status !== 403) wrong.push(name + ' ' + key + ' -> ' + status);
    }
  }
  assert.deepEqual(wrong, []);
});

test('one settings route, several rights: a manager saves the look, the texts and the tax; payments, fraud, domain and payout are the owner only, also when sent together', async () => {
  const groups: Array<[Record<string, unknown>, SellerRole[]]> = [
    [{ content: { tagline: 'Soft socks' } }, ['owner', 'manager']],
    [{ tax: { enabled: true } }, ['owner', 'manager']],
    [{ pos: { cashierDiscountLimitPercent: 5 } }, ['owner', 'manager']],
    [{ theme: { activeTheme: 'milli' } }, ['owner', 'manager']],
    [{ payments: { codEnabled: true } }, ['owner']],
    [{ fraud: { codConfirmation: 'all' } }, ['owner']],
    [{ domain: { redirectToCustomDomain: true } }, ['owner']],
    [{ payout: null }, ['owner']],
    [{ content: { tagline: 'Soft socks' }, payout: null }, ['owner']],
  ];
  for (const [body, allowed] of groups) {
    for (const role of SELLER_ROLES) {
      const { status } = await call('stores/[id] PATCH', ACCOUNT[role], STORE, body);
      assert.equal(status === 403, !allowed.includes(role), role + ' ' + Object.keys(body).join('+') + ' -> ' + status);
      assert.notEqual(status, 400, Object.keys(body).join('+'));
    }
  }
});

test('a machine route never serves a seller session, whatever the role', async () => {
  const wrong: string[] = [];
  const keys = entries((access) => access === 'system');
  assert.ok(keys.length > 40, String(keys.length));
  for (const key of keys) {
    for (const userId of [null, ACCOUNT.owner, ACCOUNT.cashier]) {
      const { status } = await call(key, userId);
      if (![401, 403, 503].includes(status)) wrong.push(key + ' -> ' + status);
    }
  }
  assert.deepEqual(wrong, []);
});

test('the public API v1 needs an API key: none, a seller session and a made-up key are all 401', async () => {
  // The key table answers "no such key"; an unreachable one is a 503 by design (api-v1.test.ts).
  const model = ApiKey as unknown as { findOne: unknown };
  const findOne = model.findOne;
  const query = { select: () => query, lean: async () => null };
  model.findOne = () => query;
  tokens.set('made-up', generateApiKey().token);
  try {
    const keys = entries((access) => access === 'public').filter((name) => name.startsWith('v1/'));
    assert.equal(keys.length, 4);
    for (const key of keys) for (const who of [null, ACCOUNT.owner, 'made-up']) assert.equal((await call(key, who)).status, 401, key + ' ' + who);
  } finally {
    model.findOne = findOne;
  }
});

test('the phone routes answer 404 to every role while MOBILE_API_ENABLED is not set', async () => {
  delete process.env.MOBILE_API_ENABLED;
  try {
    const keys = routeEntries().map(([key]) => key).filter((key) => key.startsWith('mobile/'));
    assert.ok(keys.length > 20, String(keys.length));
    for (const key of keys) for (const userId of [null, ACCOUNT.owner, ACCOUNT.cashier]) assert.equal((await call(key, userId)).status, 404, key);
  } finally {
    process.env.MOBILE_API_ENABLED = 'true';
  }
});
