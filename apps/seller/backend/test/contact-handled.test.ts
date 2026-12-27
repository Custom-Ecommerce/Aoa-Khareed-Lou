import { afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { internalRequestHeaders } from '@markaz/platform-kit/internal-signature';
import { ContactMessage } from '@/lib/services';

// Sprint 17 (decision 24): the platform's contact inbox. A message is open or handled; an admin marks it handled or opens it again. The model is a small fake.

const MOD = 'm'.repeat(40);
const oid = (n: number): string => n.toString(16).padStart(24, '0');
const ADMIN = oid(900);
const NEW = oid(501);
const OLD = oid(502);
const DONE = oid(503);
const STORE_MESSAGE = oid(504);
const T0 = new Date('2026-11-01T10:00:00Z');
const at = (minutes: number): Date => new Date(T0.getTime() + minutes * 60_000);

type Row = Record<string, any>;
const Model = ContactMessage as any;
let rows: Row[] = [];
let restore: () => void = () => {};
const routes: Record<string, (r: NextRequest) => Promise<Response>> = {};

/** The part of Mongo this inbox uses: equality and $in, where null also matches a field that is not there. */
const matches = (row: Row, filter: Row): boolean =>
  Object.entries(filter).every(([key, want]) => {
    const have = row[key] ?? null;
    return want !== null && typeof want === 'object' && '$in' in want ? (want.$in as unknown[]).includes(have) : have === want;
  });
const query = (found: Row[]) => {
  let list = [...found];
  const q: any = {
    sort: (by: Row) => ((list = list.sort((a, b) => (by.createdAt === -1 ? 1 : -1) * (b.createdAt.getTime() - a.createdAt.getTime()))), q),
    skip: (n: number) => ((list = list.slice(n)), q),
    limit: (n: number) => ((list = list.slice(0, n)), q),
    lean: async () => structuredClone(list),
  };
  return q;
};

before(async () => {
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  for (const name of ['list', 'detail', 'status']) routes[name] = (await import('../src/app/api/internal/support/contact/' + name + '/route')).POST;
});

beforeEach(() => {
  process.env.MODERATION_API_SECRET = MOD;
  const base = { scope: 'platform', store: null, phone: null, consent: true, replies: [], updatedAt: T0 };
  rows = [
    { ...base, _id: NEW, name: 'Sana', email: 'sana@example.test', message: 'Which plan is right for me?', status: 'new', revision: 0, createdAt: at(3) },
    // Written before a message had a status.
    { ...base, _id: OLD, name: 'Omar', email: 'omar@example.test', message: 'An old message', createdAt: at(1) },
    { ...base, _id: DONE, name: 'Hina', email: 'hina@example.test', message: 'Thank you', status: 'handled', handledAt: at(9), handledBy: ADMIN, internalNote: 'Answered by email', revision: 1, createdAt: at(2) },
    { ...base, _id: STORE_MESSAGE, scope: 'store', store: oid(11), name: 'Shopper', email: 's@example.test', message: 'For the store only', status: 'new', revision: 0, createdAt: at(4) },
  ];
  const saved = { connect: (mongoose as any).connect, ...Object.fromEntries(['find', 'findOne', 'countDocuments', 'updateOne'].map((m) => [m, Model[m]])) } as Row;
  (mongoose as any).connect = async () => mongoose;
  Model.find = (filter: Row) => query(rows.filter((r) => matches(r, filter)));
  Model.findOne = (filter: Row) => ({ lean: async () => structuredClone(rows.find((r) => matches(r, filter)) ?? null) });
  Model.countDocuments = async (filter: Row) => rows.filter((r) => matches(r, filter)).length;
  Model.updateOne = async (filter: Row, update: Row) => {
    const row = rows.find((r) => matches(r, filter));
    if (!row) return { matchedCount: 0 };
    Object.assign(row, structuredClone(update.$set));
    row.revision = (row.revision ?? 0) + update.$inc.revision;
    return { matchedCount: 1 };
  };
  restore = () => {
    (mongoose as any).connect = saved.connect;
    for (const m of ['find', 'findOne', 'countDocuments', 'updateOne']) Model[m] = saved[m];
    delete process.env.MODERATION_API_SECRET;
  };
});
afterEach(() => restore());

async function call(name: string, body: unknown, secret = MOD): Promise<{ status: number; body: Row }> {
  const path = '/api/internal/support/contact/' + name;
  const raw = JSON.stringify(body);
  const headers = { 'content-type': 'application/json', ...internalRequestHeaders(secret, { method: 'POST', path, adminId: ADMIN, body: raw }) };
  const res = await routes[name]!(new NextRequest('http://seller.test' + path, { method: 'POST', headers, body: raw }));
  return { status: res.status, body: (await res.json()) as Row };
}
const row = (id: string): Row => rows.find((r) => r._id === id)!;

test('the list filters by open, handled or all, counts each, and never shows a store message; a message without a status is open', async () => {
  const all = await call('list', {});
  assert.deepEqual(all.body.docs.map((d: Row) => [d.id, d.status]), [[NEW, 'open'], [DONE, 'handled'], [OLD, 'open']]);
  assert.deepEqual(all.body.counts, { open: 2, handled: 1, all: 3 });
  assert.equal(all.body.totalDocs, 3);
  const open = await call('list', { status: 'open' });
  assert.deepEqual(open.body.docs.map((d: Row) => d.id), [NEW, OLD]);
  assert.equal(open.body.totalDocs, 2);
  assert.deepEqual(open.body.counts, { open: 2, handled: 1, all: 3 }, 'the counts do not follow the filter');
  const handled = await call('list', { status: 'handled' });
  assert.deepEqual(handled.body.docs.map((d: Row) => [d.id, d.handledAt, d.handledBy, d.internalNote]), [[DONE, at(9).toISOString(), ADMIN, 'Answered by email']]);
  assert.equal(handled.body.totalDocs, 1);
});

test('the pages follow the filter', async () => {
  const second = await call('list', { status: 'open', limit: 1, page: 2 });
  assert.deepEqual([second.body.docs[0].id, second.body.totalDocs, second.body.totalPages], [OLD, 2, 2]);
});

test('mark as handled: who (the signed admin), when, the note and a new revision are saved', async () => {
  const before = Date.now();
  const res = await call('status', { id: NEW, revision: 0, status: 'handled', note: '  Called back  ' });
  assert.equal(res.status, 200);
  assert.deepEqual([res.body.message.status, res.body.message.handledBy, res.body.message.internalNote, res.body.message.revision], ['handled', ADMIN, 'Called back', 1]);
  assert.ok(row(NEW).handledAt instanceof Date && row(NEW).handledAt.getTime() >= before);
  assert.equal(row(NEW).status, 'handled');
});

test('an old message without a status or a revision can be marked too', async () => {
  const res = await call('status', { id: OLD, revision: 0, status: 'handled' });
  assert.deepEqual([res.status, res.body.message.status, res.body.message.internalNote], [200, 'handled', null]);
});

test('re-open: the message is open again without a handler or a time, and the note stays', async () => {
  const res = await call('status', { id: DONE, revision: 1, status: 'open' });
  assert.equal(res.status, 200);
  assert.deepEqual([res.body.message.status, res.body.message.handledAt, res.body.message.handledBy, res.body.message.internalNote, res.body.message.revision], ['open', null, null, 'Answered by email', 2]);
  assert.deepEqual([row(DONE).status, row(DONE).handledAt, row(DONE).handledBy], ['new', null, null]);
  assert.deepEqual((await call('list', {})).body.counts, { open: 3, handled: 0, all: 3 });
});

test('an empty note clears the old one', async () => {
  await call('status', { id: DONE, revision: 1, status: 'open' });
  assert.equal((await call('status', { id: DONE, revision: 2, status: 'handled', note: '   ' })).body.message.internalNote, null);
});

test('two admins at once: the second gets 409 and does not replace the first; the same state twice is 409 too', async () => {
  assert.equal((await call('status', { id: NEW, revision: 0, status: 'handled', note: 'First' })).status, 200);
  const second = await call('status', { id: NEW, revision: 0, status: 'handled', note: 'Second' });
  assert.deepEqual([second.status, second.body.code], [409, 'CONTACT_REVISION_CONFLICT']);
  assert.equal((await call('status', { id: NEW, revision: 1, status: 'handled', note: 'Again' })).status, 409);
  assert.deepEqual([row(NEW).internalNote, row(NEW).revision], ['First', 1]);
});

test('refused: a store message and an unknown id (404), a bad status, a too long note or an extra field (422), a wrong signature (401)', async () => {
  assert.equal((await call('status', { id: STORE_MESSAGE, revision: 0, status: 'handled' })).status, 404);
  assert.equal(row(STORE_MESSAGE).status, 'new');
  assert.equal((await call('status', { id: oid(999), revision: 0, status: 'handled' })).status, 404);
  for (const bad of [{ status: 'closed' }, { status: 'handled', note: 'x'.repeat(1001) }, { status: 'handled', handledBy: 'someone' }]) {
    assert.equal((await call('status', { id: NEW, revision: 0, ...bad })).status, 422, JSON.stringify(bad).slice(0, 50));
  }
  assert.equal((await call('status', { id: NEW, revision: 0, status: 'handled' }, 'w'.repeat(40))).status, 401);
  assert.equal(row(NEW).status, 'new');
});
