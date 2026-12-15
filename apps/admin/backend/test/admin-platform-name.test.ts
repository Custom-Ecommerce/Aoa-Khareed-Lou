import { afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { PLATFORM_APPEARANCE_TAG } from '@markaz/design-tokens';
import { PlatformSettingsModel, User, assertCan, signSession } from '@/lib/workspace';
import { ADMIN_AUDIENCE } from '@/lib/admin-auth';
import { PLATFORM_NAME_NOT_RECORDED, PLATFORM_NAME_NOT_UNDONE, nextPlatformName, parsePlatformNameUpdate, platformNameSteps, readStoredPlatformName } from '@/lib/admin-platform-name';

// Sprint 15 phase 7B: the platform name route. Models, the audit write and the storefront refresh are stubbed; no database, no network.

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
  route = await import('../src/app/api/admin/platform-name/route');
});

const chain = (value: () => unknown): any => {
  const q: any = { select: () => q, lean: async () => value() };
  return q;
};

beforeEach(() => {
  doc = { _id: SETTINGS_ID, globalType: 'platformSettings', platform: { theme: 'claude' }, platformFont: { font: 'lora' }, websiteTheme: { theme: 'playful' } };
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
    audit: platformNameSteps.audit,
    revalidate: platformNameSteps.revalidate,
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
    if (update.$unset) delete doc!.platformName;
    else doc = { ...doc, ...update.$set };
    return { matchedCount: 1 };
  };
  platformNameSteps.audit = (async (...args: any[]) => {
    if (auditFails) throw new Error('audit down');
    audits.push(args);
    return { id: 'a1' };
  }) as typeof platformNameSteps.audit;
  platformNameSteps.revalidate = (async (tags: string[]) => {
    revalidations.push(tags);
    if (revalidateAnswer === 'throws') throw new Error('storefront down');
    return revalidateAnswer;
  }) as typeof platformNameSteps.revalidate;
  restore = () => {
    (mongoose as any).connect = saved.connect;
    UserModel.findById = saved.user;
    Object.assign(SettingsModel, { findOne: saved.one, findOneAndUpdate: saved.update, updateOne: saved.updateOne });
    platformNameSteps.audit = saved.audit;
    platformNameSteps.revalidate = saved.revalidate;
  };
});

afterEach(() => restore());

async function send(method: 'GET' | 'PUT', payload?: unknown, bearer = true): Promise<Response> {
  const headers: Record<string, string> = {};
  if (bearer) headers.authorization = 'Bearer ' + (await signSession({ sub: ADMIN, role: 'admin' }, SECRET, ADMIN_AUDIENCE));
  if (payload !== undefined) headers['content-type'] = 'application/json';
  const request = new Request('http://admin.test/api/admin/platform-name', { method, headers, body: payload === undefined ? undefined : typeof payload === 'string' ? payload : JSON.stringify(payload) });
  return route[method](request);
}

test('nothing saved yet: the built-in AoaKhareedLou, marked as default', async () => {
  const view = await (await send('GET')).json();
  assert.deepEqual([view.name, view.defaultName, view.isDefault, view.canEdit], ['AoaKhareedLou', 'AoaKhareedLou', true, true]);
});

test('only the owner level may save (settings.appearance.write); operations may read', async () => {
  assert.equal((await send('GET', undefined, false)).status, 401);
  assert.equal((await send('PUT', { name: 'Bazaar' }, false)).status, 401);
  for (const other of ['finance', 'customer_support']) {
    level = other;
    assert.equal((await send('PUT', { name: 'Bazaar' })).status, 403, other);
  }
  level = 'operations';
  assert.equal((await (await send('GET')).json()).canEdit, false);
  assert.equal((await send('PUT', { name: 'Bazaar' })).status, 403);
  assert.equal(updates.length + revalidations.length, 0);
});

test('the capability matrix allows an admin to write the platformName field', () => {
  assert.doesNotThrow(() => assertCan('admin', 'update', 'platformSettings', ['platformName']));
});

test('a saved name is trimmed, stored under platformName (the other settings are left alone), audited as platform_name.update, and read back', async () => {
  const response = await send('PUT', { name: '  Bazaar   Online ', reason: 'new brand' });
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(updates[0].update.$set), ['platformName']);
  assert.equal(updates[0].update.$set.platformName.name, 'Bazaar Online');
  assert.equal(updates[0].update.$set.platformName.updatedBy, ADMIN);
  assert.deepEqual(doc!.platform, { theme: 'claude' });
  assert.deepEqual(doc!.websiteTheme, { theme: 'playful' });
  assert.equal(audits[0][0], 'platform_name.update');
  assert.deepEqual(audits[0][4], { reason: 'new brand', before: 'AoaKhareedLou', after: 'Bazaar Online' });
  const view = await (await send('GET')).json();
  assert.deepEqual([view.name, view.isDefault, view.updatedBy], ['Bazaar Online', false, 'Olive']);
});

test('a save asks the marketing site to drop its cached look; if that fails the save still stands and says so', async () => {
  const ok = await (await send('PUT', { name: 'Bazaar' })).json();
  assert.deepEqual(revalidations, [[PLATFORM_APPEARANCE_TAG]]);
  assert.equal(ok.revalidated, true);
  revalidateAnswer = false;
  const refused = await send('PUT', { name: 'Bazaar Two' });
  assert.equal(refused.status, 200);
  assert.equal((await refused.json()).revalidated, false);
  revalidateAnswer = 'throws';
  const down = await send('PUT', { name: 'Bazaar Three' });
  assert.equal(down.status, 200);
  assert.deepEqual([(await down.json()).revalidated, doc!.platformName.name], [false, 'Bazaar Three']);
});

test('a name that is too short, too long, HTML, a template marker or not text is 422 and nothing is written', async () => {
  for (const name of ['', 'A', ' ', 'x'.repeat(41), '<b>Shop</b>', 'Shop {{storeName}}', 'Shop\u0000', '!!!', 7, null, { $ne: 1 }, ['Shop']]) {
    const response = await send('PUT', { name });
    assert.equal(response.status, 422, JSON.stringify(name));
    assert.equal((await response.json()).issues[0].path, 'name');
  }
  assert.equal((await send('PUT', { name: 'Bazaar', reason: 'x'.repeat(301) })).status, 422);
  assert.equal((await send('PUT', '{not json')).status, 400);
  assert.equal(updates.length + audits.length + revalidations.length, 0);
});

test('saving the same name again writes nothing', async () => {
  await send('PUT', { name: 'Bazaar' });
  await send('PUT', { name: ' Bazaar ' });
  assert.equal(updates.length, 1);
  assert.equal(audits.length, 1);
  assert.equal(revalidations.length, 1);
});

test('if the audit entry cannot be written, the name is put back, the site is not refreshed, and the call fails', async () => {
  auditFails = true;
  const response = await send('PUT', { name: 'Bazaar' });
  assert.equal(response.status, 500);
  assert.equal((await response.json()).error, PLATFORM_NAME_NOT_RECORDED);
  assert.equal(doc!.platformName, undefined);
  assert.equal(revalidations.length, 0);

  doc!.platformName = { name: 'Old Name' };
  assert.equal((await send('PUT', { name: 'Bazaar' })).status, 500);
  assert.deepEqual(doc!.platformName, { name: 'Old Name' });

  revertFails = true;
  const stuck = await send('PUT', { name: 'Bazaar Two' });
  assert.equal((await stuck.json()).error, PLATFORM_NAME_NOT_UNDONE);
});

test('no settings document is 404', async () => {
  doc = null;
  assert.equal((await send('GET')).status, 404);
  assert.equal((await send('PUT', { name: 'Bazaar' })).status, 404);
});

test('fallback: an unreadable stored value reads as the built-in name; parse, read and next are plain functions', () => {
  for (const stored of [{ name: '<script>' }, { name: 3 }, { name: '' }, { name: 'x' }, undefined, null, 'AoaKhareedLou', []]) {
    assert.equal(readStoredPlatformName(stored).name, 'AoaKhareedLou', JSON.stringify(stored));
    assert.equal(readStoredPlatformName(stored).isDefault, true, JSON.stringify(stored));
  }
  assert.equal(readStoredPlatformName({ name: 'Bazaar' }).name, 'Bazaar');
  assert.equal(readStoredPlatformName({ name: 'Bazaar', updatedBy: 'not-an-id' }).updatedBy, null);
  assert.equal(parsePlatformNameUpdate({ name: 'ok name' }).ok, true);
  assert.deepEqual(nextPlatformName('Bazaar', ADMIN, new Date('2026-12-15T00:00:00Z')), { name: 'Bazaar', updatedBy: ADMIN, updatedAt: '2026-12-15T00:00:00.000Z' });
});
