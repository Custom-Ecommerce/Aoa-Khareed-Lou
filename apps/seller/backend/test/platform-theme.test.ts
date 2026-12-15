import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { PlatformSettingsModel } from '@/lib/services';
import { resetRateLimits } from '@/lib/storefront/rate-limit';

// Sprint 15a: the public read of the platform theme. The model is stubbed; no database.

type Handler = (request: NextRequest) => Promise<Response>;
let GET: Handler;
let stored: unknown;
let storedFont: unknown;
let storedWebsite: unknown;
let settingsFail: boolean;
let restore: () => void;

before(async () => {
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  GET = (await import('../src/app/api/storefront/v1/platform-theme/route')).GET;
});

const chain = (value: () => unknown) => {
  const q: any = { select: () => q, maxTimeMS: () => q, lean: async () => value() };
  return q;
};

beforeEach(() => {
  stored = { theme: 'caffeine' };
  storedFont = undefined;
  storedWebsite = undefined;
  settingsFail = false;
  resetRateLimits();
  const settings = PlatformSettingsModel as any;
  const original = { connect: (mongoose as any).connect, one: settings.findOne };
  (mongoose as any).connect = async () => mongoose;
  settings.findOne = () =>
    chain(() => {
      if (settingsFail) throw new Error('down');
      return { platform: stored, platformFont: storedFont, websiteTheme: storedWebsite };
    });
  restore = () => {
    (mongoose as any).connect = original.connect;
    settings.findOne = original.one;
  };
});

afterEach(() => restore());

const ask = () => GET(new NextRequest('http://seller.test/api/storefront/v1/platform-theme'));

test('answers the saved theme, with a short public cache', async () => {
  const response = await ask();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { theme: 'caffeine', font: 'playfair', website: 'dusk' } });
  assert.match(response.headers.get('cache-control') ?? '', /public, max-age=60/);
});

test('nothing saved, an unknown id or a failing database all answer the default and never an error', async () => {
  for (const value of [undefined, { theme: 'stiletto' }, { theme: 7 }, null]) {
    stored = value;
    const response = await ask();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: { theme: 'claude', font: 'playfair', website: 'dusk' } });
  }
  settingsFail = true;
  const response = await ask();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { theme: 'claude', font: 'playfair', website: 'dusk' } });
});

test('only the theme id leaves: no admin id, no date', async () => {
  stored = { theme: 'claude', updatedBy: '65a000000000000000000001', updatedAt: '2026-12-01T00:00:00.000Z' };
  assert.deepEqual(await (await ask()).json(), { data: { theme: 'claude', font: 'playfair', website: 'dusk' } });
});

test('phase 5: the saved font pairing is answered beside the theme; anything off the whitelist is playfair; no admin id leaves', async () => {
  storedFont = { font: 'lora', updatedBy: '65a000000000000000000001', updatedAt: '2026-12-08T00:00:00.000Z' };
  assert.deepEqual(await (await ask()).json(), { data: { theme: 'caffeine', font: 'lora', website: 'dusk' } });
  for (const value of [{ font: 'comic-sans' }, { font: 'Lora' }, { font: 3 }, { font: { $ne: 1 } }, {}, null]) {
    storedFont = value;
    assert.deepEqual(await (await ask()).json(), { data: { theme: 'caffeine', font: 'playfair', website: 'dusk' } }, JSON.stringify(value));
  }
});

test('phase 6: values stored before are read as their replacement: amber-minimal is claude, classic is playfair, editorial is lora, the rest the default', async () => {
  stored = { theme: 'amber-minimal' };
  storedFont = { font: 'classic' };
  assert.deepEqual(await (await ask()).json(), { data: { theme: 'claude', font: 'playfair', website: 'dusk' } });
  storedFont = { font: 'editorial' };
  assert.deepEqual(await (await ask()).json(), { data: { theme: 'claude', font: 'lora', website: 'dusk' } });
  for (const gone of ['modern', 'friendly', 'bold', 'hasOwnProperty']) {
    storedFont = { font: gone };
    assert.deepEqual(await (await ask()).json(), { data: { theme: 'claude', font: 'playfair', website: 'dusk' } }, gone);
  }
});

test('phase 7: the website theme is answered beside the accent and the font; anything off the whitelist, or nothing, is dusk; no admin id leaves', async () => {
  storedWebsite = { theme: 'playful', updatedBy: '65a000000000000000000001', updatedAt: '2026-12-15T00:00:00.000Z' };
  assert.deepEqual(await (await ask()).json(), { data: { theme: 'caffeine', font: 'playfair', website: 'playful' } });
  storedWebsite = { theme: 'editorial' };
  assert.deepEqual(await (await ask()).json(), { data: { theme: 'caffeine', font: 'playfair', website: 'editorial' } });
  for (const value of [{ theme: 'concept-a' }, { theme: 'Dusk' }, { theme: 'toString' }, { theme: 3 }, { theme: { $ne: 1 } }, {}, null, undefined, 'playful']) {
    storedWebsite = value;
    assert.deepEqual(await (await ask()).json(), { data: { theme: 'caffeine', font: 'playfair', website: 'dusk' } }, JSON.stringify(value));
  }
});

test('phase 7: the setting cannot be read: the site still renders, in claude, playfair and dusk, and the answer is cacheable', async () => {
  settingsFail = true;
  const response = await ask();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { theme: 'claude', font: 'playfair', website: 'dusk' } });
  assert.match(response.headers.get('cache-control') ?? '', /public, max-age=60/);
});
