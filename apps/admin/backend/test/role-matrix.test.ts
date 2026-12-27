import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { ADMIN_LEVELS, adminCan, type AdminCapability, type AdminLevel } from '@markaz/auth/admin-levels';
import { User, signSession } from '@/lib/workspace';
import { ADMIN_AUDIENCE } from '@/lib/admin-auth';

// Sprint 16 (T7, checklist section 8): the WHOLE admin matrix against the REAL route handlers. The table below is written out by hand, so a route that changes its capability, or a new
// route, fails here until somebody decides who may call it. There is no database: a call that passes the gate fails on its first read (never a 403).

const SECRET = 'x'.repeat(40);
const ID = '65a0000000000000000a0099';
const USER = '65a000000000000000000001';

const ROUTES: Readonly<Record<string, AdminCapability | 'any-admin' | 'public' | 'machine'>> = {
  'admin/audit GET': 'audit.read',
  'admin/audit/export GET': 'audit.export',
  'admin/commission/default GET': 'commission.read',
  'admin/commission/default PUT': 'commission.write',
  'admin/commission/history GET': 'commission.read',
  'admin/commission/ledger GET': 'commission.read',
  'admin/commission/rates GET': 'commission.read',
  'admin/commission/report GET': 'commission.read',
  'admin/commission/stores/[id] DELETE': 'commission.write',
  'admin/commission/stores/[id] GET': 'commission.read',
  'admin/commission/stores/[id] PUT': 'commission.write',
  'admin/contact-messages GET': 'contact.read',
  'admin/contact-messages/[id] GET': 'contact.read',
  'admin/contact-messages/[id]/status POST': 'contact.read',
  'admin/invite/accept POST': 'public',
  'admin/me GET': 'any-admin',
  'admin/mobile/v1/auth/login POST': 'public',
  'admin/mobile/v1/auth/logout POST': 'public',
  'admin/mobile/v1/auth/refresh POST': 'public',
  'admin/mobile/v1/devices GET': 'any-admin',
  'admin/mobile/v1/devices/[id]/revoke POST': 'any-admin',
  'admin/mobile/v1/devices/push-token POST': 'any-admin',
  'admin/mobile/v1/push-settings GET': 'any-admin',
  'admin/mobile/v1/push-settings PATCH': 'any-admin',
  'admin/notifications/failed GET': 'sync.manage',
  'admin/notifications/retry POST': 'sync.manage',
  'admin/orders GET': 'orders.read',
  'admin/orders/[id] GET': 'orders.read',
  'admin/overview GET': 'overview.read',
  'admin/overview/traffic GET': 'overview.read',
  'admin/password/forgot POST': 'public',
  'admin/password/reset POST': 'public',
  'admin/payouts GET': 'payouts.manage',
  'admin/payouts POST': 'payouts.manage',
  'admin/payouts/[id]/finish POST': 'payouts.manage',
  'admin/payouts/[id]/void POST': 'payouts.manage',
  'admin/payouts/balances GET': 'payouts.manage',
  'admin/payouts/details POST': 'payouts.manage',
  'admin/platform-appearance GET': 'settings.read',
  'admin/platform-appearance PUT': 'settings.appearance.write',
  'admin/products GET': 'products.moderate',
  'admin/products/[action] POST': 'products.moderate',
  'admin/referrals GET': 'referrals.read',
  'admin/referrals/export GET': 'referrals.read',
  'admin/retention POST': 'settings.write',
  'admin/reviews GET': 'reviews.moderate',
  'admin/reviews/[action] POST': 'reviews.moderate',
  'admin/sellers GET': 'sellers.read',
  'admin/sellers/[id]/status POST': 'sellers.status',
  'admin/sellers/[id]/store-limit GET': 'sellers.read',
  'admin/sellers/[id]/store-limit POST': 'sellers.store_limit',
  'admin/sellers/plans GET': 'sellers.read',
  'admin/session POST': 'public',
  'admin/settings GET': 'settings.read',
  'admin/settings PATCH': 'settings.write',
  'admin/site-content GET': 'content.read',
  'admin/site-content/[key] GET': 'content.read',
  'admin/site-content/[key] PUT': 'content.write',
  'admin/site-content/[key]/preview POST': 'content.read',
  'admin/site-content/[key]/publish POST': 'content.publish',
  'admin/site-content/[key]/restore POST': 'content.write',
  'admin/site-content/[key]/unpublish POST': 'content.publish',
  'admin/site-content/media POST': 'content.write',
  'admin/storefront-banner GET': 'settings.read',
  'admin/storefront-banner PUT': 'platform_banner.write',
  'admin/stores GET': 'stores.read',
  'admin/stores/[id] GET': 'stores.read',
  'admin/stores/[id]/status POST': 'stores.status',
  'admin/subscription-payments GET': 'payments.read',
  'admin/subscription-payments/[id]/confirm POST': 'payments.decide',
  'admin/subscription-payments/[id]/proof GET': 'payments.decide',
  'admin/subscription-payments/[id]/reject POST': 'payments.decide',
  'admin/subscription-payments/[id]/void POST': 'payments.void',
  'admin/subscription-plans GET': 'plans.read',
  'admin/subscription-plans POST': 'plans.write',
  'admin/subscription-plans/[id] PATCH': 'plans.write',
  'admin/subscription-plans/[id]/archive POST': 'plans.write',
  'admin/sync/outbox GET': 'sync.read',
  'admin/sync/retry POST': 'sync.manage',
  'admin/tickets GET': 'tickets.read',
  'admin/tickets/[id] GET': 'tickets.read',
  'admin/tickets/[id]/reply POST': 'tickets.reply',
  'admin/tickets/[id]/status POST': 'tickets.reply',
  'admin/users GET': 'users.manage',
  'admin/users POST': 'users.manage',
  'admin/users/[id]/disable POST': 'users.manage',
  'admin/users/[id]/enable POST': 'users.manage',
  'admin/users/[id]/level POST': 'users.manage',
  'admin/users/[id]/reset-second-factor POST': 'users.manage',
  'internal/governance/update POST': 'machine',
  'internal/notifications/flush GET': 'machine',
  'internal/notifications/flush POST': 'machine',
  'internal/stores/go-live POST': 'machine',
  'internal/stripe/checkout-session POST': 'machine',
  'internal/sync/digest POST': 'machine',
  'internal/sync/drain GET': 'machine',
  'internal/sync/drain POST': 'machine',
  'internal/sync/receive POST': 'machine',
  'internal/sync/repair POST': 'machine',
  'webhooks/stripe POST': 'machine',
};

/** The levels of the owner's checklist (8.7 to 8.10), written out: a change of the matrix in packages/auth has to be made here too. */
const LEVELS: Readonly<Record<string, readonly AdminLevel[]>> = {
  'overview.read': ['owner', 'finance', 'operations'],
  'orders.read': ['owner', 'customer_support'],
  'sellers.read': ['owner', 'operations', 'customer_support'],
  'sellers.status': ['owner', 'operations'],
  'sellers.store_limit': ['owner', 'operations'],
  'stores.read': ['owner', 'operations'],
  'stores.status': ['owner', 'operations'],
  'products.moderate': ['owner'],
  'reviews.moderate': ['owner'],
  'plans.read': ['owner', 'finance', 'operations'],
  'plans.write': ['owner'],
  'settings.read': ['owner', 'operations'],
  'settings.write': ['owner'],
  'settings.appearance.write': ['owner'],
  'platform_banner.write': ['owner'],
  'payments.read': ['owner', 'finance'],
  'payments.decide': ['owner', 'finance'],
  'payments.void': ['owner'],
  'payouts.manage': ['owner', 'finance'],
  'commission.read': ['owner', 'finance'],
  'commission.write': ['owner', 'finance'],
  'referrals.read': ['owner', 'finance'],
  'sync.read': ['owner', 'operations'],
  'sync.manage': ['owner', 'operations'],
  'audit.read': ['owner'],
  'audit.export': ['owner'],
  'users.manage': ['owner'],
  'tickets.read': ['owner', 'customer_support'],
  'tickets.reply': ['owner', 'customer_support'],
  'contact.read': ['owner', 'customer_support'],
  'content.read': ['owner', 'finance', 'operations', 'customer_support'],
  'content.write': ['owner', 'operations', 'customer_support'],
  'content.publish': ['owner', 'operations'],
  'legal.publish': ['owner'],
};

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
const API = path.join(process.cwd(), 'src', 'app', 'api');
const UserModel = User as unknown as { findById: unknown };
const saved = { sync: process.env.SYNC_HMAC_SECRET, stripe: process.env.STRIPE_SECRET_KEY, webhook: process.env.STRIPE_WEBHOOK_SECRET, connect: mongoose.connect, findById: UserModel.findById, error: console.error, warn: console.warn, mobile: process.env.MOBILE_API_ENABLED };
let level: string | undefined = 'owner';
let adminToken = '';
let sellerToken = '';

async function call(key: string, token: string | null): Promise<Response> {
  const [route, method] = key.split(' ') as [string, string];
  const handler = ((await import('../src/app/api/' + route + '/route')) as Record<string, Handler>)[method]!;
  const params: Record<string, string> = {};
  for (const [, name] of route.matchAll(/\[(\w+)\]/g)) params[name!] = name === 'key' ? 'home' : name === 'action' ? (route.includes('reviews') ? 'hide' : 'takedown') : ID;
  const headers: Record<string, string> = method === 'GET' ? {} : { 'content-type': 'application/json' };
  if (token !== null) headers.authorization = 'Bearer ' + token;
  const url = 'http://admin.test/api/' + route.replace(/\[(\w+)\]/g, (_, name: string) => params[name]!);
  return handler(new Request(url, { method, headers, ...(method === 'GET' ? {} : { body: '{}' }) }), { params: Promise.resolve(params) });
}
const keysOf = (wanted: (access: string) => boolean): string[] => Object.entries(ROUTES).filter(([, access]) => wanted(access)).map(([key]) => key);
const isCapability = (access: string): boolean => access.includes('.');

before(async () => {
  process.env.ADMIN_AUTH_SECRET = SECRET;
  process.env.MONGODB_URI = 'mongodb://stub.invalid/admin';
  process.env.MOBILE_API_ENABLED = 'true';
  process.env.SYNC_HMAC_SECRET = SECRET;
  // The Stripe webhook needs a key to load; this one can call nothing.
  process.env.STRIPE_SECRET_KEY = 'sk_test_role_matrix';
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  mongoose.set('bufferCommands', false);
  (mongoose as { connect: unknown }).connect = async () => mongoose;
  const row = () => ({ _id: USER, role: 'admin', adminLevel: level, accountStatus: 'active', tokenVersion: 0, emailVerifiedAt: new Date(), name: 'A', email: 'a@example.test' });
  const query = { select: () => query, lean: async () => row() };
  // The record a route asks for (ID) is a seller; everybody else is the admin who is calling.
  const seller = { _id: ID, role: 'seller', accountStatus: 'active', name: 'S', email: 's@example.test' };
  const target = { select: () => target, lean: async () => seller };
  UserModel.findById = (id: unknown) => (String(id) === ID ? target : query);
  console.error = () => {};
  console.warn = () => {};
  adminToken = await signSession({ sub: USER, role: 'admin' }, SECRET, ADMIN_AUDIENCE);
  sellerToken = await signSession({ sub: USER, role: 'seller' }, SECRET, 'seller-backend');
});

after(() => {
  mongoose.set('bufferCommands', true);
  (mongoose as { connect: unknown }).connect = saved.connect;
  UserModel.findById = saved.findById;
  console.error = saved.error;
  console.warn = saved.warn;
  if (saved.sync === undefined) delete process.env.SYNC_HMAC_SECRET;
  else process.env.SYNC_HMAC_SECRET = saved.sync;
  if (saved.stripe === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = saved.stripe;
  if (saved.webhook === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = saved.webhook;
  if (saved.mobile === undefined) delete process.env.MOBILE_API_ENABLED;
  else process.env.MOBILE_API_ENABLED = saved.mobile;
});

test('the table names every route of the admin backend and nothing else', () => {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === 'route.ts') {
        const route = path.relative(API, dir).split(path.sep).join('/');
        for (const [, method] of fs.readFileSync(full, 'utf8').matchAll(/export (?:async function|function|const) (GET|POST|PUT|PATCH|DELETE)\b/g)) found.push(route + ' ' + method);
      }
    }
  };
  walk(API);
  assert.deepEqual(found.sort(), Object.keys(ROUTES).sort());
});

test('the four levels hold exactly the rights the checklist gives them', () => {
  for (const [capability, allowed] of Object.entries(LEVELS)) assert.deepEqual(ADMIN_LEVELS.filter((name) => adminCan(name, capability as AdminCapability)), ADMIN_LEVELS.filter((name) => allowed.includes(name)), capability);
  for (const access of Object.values(ROUTES)) if (isCapability(access)) assert.ok(access in LEVELS, access);
});

test('every admin route as every level: 403 CAPABILITY_REQUIRED without the right, never 401 or 403 with it', async () => {
  const wrong: string[] = [];
  for (const name of ADMIN_LEVELS) {
    level = name;
    for (const key of keysOf((access) => isCapability(access) || access === 'any-admin')) {
      const access = ROUTES[key]!;
      const allowed = access === 'any-admin' || LEVELS[access]!.includes(name);
      const res = await call(key, adminToken);
      const body = (await res.json().catch(() => ({}))) as { code?: string };
      const phoneOnly = body.code === 'PHONE_ONLY';
      if (allowed ? (res.status === 401 || res.status === 403) && !phoneOnly : res.status !== 403 || body.code !== 'CAPABILITY_REQUIRED') wrong.push(name + ' ' + key + ' -> ' + res.status + ' ' + (body.code ?? ''));
    }
  }
  assert.deepEqual(wrong, []);
});

test('no login, a seller session, a made-up token and an unknown level open nothing', async () => {
  const wrong: string[] = [];
  for (const key of keysOf((access) => isCapability(access) || access === 'any-admin')) {
    level = 'owner';
    for (const [name, token] of [['none', null], ['seller', sellerToken], ['made up', 'abc.def.ghi']] as const) {
      const { status } = await call(key, token);
      if (status !== 401) wrong.push(name + ' ' + key + ' -> ' + status);
    }
    level = 'super';
    const { status } = await call(key, adminToken);
    if (status !== 403) wrong.push('unknown level ' + key + ' -> ' + status);
  }
  assert.deepEqual(wrong, []);
});

test('a machine route never serves an admin session, not even the owner', async () => {
  level = 'owner';
  for (const key of keysOf((access) => access === 'machine')) {
    for (const token of [null, adminToken]) {
      const { status } = await call(key, token);
      assert.ok([400, 401, 403, 404, 503].includes(status), key + ' -> ' + status);
    }
  }
});

test('the phone routes answer 404 to every level while MOBILE_API_ENABLED is not set', async () => {
  delete process.env.MOBILE_API_ENABLED;
  try {
    for (const key of Object.keys(ROUTES).filter((name) => name.startsWith('admin/mobile/'))) for (const token of [null, adminToken]) assert.equal((await call(key, token)).status, 404, key);
  } finally {
    process.env.MOBILE_API_ENABLED = 'true';
  }
});
