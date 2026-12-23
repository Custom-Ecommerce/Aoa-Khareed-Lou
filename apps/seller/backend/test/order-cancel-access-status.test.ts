// Order cancel: access and body, which statuses, concurrency. Split from test/order-cancel.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/order-cancel-world.ts.
import { orderCancelResponseSchema, USER_A, STORE_A, STORE_B, ORDER_A, ORDER_B, SHIRT, SHIRT_M, setOrders, movements, audits, setAudits, tokenB, tokenAdmin, holdReads, cancelWrites, seedOrder, post, cancel, stored, units } from './support/order-cancel-world';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

// ---------------------------------------------------------------------------------------------------------------------
// Access and body

test('cancel: no login is 401; an admin session is 403 whatever the body', async () => {
  seedOrder('pending');
  assert.equal((await post(ORDER_A, { reason: 'Out of stock' }, null)).status, 401);
  assert.equal((await post(ORDER_A, { reason: 'Out of stock' }, tokenAdmin, { 'x-store-id': STORE_A })).status, 403);
  assert.equal((await post(ORDER_A, {}, tokenAdmin, { 'x-store-id': STORE_A })).status, 403);
  assert.equal(stored().status, 'pending');
  assert.equal(cancelWrites, 0);
});

test("cancel: seller B naming seller A's store is 403; another store's order and a bad id are 404", async () => {
  seedOrder('pending');
  seedOrder('pending', { _id: ORDER_B, store: STORE_B });
  assert.equal((await post(ORDER_A, { reason: 'Out of stock' }, tokenB, { 'x-store-id': STORE_A })).status, 403);
  assert.equal((await post(ORDER_B, { reason: 'Out of stock' })).status, 404);
  assert.equal((await post('not-an-id', { reason: 'Out of stock' })).status, 404);
  assert.equal(stored().status, 'pending');
  assert.equal(stored(ORDER_B).status, 'pending');
  assert.equal(cancelWrites, 0);
});

test('cancel: a missing, short or long reason, a long note, or a non-JSON body is 400 ORDER_BODY_INVALID', async () => {
  seedOrder('pending');
  const cases: Array<[unknown, string | null]> = [
    [{}, 'reason'],
    [{ reason: 'ab' }, 'reason'],
    [{ reason: '   no   '.repeat(1) }, 'reason'],
    [{ reason: 'x'.repeat(201) }, 'reason'],
    [{ reason: 'Out of stock', note: 'x'.repeat(501) }, 'note'],
    ['not json', null],
  ];
  for (const [body, field] of cases) {
    const res = await cancel(ORDER_A, body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.body.errors[0].code, 'ORDER_BODY_INVALID');
    assert.equal(res.body.errors[0].field, field, JSON.stringify(body));
  }
  assert.equal(stored().status, 'pending');
});

test('cancel: unknown keys in the body are ignored and never stored', async () => {
  seedOrder('pending');
  const res = await cancel(ORDER_A, { reason: 'Out of stock', status: 'delivered', cancelReason: 'x', store: STORE_B, total: 1 });
  assert.equal(res.status, 200);
  assert.equal(stored().cancelReason, 'Out of stock');
  assert.equal(stored().store, STORE_A);
  assert.equal(stored().total, 2000);
});

// ---------------------------------------------------------------------------------------------------------------------
// Which statuses

test('cancel: allowed from pending, confirmed and processing; sets status, reason, dates and one history entry', async () => {
  for (const from of ['pending', 'confirmed', 'processing']) {
    setOrders([]);
    setAudits([]);
    seedOrder(from);
    const before = Date.now();
    const { status, body, headers } = await cancel(ORDER_A, { reason: '  Customer asked to cancel  ', note: ' called twice ' });
    assert.equal(status, 200, from);
    assert.equal(headers.get('cache-control'), 'no-store');
    assert.equal(orderCancelResponseSchema.safeParse(body).success, true, from);
    const row = stored();
    assert.equal(row.status, 'cancelled');
    assert.equal(row.cancelReason, 'Customer asked to cancel');
    assert.ok(row.cancelledAt instanceof Date && row.cancelledAt.getTime() >= before);
    assert.ok(row.stockRestoredAt instanceof Date);
    assert.equal(row.statusHistory.length, 1);
    const entry = row.statusHistory[0];
    assert.deepEqual(Object.keys(entry).sort(), ['at', 'by', 'from', 'note', 'to']);
    assert.equal(entry.from, from);
    assert.equal(entry.to, 'cancelled');
    assert.ok(entry.by instanceof mongoose.Types.ObjectId, 'history by is the user ObjectId');
    assert.equal(String(entry.by), USER_A);
    assert.equal(entry.note, 'called twice');
    assert.equal(body.order.status, 'cancelled');
    assert.equal(body.order.canCancel, false);
    assert.deepEqual(body.order.allowedNext, []);
    assert.equal(body.order.cancelReason, 'Customer asked to cancel');
    assert.equal(audits.length, 1);
    assert.equal(audits[0].action, 'order.cancel');
    assert.equal(audits[0].actorId, 'seller:' + USER_A);
    assert.equal(audits[0].details.from, from);
  }
});

test('cancel: dispatched, delivered and returned are refused with 422 dispatched_or_later; nothing moves', async () => {
  for (const from of ['dispatched', 'delivered', 'returned']) {
    setOrders([]);
    seedOrder(from);
    const { status, body } = await cancel();
    assert.equal(status, 422, from);
    assert.equal(body.errors[0].code, 'ORDER_CANCEL_ILLEGAL');
    assert.equal(body.errors[0].status, from);
    assert.equal(body.errors[0].reason, 'dispatched_or_later');
    assert.equal(stored().status, from);
  }
  assert.equal(cancelWrites, 0);
  assert.equal(units(SHIRT, SHIRT_M), 1);
  assert.equal(movements.length, 0);
});

test('cancel: an already cancelled order is 422 already_cancelled and gets no stock again', async () => {
  seedOrder('cancelled', { stockRestoredAt: new Date('2026-11-02T10:00:00Z') });
  const { status, body } = await cancel();
  assert.equal(status, 422);
  assert.equal(body.errors[0].reason, 'already_cancelled');
  assert.equal(units(SHIRT, SHIRT_M), 1);
  assert.equal(movements.length, 0);
});

test('cancel: a corrupt stored status is 422 unknown_status', async () => {
  seedOrder('shipped');
  const { status, body } = await cancel();
  assert.equal(status, 422);
  assert.equal(body.errors[0].reason, 'unknown_status');
});

// ---------------------------------------------------------------------------------------------------------------------
// Concurrency

test('cancel: two parallel cancels restore stock once; the loser gets 422 already_cancelled', async () => {
  seedOrder('pending');
  holdReads(2);
  const results = await Promise.all([cancel(), cancel()]);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 422]);
  const loser = results.find((r) => r.status === 422)!;
  assert.equal(loser.body.errors[0].reason, 'already_cancelled');
  assert.equal(cancelWrites, 1);
  assert.equal(stored().statusHistory.length, 1);
  assert.equal(units(SHIRT, SHIRT_M), 3, '1 in stock + 2 back, once');
  assert.equal(movements.length, 1);
  assert.equal(audits.length, 1);
});

test('cancel: when a parallel status change lands between the read and the write the answer is 409', async () => {
  seedOrder('pending');
  holdReads(1, () => {
    stored().status = 'confirmed';
  });
  const { status, body } = await cancel();
  assert.equal(status, 409);
  assert.equal(body.errors[0].code, 'ORDER_STATUS_CHANGED');
  assert.equal(body.errors[0].status, 'confirmed');
  assert.equal(body.errors[0].canCancel, true);
  assert.equal(stored().status, 'confirmed');
  assert.equal(cancelWrites, 0);
  assert.equal(movements.length, 0);
});
