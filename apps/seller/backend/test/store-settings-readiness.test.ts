// Store settings: readiness and go-live. Split from test/store-settings.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/store-settings-world.ts.
import { STORE_A, ProductModel, stores, purges, setPublishedProduct, setApprovalRequired, setEmailVerified, tokenA, settingsGET, readinessGET, params, req, goLive, complete, withCardEnv } from './support/store-settings-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleRevalidations } from '../src/lib/revalidate';
import { settleAdminCalls } from '../src/lib/admin-go-live';
import { newStoreStatus } from '../src/lib/workspace';

// ------------------------------------------------------------------------------------------- readiness and go-live

const readiness = async () => (await (await readinessGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { ready: boolean; missing: string[] };

test('readiness lists every missing item', async () => {
  stores[STORE_A]!.storefront = {};
  setPublishedProduct(false);
  setEmailVerified(false);
  const result = await readiness();
  assert.equal(result.ready, false);
  assert.deepEqual(result.missing, ['profile', 'delivery', 'payout', 'product', 'email']);
});

// Sprint 5 EP-11.US04.T03: when every published product has nothing to buy, the checklist WARNS and never blocks.
test('Sprint 5: a store whose published products are all out of stock gets a stock warning, still ready, and can go live', async () => {
  complete();
  ProductModel.exists = async (filter: any) => (filter.variants?.$elemMatch ? null : { _id: 'p' });
  const result = (await readiness()) as { ready: boolean; missing: string[]; warnings?: Array<{ key: string; label: string; tab: string }> };
  assert.equal(result.ready, true, 'a warning is not a blocker');
  assert.deepEqual(result.missing, []);
  assert.equal(result.warnings?.length, 1);
  assert.equal(result.warnings?.[0]?.key, 'stock');
  assert.equal(result.warnings?.[0]?.tab, 'inventory');
  assert.match(result.warnings?.[0]?.label ?? '', /out of stock/i);
  assert.equal((await goLive()).status, 200);
  assert.equal(stores[STORE_A]!.status, 'active');
});

test('Sprint 5: the buyable test is the storefront rule (no tracking, or stock above 0), and a store with stock has no warnings field', async () => {
  complete();
  let seen: any = null;
  ProductModel.exists = async (filter: any) => {
    if (filter.variants?.$elemMatch) seen = filter.variants.$elemMatch;
    return { _id: 'p' };
  };
  const result = (await readiness()) as { ready: boolean; warnings?: unknown };
  assert.equal(result.ready, true);
  assert.equal('warnings' in result, false);
  assert.deepEqual(seen, { $or: [{ trackQuantity: false }, { stockQuantity: { $gt: 0 } }] });
});

test('Sprint 5: with no published product at all there is the product item to fix, and no stock warning on top', async () => {
  complete();
  setPublishedProduct(false);
  const result = (await readiness()) as { missing: string[]; warnings?: unknown };
  assert.deepEqual(result.missing, ['product']);
  assert.equal('warnings' in result, false);
});
const cardAvailable = async () => ((await (await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { settings: any }).settings.payments.cardAvailable;

test('Sprint 5: the settings answer reports cardAvailable false while CARD_CHECKOUT_ENABLED is off, even with every Stripe value set', async () => {
  const stripe = { STRIPE_SECRET_KEY: 'sk_test_stub', STRIPE_ORDER_WEBHOOK_SECRET: 'whsec_stub' };
  await withCardEnv({}, async () => assert.equal(await cardAvailable(), false));
  await withCardEnv({ ...stripe }, async () => assert.equal(await cardAvailable(), false, 'keys alone do not turn card on'));
  await withCardEnv({ ...stripe, CARD_CHECKOUT_ENABLED: 'false' }, async () => assert.equal(await cardAvailable(), false));
  await withCardEnv({ CARD_CHECKOUT_ENABLED: 'true' }, async () => assert.equal(await cardAvailable(), false, 'the switch alone is not enough without Stripe'));
  await withCardEnv({ ...stripe, CARD_CHECKOUT_ENABLED: 'true' }, async () => assert.equal(await cardAvailable(), true));
});

test('Sprint 5: a store that is card only does not pass the payment check while card is off, and does when the platform offers card', async () => {
  complete();
  stores[STORE_A]!.paymentSettings = { codEnabled: false, cardEnabled: true };
  await withCardEnv({}, async () => assert.ok(((await readiness()) as { missing: string[] }).missing.includes('payment')));
  await withCardEnv({ STRIPE_SECRET_KEY: 'sk_test_stub', STRIPE_ORDER_WEBHOOK_SECRET: 'whsec_stub', CARD_CHECKOUT_ENABLED: 'true' }, async () =>
    assert.equal(((await readiness()) as { missing: string[] }).missing.includes('payment'), false),
  );
  stores[STORE_A]!.paymentSettings = { codEnabled: true, cardEnabled: false };
  await withCardEnv({}, async () => assert.equal(((await readiness()) as { missing: string[] }).missing.includes('payment'), false, 'COD alone is a payment method'));
});

test('go-live is refused with 422 and the missing items until the checklist passes', async () => {
  setPublishedProduct(false);
  const res = await goLive();
  assert.equal(res.status, 422);
  const body = (await res.json()) as { code: string; missing: string[] };
  assert.equal(body.code, 'STORE_NOT_READY');
  assert.ok(body.missing.includes('product'));
  assert.equal(stores[STORE_A]!.status, 'pending');
});

test('go-live without approval required makes the store active at once and purges the storefront', async () => {
  complete();
  const res = await goLive();
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'active', waitingForApproval: false, message: 'Your store is live.' });
  assert.equal(stores[STORE_A]!.status, 'active');
  await settleRevalidations();
  assert.ok(purges.some((url) => url.includes('/api/revalidate')));
});

test('go-live with approval required keeps the store pending and says it waits for approval', async () => {
  complete();
  setApprovalRequired(true);
  const res = await goLive();
  const body = (await res.json()) as { status: string; waitingForApproval: boolean };
  assert.deepEqual([body.status, body.waitingForApproval], ['pending', true]);
  assert.equal(stores[STORE_A]!.status, 'pending');
  assert.ok(stores[STORE_A]!.goLiveRequestedAt instanceof Date);
});

// D-098 A2: the admin backend is told once, and a failure never fails go-live.
const ADMIN_PATH = '/api/internal/stores/go-live';
const withAdminBridge = (): (() => void) => {
  process.env.ADMIN_BACKEND_API_URL = 'http://admin.test';
  process.env.SYNC_KEY_ID_CURRENT = 'k-test';
  process.env.SYNC_SECRET_CURRENT = 'y'.repeat(40);
  return () => {
    delete process.env.ADMIN_BACKEND_API_URL;
    delete process.env.SYNC_KEY_ID_CURRENT;
    delete process.env.SYNC_SECRET_CURRENT;
  };
};

test('go-live tells the admin backend once; a repeat go-live is a no-op and does not call again', async () => {
  const done = withAdminBridge();
  try {
    complete();
    assert.equal((await goLive()).status, 200);
    await settleAdminCalls();
    assert.equal(purges.filter((url) => url.includes(ADMIN_PATH)).length, 1);
    const again = await goLive();
    assert.equal(again.status, 200);
    await settleAdminCalls();
    assert.equal(purges.filter((url) => url.includes(ADMIN_PATH)).length, 1);
    assert.equal(stores[STORE_A]!.status, 'active');
  } finally {
    done();
  }
});

test('an approval request is reported to the admin backend as pending', async () => {
  const done = withAdminBridge();
  const original = globalThis.fetch;
  let sent: { body: any; headers: Record<string, string> } | null = null;
  globalThis.fetch = (async (url: string, init: any) => {
    if (String(url).includes(ADMIN_PATH)) sent = { body: JSON.parse(init.body), headers: init.headers };
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  try {
    complete();
    setApprovalRequired(true);
    await goLive();
    await settleAdminCalls();
    assert.ok(sent);
    assert.equal(sent!.body.status, 'pending');
    assert.equal(sent!.body.storeId, STORE_A);
    assert.ok(sent!.headers['x-sync-signature']);
  } finally {
    globalThis.fetch = original;
    done();
  }
});

test('a failing admin call does not fail go-live', async () => {
  const done = withAdminBridge();
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    if (String(url).includes(ADMIN_PATH)) throw new Error('connect ECONNREFUSED');
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  const log = console.error;
  console.error = () => {};
  try {
    complete();
    const res = await goLive();
    await settleAdminCalls();
    assert.equal(res.status, 200);
    assert.equal(stores[STORE_A]!.status, 'active');
  } finally {
    console.error = log;
    globalThis.fetch = original;
    done();
  }
});

test('a new store starts pending in every environment (CO-26)', () => {
  const saved = process.env.NODE_ENV;
  for (const env of ['development', 'production', undefined]) {
    if (env === undefined) delete process.env.NODE_ENV;
    else (process.env as Record<string, string>).NODE_ENV = env;
    assert.equal(newStoreStatus(), 'pending');
  }
  if (saved === undefined) delete process.env.NODE_ENV;
  else (process.env as Record<string, string>).NODE_ENV = saved;
});
