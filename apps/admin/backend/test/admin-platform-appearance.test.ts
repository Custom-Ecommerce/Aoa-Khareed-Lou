import { afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { PLATFORM_APPEARANCE_TAG } from '@markaz/design-tokens';
import { PlatformSettingsModel, User, assertCan, signSession } from '@/lib/workspace';
import { ADMIN_AUDIENCE } from '@/lib/admin-auth';
import {
  APPEARANCE_NOTHING_TO_SAVE,
  APPEARANCE_NOT_RECORDED,
  APPEARANCE_NOT_UNDONE,
  appearanceChangesAgainst,
  appearanceSteps,
  parseAppearanceUpdate,
} from '@/lib/admin-platform-appearance';
import { nextFont, readStoredFont } from '@/lib/admin-platform-font';
import { nextPlatformName, readStoredPlatformName } from '@/lib/admin-platform-name';
import { nextTheme, readStoredTheme } from '@/lib/admin-platform-theme';
import { nextWebsiteTheme, readStoredWebsiteTheme, websiteThemePreviewLinks } from '@/lib/admin-platform-website-theme';

// Sprint 15 phase 7B follow-up: the one-save Appearance route (replaces the four single-field routes and their tests). Models, the audit write and the storefront refresh are stubbed; no database, no network.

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
let reverts: any[];
let restore: () => void = () => {};

before(async () => {
  process.env.ADMIN_AUTH_SECRET = SECRET;
  process.env.MONGODB_URI = 'mongodb://stub.invalid/admin';
  route = await import('../src/app/api/admin/platform-appearance/route');
});

const chain = (value: () => unknown): any => {
  const q: any = { select: () => q, lean: async () => value() };
  return q;
};

beforeEach(() => {
  doc = { _id: SETTINGS_ID, globalType: 'platformSettings', commission: { rate: 5 } };
  level = 'owner';
  audits = [];
  auditFails = false;
  revertFails = false;
  revalidations = [];
  revalidateAnswer = true;
  updates = [];
  reverts = [];
  const saved = {
    connect: (mongoose as any).connect,
    user: UserModel.findById,
    one: SettingsModel.findOne,
    update: SettingsModel.findOneAndUpdate,
    updateOne: SettingsModel.updateOne,
    audit: appearanceSteps.audit,
    revalidate: appearanceSteps.revalidate,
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
    reverts.push(update);
    if (revertFails) throw new Error('down');
    for (const key of Object.keys(update.$unset ?? {})) delete doc![key];
    doc = { ...doc, ...(update.$set ?? {}) };
    return { matchedCount: 1 };
  };
  appearanceSteps.audit = (async (...args: any[]) => {
    if (auditFails) throw new Error('audit down');
    audits.push(args);
    return { id: 'a1' };
  }) as typeof appearanceSteps.audit;
  appearanceSteps.revalidate = (async (tags: string[]) => {
    revalidations.push(tags);
    if (revalidateAnswer === 'throws') throw new Error('storefront down');
    return revalidateAnswer;
  }) as typeof appearanceSteps.revalidate;
  restore = () => {
    (mongoose as any).connect = saved.connect;
    UserModel.findById = saved.user;
    Object.assign(SettingsModel, { findOne: saved.one, findOneAndUpdate: saved.update, updateOne: saved.updateOne });
    appearanceSteps.audit = saved.audit;
    appearanceSteps.revalidate = saved.revalidate;
  };
});

afterEach(() => restore());

async function send(method: 'GET' | 'PUT', payload?: unknown, bearer = true): Promise<Response> {
  const headers: Record<string, string> = {};
  if (bearer) headers.authorization = 'Bearer ' + (await signSession({ sub: ADMIN, role: 'admin' }, SECRET, ADMIN_AUDIENCE));
  if (payload !== undefined) headers['content-type'] = 'application/json';
  const request = new Request('http://admin.test/api/admin/platform-appearance', { method, headers, body: payload === undefined ? undefined : typeof payload === 'string' ? payload : JSON.stringify(payload) });
  return route[method](request);
}

const ALL = { websiteTheme: 'editorial', accent: 'caffeine', font: 'lora', platformName: '  Bazaar   Online ' };
const nothingWritten = () => updates.length + audits.length + revalidations.length + reverts.length === 0;

test('nothing saved yet: the defaults, each marked as default, and the owner may edit', async () => {
  const view = await (await send('GET')).json();
  assert.deepEqual([view.websiteTheme.value, view.accent.value, view.font.value, view.platformName.value], ['dusk', 'claude', 'playfair', 'AoaKhareedLou']);
  assert.deepEqual([view.websiteTheme.isDefault, view.accent.isDefault, view.font.isDefault, view.platformName.isDefault, view.canEdit], [true, true, true, true, true]);
  assert.equal(view.platformName.defaultName, 'AoaKhareedLou');
});

test('only the owner level may save (settings.appearance.write); operations may read', async () => {
  assert.equal((await send('GET', undefined, false)).status, 401);
  assert.equal((await send('PUT', { accent: 'caffeine' }, false)).status, 401);
  for (const other of ['finance', 'customer_support']) {
    level = other;
    assert.equal((await send('PUT', { accent: 'caffeine' })).status, 403, other);
  }
  level = 'operations';
  assert.equal((await (await send('GET')).json()).canEdit, false);
  assert.equal((await send('PUT', { accent: 'caffeine' })).status, 403);
  assert.ok(nothingWritten());
});

test('the capability matrix allows an admin to write all four stored fields in one check', () => {
  assert.doesNotThrow(() => assertCan('admin', 'update', 'platformSettings', ['websiteTheme', 'platform', 'platformFont', 'platformName']));
});

test('all four fields in one request: ONE update, ONE audit entry, ONE refresh', async () => {
  const response = await send('PUT', { ...ALL, reason: 'new look' });
  assert.equal(response.status, 200);
  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0].update.$set).sort(), ['platform', 'platformFont', 'platformName', 'websiteTheme']);
  assert.deepEqual([updates[0].update.$set.websiteTheme.theme, updates[0].update.$set.platform.theme, updates[0].update.$set.platformFont.font, updates[0].update.$set.platformName.name], ['editorial', 'caffeine', 'lora', 'Bazaar Online']);
  assert.equal(updates[0].update.$set.platform.updatedBy, ADMIN);
  assert.deepEqual(doc!.commission, { rate: 5 }, 'the other settings are left alone');

  assert.equal(audits.length, 1);
  assert.deepEqual(audits[0].slice(0, 4), ['platform_appearance.update', 'platformSettings', SETTINGS_ID, ADMIN]);
  assert.deepEqual(audits[0][4], {
    reason: 'new look',
    note: 'Website theme: dusk to editorial; Accent: claude to caffeine; Font pairing: playfair to lora; Platform name: AoaKhareedLou to Bazaar Online',
    changed: ['websiteTheme', 'accent', 'font', 'platformName'],
    changes: {
      websiteTheme: { action: 'platform_website_theme.update', before: 'dusk', after: 'editorial' },
      accent: { action: 'platform_theme.update', before: 'claude', after: 'caffeine' },
      font: { action: 'platform_font.update', before: 'playfair', after: 'lora' },
      platformName: { action: 'platform_name.update', before: 'AoaKhareedLou', after: 'Bazaar Online' },
    },
  });
  assert.deepEqual(revalidations, [[PLATFORM_APPEARANCE_TAG]]);

  const view = await response.json();
  assert.deepEqual(view.changed, ['websiteTheme', 'accent', 'font', 'platformName']);
  assert.equal(view.revalidated, true);
  assert.deepEqual([view.websiteTheme.value, view.accent.value, view.font.value, view.platformName.value], ['editorial', 'caffeine', 'lora', 'Bazaar Online']);
  assert.deepEqual([view.accent.isDefault, view.accent.updatedBy], [false, 'Olive']);
  const again = await (await send('GET')).json();
  assert.deepEqual([again.websiteTheme.value, again.platformName.value, again.platformName.updatedBy], ['editorial', 'Bazaar Online', 'Olive']);
});

test('only the changed fields are written and audited; a field equal to the stored value is left out', async () => {
  doc = { ...doc, platform: { theme: 'caffeine' }, platformFont: { font: 'lora' }, websiteTheme: { theme: 'playful' }, platformName: { name: 'Bazaar' } };
  const view = await (await send('PUT', { websiteTheme: 'playful', accent: 'caffeine', font: 'rozha', platformName: ' Bazaar ' })).json();
  assert.deepEqual(view.changed, ['font']);
  assert.deepEqual(Object.keys(updates[0].update.$set), ['platformFont']);
  assert.deepEqual(audits[0][4].changed, ['font']);
  assert.deepEqual(Object.keys(audits[0][4].changes), ['font']);
  assert.equal(revalidations.length, 1);
});

test('one field alone works, and an unset setting is written when its shown default is chosen', async () => {
  const view = await (await send('PUT', { websiteTheme: 'dusk' })).json();
  assert.deepEqual(view.changed, ['websiteTheme']);
  assert.deepEqual(doc!.websiteTheme.theme, 'dusk');
  assert.equal(view.websiteTheme.isDefault, false);
});

test('a bad field is 422 with its own path and NOTHING is saved, even when the other fields are valid', async () => {
  const bad: Array<[string, unknown]> = [
    ['websiteTheme', 'claude'], ['websiteTheme', 'Dusk'], ['websiteTheme', ''], ['websiteTheme', 7], ['websiteTheme', null], ['websiteTheme', '__proto__'],
    ['accent', 'dusk'], ['accent', 'AMBER-MINIMAL'], ['accent', 'amber-minimal'], ['accent', null], ['accent', { $ne: 1 }],
    ['font', 'comic'], ['font', 'classic'], ['font', ''], ['font', 3], ['font', null],
    ['platformName', ''], ['platformName', 'A'], ['platformName', 'x'.repeat(41)], ['platformName', '<b>Shop</b>'], ['platformName', 'Shop {{storeName}}'], ['platformName', 7], ['platformName', null], ['platformName', ['Shop']],
  ];
  for (const [field, value] of bad) {
    const response = await send('PUT', { websiteTheme: 'editorial', accent: 'caffeine', font: 'lora', platformName: 'Bazaar', [field]: value });
    assert.equal(response.status, 422, field + ' ' + JSON.stringify(value));
    assert.equal((await response.json()).issues[0].path, field);
  }
  const several = await send('PUT', { websiteTheme: 'nope', accent: 'nope', font: 'nope', platformName: '' });
  assert.deepEqual((await several.json()).issues.map((i: any) => i.path), ['websiteTheme', 'accent', 'font', 'platformName']);
  assert.equal((await send('PUT', { accent: 'caffeine', extra: 1 })).status, 422, 'an unknown field');
  assert.equal((await send('PUT', { accent: 'caffeine', reason: 'x'.repeat(301) })).status, 422);
  assert.equal((await send('PUT', '{not json')).status, 400);
  assert.ok(nothingWritten());
  assert.equal(doc!.platform, undefined);
});

test('no field at all is a clear 400; fields equal to what is stored are a 200 no-op that writes nothing', async () => {
  for (const body of [{}, { reason: 'just because' }, [], 'null']) {
    const response = await send('PUT', body);
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal((await response.json()).error, APPEARANCE_NOTHING_TO_SAVE);
  }
  assert.ok(nothingWritten());

  await send('PUT', ALL);
  updates = []; audits = []; revalidations = [];
  const same = await send('PUT', { websiteTheme: 'editorial', accent: 'caffeine', font: 'lora', platformName: 'Bazaar Online' });
  assert.equal(same.status, 200);
  assert.deepEqual((await same.json()).changed, []);
  assert.ok(nothingWritten());
});

test('if the audit entry cannot be written, EVERY field is put back (the unset ones removed), the site is not refreshed, and the call fails', async () => {
  auditFails = true;
  const response = await send('PUT', ALL);
  assert.equal(response.status, 500);
  assert.equal((await response.json()).error, APPEARANCE_NOT_RECORDED);
  for (const key of ['websiteTheme', 'platform', 'platformFont', 'platformName']) assert.equal(doc![key], undefined, key);
  assert.equal(reverts.length, 1, 'one put-back');
  assert.equal(revalidations.length, 0);

  doc = { ...doc!, platform: { theme: 'claude' }, platformFont: { font: 'cinzel' }, websiteTheme: { theme: 'dusk' }, platformName: { name: 'Old Name' } };
  const before = JSON.parse(JSON.stringify(doc));
  assert.equal((await send('PUT', ALL)).status, 500);
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), before);

  revertFails = true;
  const stuck = await send('PUT', ALL);
  assert.equal((await stuck.json()).error, APPEARANCE_NOT_UNDONE);
});

test('a save asks the marketing site to drop its cached look ONCE; if that fails the save still stands and says so', async () => {
  const ok = await (await send('PUT', ALL)).json();
  assert.deepEqual(revalidations, [[PLATFORM_APPEARANCE_TAG]]);
  assert.equal(ok.revalidated, true);

  revalidateAnswer = false;
  const refused = await send('PUT', { accent: 'candyland' });
  assert.equal(refused.status, 200);
  assert.equal((await refused.json()).revalidated, false);

  revalidateAnswer = 'throws';
  const down = await send('PUT', { font: 'cinzel' });
  assert.equal(down.status, 200);
  assert.deepEqual([(await down.json()).revalidated, doc!.platformFont.font], [false, 'cinzel']);
  assert.equal(revalidations.length, 3, 'one per save, never one per field');
});

test('a removed accent or font that is still stored reads as its replacement; saving the replacement migrates it and the audit names the old id', async () => {
  doc = { ...doc!, platform: { theme: 'amber-minimal' }, platformFont: { font: 'classic' } };
  const view = await (await send('GET')).json();
  assert.deepEqual([view.accent.value, view.font.value, view.accent.isDefault], ['claude', 'playfair', false]);
  assert.equal((await send('PUT', { accent: 'claude', font: 'playfair' })).status, 200);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].update.$set.platform.theme, 'claude');
  assert.equal(updates[0].update.$set.platformFont.font, 'playfair');
  assert.deepEqual(audits[0][4].changes.accent, { action: 'platform_theme.update', before: 'amber-minimal', after: 'claude' });
  assert.deepEqual(audits[0][4].changes.font, { action: 'platform_font.update', before: 'classic', after: 'playfair' });
  assert.equal((await send('PUT', { accent: 'amber-minimal' })).status, 422, 'never stored again');
  assert.equal((await send('PUT', { font: 'classic' })).status, 422, 'never stored again');
});

test('no settings document is 404', async () => {
  doc = null;
  assert.equal((await send('GET')).status, 404);
  assert.equal((await send('PUT', { accent: 'caffeine' })).status, 404);
});

test('parse: only the four fields and a reason; names are trimmed, undefined means not sent', () => {
  const ok = parseAppearanceUpdate({ websiteTheme: 'playful', platformName: '  Dukaan   Hub ', accent: undefined, reason: '  hi  ' });
  assert.deepEqual(ok, { ok: true, changes: { websiteTheme: 'playful', platformName: 'Dukaan Hub' }, reason: 'hi' });
  assert.deepEqual(parseAppearanceUpdate({ accent: 'claude', reason: '   ' }), { ok: true, changes: { accent: 'claude' }, reason: null });
  assert.equal(parseAppearanceUpdate(null).ok, true, 'an empty body parses; the route answers 400 because nothing was sent');
  assert.equal(parseAppearanceUpdate({ font: 'lora', unknown: 1 }).ok, false);
});

test('read and next helpers are plain functions; an unknown stored value reads as the default; a removed id is remembered as legacy', () => {
  for (const stored of [{ theme: 'gone' }, { theme: 'toString' }, { theme: 3 }, undefined, null, 'dusk', []]) {
    assert.equal(readStoredWebsiteTheme(stored).theme, 'dusk', JSON.stringify(stored));
    assert.equal(readStoredWebsiteTheme(stored).isDefault, true, JSON.stringify(stored));
  }
  assert.equal(readStoredTheme({ theme: 'gone-theme' }).theme, 'claude');
  assert.deepEqual([readStoredTheme({ theme: 'amber-minimal' }).theme, readStoredTheme({ theme: 'amber-minimal' }).legacy, readStoredTheme({ theme: 'claude' }).legacy], ['claude', 'amber-minimal', null]);
  assert.deepEqual([readStoredFont({ font: 'classic' }).font, readStoredFont({ font: 'classic' }).legacy, readStoredFont({ font: 'zzz' }).isDefault], ['playfair', 'classic', true]);
  for (const stored of [{ name: '<script>' }, { name: 3 }, { name: '' }, { name: 'x' }, undefined, null, []]) assert.equal(readStoredPlatformName(stored).name, 'AoaKhareedLou', JSON.stringify(stored));
  assert.equal(readStoredTheme({ theme: 'claude', updatedBy: 'not-an-id' }).updatedBy, null);
  const at = new Date('2026-12-15T00:00:00Z');
  assert.deepEqual(nextWebsiteTheme('editorial', ADMIN, at), { theme: 'editorial', updatedBy: ADMIN, updatedAt: '2026-12-15T00:00:00.000Z' });
  assert.deepEqual(nextTheme('claude', ADMIN, at).theme, 'claude');
  assert.deepEqual(nextFont('lora', ADMIN, at).font, 'lora');
  assert.deepEqual(nextPlatformName('Bazaar', ADMIN, at).name, 'Bazaar');
  assert.deepEqual(appearanceChangesAgainst({ websiteTheme: { theme: 'dusk' } }, { websiteTheme: 'dusk', accent: 'claude' }).map((c) => c.field), ['accent']);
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
