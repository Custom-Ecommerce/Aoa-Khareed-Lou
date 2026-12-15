import { afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { PLATFORM_APPEARANCE_TAG } from '@markaz/design-tokens';
import { PlatformSettingsModel, User, assertCan, signSession } from '@/lib/workspace';
import { ADMIN_AUDIENCE } from '@/lib/admin-auth';
import {
  WEBSITE_THEME_NOT_RECORDED,
  WEBSITE_THEME_NOT_UNDONE,
  nextWebsiteTheme,
  websiteThemePreviewLinks,
  parseWebsiteThemeUpdate,
  readStoredWebsiteTheme,
  websiteThemeSteps,
} from '@/lib/admin-platform-website-theme';

// Sprint 15 phase 7: the platform website theme route. Models, the audit write and the storefront refresh are stubbed; no database, no network.

const SECRET = 'x'.repeat(40);
const ADMIN = '65a000000000000000000001';
const SETTINGS_ID = '65a0000000000000000000e1';
const SettingsModel = PlatformSettingsModel as any;
const UserModel = User as any;

let route: { GET: (r: Request) => Promise<Response>; PUT: (r: Request) => Promise<Response> };
let doc: Record<string, any> | null;
let level: string;
let audits: any[];
let auditFails: boolean;
let revertFails: boolean;
let revalidations: string[][];
let revalidateAnswer: boolean | 'throws';
let updates: any[];
let restore: () => void = () => {};

before(async () => {
  process.env.ADMIN_AUTH_SECRET = SECRET;
  process.env.MONGODB_URI = 'mongodb://stub.invalid/admin';
  route = await import('../src/app/api/admin/platform-website-theme/route');
});

const chain = (value: () => unknown): any => {
  const q: any = { select: () => q, lean: async () => value() };
  return q;
};

beforeEach(() => {
  doc = { _id: SETTINGS_ID, globalType: 'platformSettings', platform: { theme: 'claude' }, platformFont: { font: 'lora' } };
  level = 'owner';
  audits = [];
  auditFails = false;
  revertFails = false;
  revalidations = [];
  revalidateAnswer = true;
  updates = [];
  const saved = {
    connect: (mongoose as any).connect,
    user: UserModel.findById,
    one: SettingsModel.findOne,
    update: SettingsModel.findOneAndUpdate,
    updateOne: SettingsModel.updateOne,
    audit: websiteThemeSteps.audit,
    revalidate: websiteThemeSteps.revalidate,
  };
  (mongoose as any).connect = async () => mongoose;
  UserModel.findById = () => chain(() => ({ role: 'admin', adminLevel: level, name: 'Olive', email: 'o@x.test' }));
  SettingsModel.findOne = () => chain(() => (doc === null ? null : { ...doc }));
  SettingsModel.findOneAndUpdate = (filter: any, update: any) => {
    updates.push({ filter, update });
    return chain(() => {
      doc = { ...doc, ...update.$set };
      return { ...doc };
    });
  };
  SettingsModel.updateOne = async (_filter: any, update: any) => {
    if (revertFails) throw new Error('down');
    if (update.$unset) delete doc!.websiteTheme;
    else doc = { ...doc, ...update.$set };
    return { matchedCount: 1 };
  };
  websiteThemeSteps.audit = (async (...args: any[]) => {
    if (auditFails) throw new Error('audit down');
    audits.push(args);
    return { id: 'a1' };
  }) as typeof websiteThemeSteps.audit;
  websiteThemeSteps.revalidate = (async (tags: string[]) => {
    revalidations.push(tags);
    if (revalidateAnswer === 'throws') throw new Error('storefront down');
    return revalidateAnswer;
  }) as typeof websiteThemeSteps.revalidate;
  restore = () => {
    (mongoose as any).connect = saved.connect;
    UserModel.findById = saved.user;
    Object.assign(SettingsModel, { findOne: saved.one, findOneAndUpdate: saved.update, updateOne: saved.updateOne });
    websiteThemeSteps.audit = saved.audit;
    websiteThemeSteps.revalidate = saved.revalidate;
  };
});

afterEach(() => restore());

async function send(method: 'GET' | 'PUT', payload?: unknown, bearer = true): Promise<Response> {
  const headers: Record<string, string> = {};
  if (bearer) headers.authorization = 'Bearer ' + (await signSession({ sub: ADMIN, role: 'admin' }, SECRET, ADMIN_AUDIENCE));
  if (payload !== undefined) headers['content-type'] = 'application/json';
  const request = new Request('http://admin.test/api/admin/platform-website-theme', { method, headers, body: payload === undefined ? undefined : typeof payload === 'string' ? payload : JSON.stringify(payload) });
  return route[method](request);
}

test('nothing saved yet: dusk, marked as default', async () => {
  const view = await (await send('GET')).json();
  assert.deepEqual([view.theme, view.isDefault, view.canEdit], ['dusk', true, true]);
});

test('only the owner level may save (settings.appearance.write); operations may read', async () => {
  assert.equal((await send('GET', undefined, false)).status, 401);
  assert.equal((await send('PUT', { theme: 'editorial' }, false)).status, 401);
  for (const other of ['finance', 'customer_support']) {
    level = other;
    assert.equal((await send('PUT', { theme: 'editorial' })).status, 403, other);
  }
  level = 'operations';
  assert.equal((await (await send('GET')).json()).canEdit, false);
  assert.equal((await send('PUT', { theme: 'editorial' })).status, 403);
  assert.equal(updates.length + revalidations.length, 0);
});

test('the capability matrix allows an admin to write the websiteTheme field', () => {
  assert.doesNotThrow(() => assertCan('admin', 'update', 'platformSettings', ['websiteTheme']));
});

test('a saved theme is stored under websiteTheme (accent and font are left alone), audited as platform_website_theme.update, and read back', async () => {
  const response = await send('PUT', { theme: 'playful', reason: 'more energy' });
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(updates[0].update.$set), ['websiteTheme']);
  assert.equal(updates[0].update.$set.websiteTheme.theme, 'playful');
  assert.equal(updates[0].update.$set.websiteTheme.updatedBy, ADMIN);
  assert.deepEqual(doc!.platform, { theme: 'claude' });
  assert.deepEqual(doc!.platformFont, { font: 'lora' });
  assert.equal(audits[0][0], 'platform_website_theme.update');
  assert.deepEqual(audits[0][4], { reason: 'more energy', before: 'dusk', after: 'playful' });
  const view = await (await send('GET')).json();
  assert.deepEqual([view.theme, view.isDefault, view.updatedBy], ['playful', false, 'Olive']);
});

test('a save asks the marketing site to drop its cached look; if that fails the save still stands and says so', async () => {
  const ok = await (await send('PUT', { theme: 'editorial' })).json();
  assert.deepEqual(revalidations, [[PLATFORM_APPEARANCE_TAG]]);
  assert.equal(ok.revalidated, true);

  revalidateAnswer = false;
  const refused = await send('PUT', { theme: 'playful' });
  assert.equal(refused.status, 200);
  assert.equal((await refused.json()).revalidated, false);

  revalidateAnswer = 'throws';
  const down = await send('PUT', { theme: 'dusk' });
  assert.equal(down.status, 200);
  assert.deepEqual([(await down.json()).revalidated, doc!.websiteTheme.theme], [false, 'dusk']);
});

test('a theme that is not on the whitelist is 422 and nothing is written', async () => {
  for (const theme of ['Dusk', 'night', 'concept-a', 'claude', 'constructor', '__proto__', '', 7, null, { $ne: 1 }]) {
    const response = await send('PUT', { theme });
    assert.equal(response.status, 422, JSON.stringify(theme));
    assert.equal((await response.json()).issues[0].path, 'theme');
  }
  assert.equal((await send('PUT', '{not json')).status, 400);
  assert.equal(updates.length + audits.length + revalidations.length, 0);
});

test('saving the same theme again writes nothing', async () => {
  await send('PUT', { theme: 'editorial' });
  await send('PUT', { theme: 'editorial' });
  assert.equal(updates.length, 1);
  assert.equal(audits.length, 1);
  assert.equal(revalidations.length, 1);
});

test('if the audit entry cannot be written, the theme is put back, the site is not refreshed, and the call fails', async () => {
  auditFails = true;
  const response = await send('PUT', { theme: 'playful' });
  assert.equal(response.status, 500);
  assert.equal((await response.json()).error, WEBSITE_THEME_NOT_RECORDED);
  assert.equal(doc!.websiteTheme, undefined);
  assert.equal(revalidations.length, 0);

  doc!.websiteTheme = { theme: 'editorial' };
  assert.equal((await send('PUT', { theme: 'playful' })).status, 500);
  assert.deepEqual(doc!.websiteTheme, { theme: 'editorial' });

  revertFails = true;
  const stuck = await send('PUT', { theme: 'dusk' });
  assert.equal((await stuck.json()).error, WEBSITE_THEME_NOT_UNDONE);
});

test('no settings document is 404', async () => {
  doc = null;
  assert.equal((await send('GET')).status, 404);
  assert.equal((await send('PUT', { theme: 'editorial' })).status, 404);
});

test('parse, read and next are plain functions; an unknown stored value reads as dusk', () => {
  for (const stored of [{ theme: 'gone' }, { theme: 'toString' }, { theme: 3 }, undefined, null, 'dusk', []]) {
    assert.equal(readStoredWebsiteTheme(stored).theme, 'dusk', JSON.stringify(stored));
    assert.equal(readStoredWebsiteTheme(stored).isDefault, true, JSON.stringify(stored));
  }
  assert.equal(readStoredWebsiteTheme({ theme: 'playful' }).theme, 'playful');
  assert.equal(readStoredWebsiteTheme({ theme: 'editorial', updatedBy: 'not-an-id' }).updatedBy, null);
  assert.equal(parseWebsiteThemeUpdate({ theme: 'dusk', reason: 'x'.repeat(301) }).ok, false);
  assert.deepEqual(nextWebsiteTheme('editorial', ADMIN, new Date('2026-12-15T00:00:00Z')), { theme: 'editorial', updatedBy: ADMIN, updatedAt: '2026-12-15T00:00:00.000Z' });
});

test('the Preview links: one read-only address per theme on the marketing site, or none when the site address is missing or not a web address', async () => {
  assert.deepEqual(websiteThemePreviewLinks('https://www.example.test/'), {
    dusk: 'https://www.example.test/theme-preview/dusk',
    editorial: 'https://www.example.test/theme-preview/editorial',
    playful: 'https://www.example.test/theme-preview/playful',
  });
  assert.equal(websiteThemePreviewLinks('http://localhost:3000')!.dusk, 'http://localhost:3000/theme-preview/dusk');
  for (const bad of [undefined, '', '   ', 'not a url', 'javascript:alert(1)', 'ftp://x.test']) assert.equal(websiteThemePreviewLinks(bad), null, String(bad));
  const saved = process.env.STOREFRONT_URL;
  try {
    process.env.STOREFRONT_URL = 'https://www.example.test';
    assert.equal((await (await send('GET')).json()).previews.playful, 'https://www.example.test/theme-preview/playful');
    delete process.env.STOREFRONT_URL;
    assert.equal((await (await send('GET')).json()).previews, null);
  } finally {
    if (saved === undefined) delete process.env.STOREFRONT_URL;
    else process.env.STOREFRONT_URL = saved;
  }
});
