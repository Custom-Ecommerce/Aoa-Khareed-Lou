import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PLATFORM_BANNER_TAG, PUBLIC_PLANS_TAG, purgeAfterWrite, purgeSteps, sendStorefrontPurge } from '../src/lib/admin-storefront-purge';

// S12-B6: every admin write that shoppers or visitors can see tells the storefront to drop what it holds. The walk below lists EVERY write route of the
// admin backend: each one either purges (and the test checks the call) or is named here as showing nothing to the public. A new route fails until it is classified.
const API = join(process.cwd(), 'src', 'app', 'api');
const read = (path: string): string => readFileSync(join(API, ...path.split('/')), 'utf8').replace(/\r\n/g, '\n');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(API, ...dir.split('/')))) {
    const path = dir === '' ? name : `${dir}/${name}`;
    if (statSync(join(API, ...path.split('/'))).isDirectory()) walk(path, out);
    else if (name === 'route.ts') out.push(path);
  }
  return out;
}
const writeRoutes = (): string[] =>
  walk('')
    .filter((path) => /export async function (POST|PUT|PATCH|DELETE)\b/.test(read(path)))
    .sort();

/** Routes that purge, and what they purge. */
const PURGES: Record<string, RegExp> = {
  'admin/storefront-banner/route.ts': /await purgeAfterWrite\(\[PLATFORM_BANNER_TAG\]\);/,
  'admin/subscription-plans/route.ts': /await purgeAfterWrite\(\[PUBLIC_PLANS_TAG\]\);/,
  'admin/subscription-plans/[id]/route.ts': /await purgeAfterWrite\(\[PUBLIC_PLANS_TAG\]\);/,
  'admin/subscription-plans/[id]/archive/route.ts': /await purgeAfterWrite\(\[PUBLIC_PLANS_TAG\]\);/,
  // Purged before this batch, through the site-content and appearance steps.
  'admin/platform-appearance/route.ts': /appearanceSteps\.revalidate\(/,
  'admin/site-content/[key]/publish/route.ts': /revalidate/i,
  'admin/site-content/[key]/unpublish/route.ts': /revalidate/i,
};

/** Write routes that change nothing a shopper or a visitor of the public site sees (accounts, money, moderation notices, sync and operations). */
const NOTHING_PUBLIC = [
  'admin/commission/default/route.ts',
  'admin/contact-messages/[id]/status/route.ts',
  'admin/invite/accept/route.ts',
  'admin/mobile/v1/auth/login/route.ts',
  'admin/mobile/v1/auth/logout/route.ts',
  'admin/mobile/v1/auth/refresh/route.ts',
  'admin/mobile/v1/devices/[id]/revoke/route.ts',
  'admin/mobile/v1/devices/push-token/route.ts',
  'admin/mobile/v1/push-settings/route.ts',
  'admin/notifications/retry/route.ts',
  'admin/password/forgot/route.ts',
  'admin/password/reset/route.ts',
  'admin/payouts/[id]/finish/route.ts',
  'admin/payouts/[id]/void/route.ts',
  'admin/payouts/details/route.ts',
  'admin/payouts/route.ts',
  // Moderation and store status reach the seller backend through the signed sync outbox, and the seller backend purges its own pages.
  'admin/products/[action]/route.ts',
  'admin/reviews/[action]/route.ts',
  'admin/sellers/[id]/status/route.ts',
  'admin/sellers/[id]/store-limit/route.ts',
  'admin/stores/[id]/status/route.ts',
  'admin/retention/route.ts',
  'admin/session/route.ts',
  'admin/settings/route.ts',
  'admin/site-content/[key]/preview/route.ts',
  'admin/site-content/[key]/restore/route.ts',
  'admin/site-content/[key]/route.ts',
  'admin/site-content/media/route.ts',
  'admin/subscription-payments/[id]/confirm/route.ts',
  'admin/subscription-payments/[id]/reject/route.ts',
  'admin/subscription-payments/[id]/void/route.ts',
  'admin/sync/retry/route.ts',
  'admin/tickets/[id]/reply/route.ts',
  'admin/tickets/[id]/status/route.ts',
  'admin/users/[id]/disable/route.ts',
  'admin/users/[id]/enable/route.ts',
  'admin/users/[id]/level/route.ts',
  'admin/users/[id]/reset-second-factor/route.ts',
  'admin/users/route.ts',
  'internal/governance/update/route.ts',
  'internal/notifications/flush/route.ts',
  'internal/stores/go-live/route.ts',
  'internal/stripe/checkout-session/route.ts',
  'internal/sync/digest/route.ts',
  'internal/sync/drain/route.ts',
  'internal/sync/receive/route.ts',
  'internal/sync/repair/route.ts',
  'webhooks/stripe/route.ts',
];

test('every write route of the admin backend is classified: it purges, or it shows nothing public', () => {
  const found = writeRoutes();
  const known = [...Object.keys(PURGES), ...NOTHING_PUBLIC].sort();
  assert.deepEqual(found, known, 'a write route is new, moved or gone: decide whether shoppers or visitors see what it changes');
});

test('each route that purges makes the call, and only after the change is stored', () => {
  for (const [path, call] of Object.entries(PURGES)) assert.match(read(path), call, path);
  // The banner, after the audit entry that makes the change stand (a rolled-back change must not purge).
  const banner = read('admin/storefront-banner/route.ts');
  assert.ok(banner.indexOf('bannerSteps.audit(') < banner.indexOf('purgeAfterWrite('), 'banner: purge after the audit entry');
  assert.ok(banner.indexOf('findOneAndUpdate(') < banner.indexOf('purgeAfterWrite('), 'banner: purge after the write');
  const create = read('admin/subscription-plans/route.ts');
  assert.ok(create.indexOf('createPlan(userId, body)') < create.indexOf('purgeAfterWrite('));
  const update = read('admin/subscription-plans/[id]/route.ts');
  assert.ok(update.indexOf('updatePlan(userId, id, body)') < update.indexOf('purgeAfterWrite('));
  const archive = read('admin/subscription-plans/[id]/archive/route.ts');
  assert.ok(archive.indexOf('archivePlan(userId, id, body)') < archive.indexOf('purgeAfterWrite('));
});

test('the purge helper sends the tags to the storefront, and a failure never reaches the route', async () => {
  const sent: string[][] = [];
  const real = purgeSteps.purge;
  try {
    purgeSteps.purge = async (tags) => (sent.push(tags), true);
    assert.equal(await purgeAfterWrite([PUBLIC_PLANS_TAG]), true);
    assert.deepEqual(sent, [['public-plans']]);
    purgeSteps.purge = async () => {
      throw new Error('storefront down');
    };
    assert.equal(await purgeAfterWrite([PLATFORM_BANNER_TAG]), false);
  } finally {
    purgeSteps.purge = real;
  }
});

test('the real sender posts the secret in a header, the tags in the body, and does nothing when it is not set up', async () => {
  const env = { url: process.env.STOREFRONT_URL, secret: process.env.REVALIDATE_SECRET };
  const realFetch = globalThis.fetch;
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const realError = console.error;
  console.error = () => undefined;
  try {
    delete process.env.STOREFRONT_URL;
    delete process.env.REVALIDATE_SECRET;
    globalThis.fetch = (async (url: string, init: RequestInit) => (calls.push({ url, init }), new Response('{}', { status: 200 }))) as typeof fetch;
    assert.equal(await sendStorefrontPurge([PUBLIC_PLANS_TAG]), false, 'not set up: nothing sent');
    assert.equal(calls.length, 0);

    process.env.STOREFRONT_URL = 'http://storefront.test';
    process.env.REVALIDATE_SECRET = 'a-test-secret-value';
    assert.equal(await sendStorefrontPurge([PUBLIC_PLANS_TAG, PLATFORM_BANNER_TAG]), true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, 'http://storefront.test/api/revalidate');
    assert.equal((calls[0]!.init.headers as Record<string, string>)['x-revalidate-secret'], 'a-test-secret-value');
    assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { tags: ['public-plans', 'platform-banner'] });

    globalThis.fetch = (async () => new Response('{}', { status: 401 })) as typeof fetch;
    assert.equal(await sendStorefrontPurge([PUBLIC_PLANS_TAG]), false, 'refused: false, not thrown');
    globalThis.fetch = (async () => {
      throw new Error('connect ECONNREFUSED');
    }) as typeof fetch;
    assert.equal(await sendStorefrontPurge([PUBLIC_PLANS_TAG]), false, 'unreachable: false, not thrown');
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
    if (env.url === undefined) delete process.env.STOREFRONT_URL;
    else process.env.STOREFRONT_URL = env.url;
    if (env.secret === undefined) delete process.env.REVALIDATE_SECRET;
    else process.env.REVALIDATE_SECRET = env.secret;
  }
});
