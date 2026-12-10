import { afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { PlatformSettingsModel, User, assertCan, signSession } from '@/lib/workspace';
import { ADMIN_AUDIENCE } from '@/lib/admin-auth';
import { FONT_NOT_RECORDED, FONT_NOT_UNDONE, fontSteps, nextFont, parseFontUpdate, readStoredFont } from '@/lib/admin-platform-font';

// Sprint 15 phase 5: the platform font route. Models and the audit write are stubbed; no database.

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
let updates: any[];
let restore: () => void = () => {};

before(async () => {
  process.env.ADMIN_AUTH_SECRET = SECRET;
  process.env.MONGODB_URI = 'mongodb://stub.invalid/admin';
  route = await import('../src/app/api/admin/platform-font/route');
});

const chain = (value: () => unknown): any => {
  const q: any = { select: () => q, lean: async () => value() };
  return q;
};

beforeEach(() => {
  doc = { _id: SETTINGS_ID, globalType: 'platformSettings', platform: { theme: 'claude' } };
  level = 'owner';
  audits = [];
  auditFails = false;
  revertFails = false;
  updates = [];
  const saved = { connect: (mongoose as any).connect, user: UserModel.findById, one: SettingsModel.findOne, update: SettingsModel.findOneAndUpdate, updateOne: SettingsModel.updateOne, audit: fontSteps.audit };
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
    if (update.$unset) delete doc!.platformFont;
    else doc = { ...doc, ...update.$set };
    return { matchedCount: 1 };
  };
  fontSteps.audit = (async (...args: any[]) => {
    if (auditFails) throw new Error('audit down');
    audits.push(args);
    return { id: 'a1' };
  }) as typeof fontSteps.audit;
  restore = () => {
    (mongoose as any).connect = saved.connect;
    UserModel.findById = saved.user;
    Object.assign(SettingsModel, { findOne: saved.one, findOneAndUpdate: saved.update, updateOne: saved.updateOne });
    fontSteps.audit = saved.audit;
  };
});

afterEach(() => restore());

async function send(method: 'GET' | 'PUT', payload?: unknown, bearer = true): Promise<Response> {
  const headers: Record<string, string> = {};
  if (bearer) headers.authorization = 'Bearer ' + (await signSession({ sub: ADMIN, role: 'admin' }, SECRET, ADMIN_AUDIENCE));
  if (payload !== undefined) headers['content-type'] = 'application/json';
  const request = new Request('http://admin.test/api/admin/platform-font', { method, headers, body: payload === undefined ? undefined : typeof payload === 'string' ? payload : JSON.stringify(payload) });
  return route[method](request);
}

test('nothing saved yet: playfair, marked as default', async () => {
  const view = await (await send('GET')).json();
  assert.deepEqual([view.font, view.isDefault, view.canEdit], ['playfair', true, true]);
});

test('only the owner level may save (settings.appearance.write); operations may read', async () => {
  assert.equal((await send('GET', undefined, false)).status, 401);
  assert.equal((await send('PUT', { font: 'cinzel' }, false)).status, 401);
  for (const other of ['finance', 'customer_support']) {
    level = other;
    assert.equal((await send('PUT', { font: 'cinzel' })).status, 403, other);
  }
  level = 'operations';
  assert.equal((await (await send('GET')).json()).canEdit, false);
  assert.equal((await send('PUT', { font: 'cinzel' })).status, 403);
  assert.equal(updates.length, 0);
});

test('the capability matrix allows an admin to write the platformFont field', () => {
  assert.doesNotThrow(() => assertCan('admin', 'update', 'platformSettings', ['platformFont']));
});

test('a saved pairing is stored under platformFont (the theme is left alone), audited, and read back', async () => {
  assert.equal((await send('PUT', { font: 'lora', reason: 'easier to read' })).status, 200);
  assert.deepEqual(Object.keys(updates[0].update.$set), ['platformFont']);
  assert.equal(updates[0].update.$set.platformFont.font, 'lora');
  assert.equal(updates[0].update.$set.platformFont.updatedBy, ADMIN);
  assert.deepEqual(doc!.platform, { theme: 'claude' });
  assert.equal(audits[0][0], 'platform_font.update');
  assert.deepEqual(audits[0][4], { reason: 'easier to read', before: 'playfair', after: 'lora' });
  const view = await (await send('GET')).json();
  assert.deepEqual([view.font, view.isDefault, view.updatedBy], ['lora', false, 'Olive']);
});

test('a pairing that is not on the whitelist is 422 and nothing is written', async () => {
  for (const font of ['inter', 'Playfair', 'classic', 'bold', '', 7, null, { $ne: 1 }]) {
    const response = await send('PUT', { font });
    assert.equal(response.status, 422, JSON.stringify(font));
    assert.equal((await response.json()).issues[0].path, 'font');
  }
  assert.equal((await send('PUT', '{not json')).status, 400);
  assert.equal(updates.length + audits.length, 0);
});

test('saving the same pairing again writes nothing', async () => {
  await send('PUT', { font: 'corben' });
  await send('PUT', { font: 'corben' });
  assert.equal(updates.length, 1);
  assert.equal(audits.length, 1);
});

test('if the audit entry cannot be written, the pairing is put back and the call fails', async () => {
  auditFails = true;
  const response = await send('PUT', { font: 'rozha' });
  assert.equal(response.status, 500);
  assert.equal((await response.json()).error, FONT_NOT_RECORDED);
  assert.equal(doc!.platformFont, undefined);

  doc!.platformFont = { font: 'cinzel' };
  assert.equal((await send('PUT', { font: 'rozha' })).status, 500);
  assert.deepEqual(doc!.platformFont, { font: 'cinzel' });

  revertFails = true;
  const stuck = await send('PUT', { font: 'corben' });
  assert.equal((await stuck.json()).error, FONT_NOT_UNDONE);
});

test('no settings document is 404', async () => {
  doc = null;
  assert.equal((await send('GET')).status, 404);
  assert.equal((await send('PUT', { font: 'cinzel' })).status, 404);
});

test('parse, read and next are plain functions', () => {
  assert.equal(readStoredFont({ font: 'gone' }).font, 'playfair');
  assert.equal(readStoredFont(undefined).isDefault, true);
  assert.equal(readStoredFont({ font: 'cinzel', updatedBy: 'not-an-id' }).updatedBy, null);
  assert.equal(parseFontUpdate({ font: 'cinzel', reason: 'x'.repeat(301) }).ok, false);
  assert.deepEqual(nextFont('cinzel', ADMIN, new Date('2026-12-08T00:00:00Z')), { font: 'cinzel', updatedBy: ADMIN, updatedAt: '2026-12-08T00:00:00.000Z' });
});

test('phase 6: a stored pairing of phase 5 reads as its replacement or the default; saving it migrates the stored value', async () => {
  assert.deepEqual([readStoredFont({ font: 'classic' }).font, readStoredFont({ font: 'classic' }).legacy], ['playfair', 'classic']);
  assert.deepEqual([readStoredFont({ font: 'editorial' }).font, readStoredFont({ font: 'editorial' }).legacy], ['lora', 'editorial']);
  assert.deepEqual([readStoredFont({ font: 'bold' }).font, readStoredFont({ font: 'bold' }).isDefault, readStoredFont({ font: 'bold' }).legacy], ['playfair', true, null]);
  doc!.platformFont = { font: 'editorial' };
  assert.equal((await (await send('GET')).json()).font, 'lora');
  assert.equal((await send('PUT', { font: 'lora' })).status, 200);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].update.$set.platformFont.font, 'lora');
  assert.deepEqual(audits[0][4], { reason: null, before: 'editorial', after: 'lora' });
});
