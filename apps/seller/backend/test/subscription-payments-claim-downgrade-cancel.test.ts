// Subscription payments: the claim, downgrade and cancel. Split from test/subscription-payments.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/subscription-payments-world.ts.
import { A, STORE_A, STORE_A2, NOW, at, type Row, PaymentModel, payments, setPayments, subs, setSubs, users, setStoreRows, setProductCounts, setSeatCounts, setKeyCounts, audits, setFailSubscriptionUpdate, tokenA, tokenB, tokenAdmin, subscriptionGET, claimPOST, downgradePOST, cancelPOST, payment, sub, sellerReq, json, errorOf } from './support/subscription-payments-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownPaymentSchema, ownSubscriptionResponseSchema } from '@markaz/contracts/subscription-payments';

// =====================================================================================================================================
// POST /api/subscription/payments/claim ("I paid")

const claimBody = (paymentId: string, extra: Row = {}) => ({ paymentId, method: 'jazzcash', reference: 'TX-77812', proofUrl: 'https://example.com/slip.jpg', ...extra });

test('I paid: requested becomes claimed with the method, the reference and the proof link; the audit line says so', async () => {
  setPayments([payment()]);
  const res = await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(payments[0]!._id, { proofUrl: 'https://example.com/slip.jpg' })));
  assert.equal(res.status, 200);
  const { payment: out } = await json(res);
  assert.equal(ownPaymentSchema.safeParse(out).success, true);
  assert.deepEqual([out.status, out.method, out.reference, out.proofUrl], ['claimed', 'jazzcash', 'TX-77812', 'https://example.com/slip.jpg']);
  assert.notEqual(out.claimedAt, null);
  assert.deepEqual([payments[0]!.status, payments[0]!.isOpen, payments[0]!.revision], ['claimed', true, 1]);
  assert.deepEqual(audits.map((a) => a.action), ['subscription_payment.claim']);
  assert.deepEqual([audits[0]!.details.method, audits[0]!.details.reference], ['jazzcash', 'TX-77812']);
});

test('I paid without any proof is refused and stores nothing (Sprint 17, decision 15)', async () => {
  setPayments([payment()]);
  const err = await errorOf(await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(payments[0]!._id, { proofUrl: undefined }))));
  assert.deepEqual([err.status, err.field], [400, 'proof']);
  assert.deepEqual([payments[0]!.status, payments[0]!.proofUrl], ['requested', null]);
});

test('Seller B can neither see nor claim Seller A\'s payment: the same 404 as an unknown id, and A\'s payment is untouched', async () => {
  setPayments([payment()]);
  const foreign = await errorOf(await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenB, claimBody(payments[0]!._id))));
  assert.equal(foreign.status, 404);
  const unknown = await errorOf(await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenB, claimBody('65a0000000000000000eaaaa'))));
  assert.deepEqual([unknown.status, unknown.message], [404, foreign.message]);
  assert.deepEqual([payments[0]!.status, payments[0]!.revision], ['requested', 0]);
  assert.equal(audits.length, 0);
  const list = await json(await subscriptionGET(sellerReq('GET', '/api/subscription', tokenB)));
  assert.deepEqual(list.payments, []);
});

test('the claim body cannot carry an amount, a status or a decision: a 400 naming the field', async () => {
  setPayments([payment()]);
  for (const extra of [{ amountRs: 1 }, { status: 'confirmed' }, { decidedBy: 'x' }, { periodEnd: '2030-01-01T00:00:00Z' }]) {
    const err = await errorOf(await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(payments[0]!._id, extra))));
    assert.deepEqual([err.status, err.field], [400, Object.keys(extra)[0]], JSON.stringify(extra));
  }
  assert.equal(payments[0]!.status, 'requested');
});

test('the claim is checked field by field: method, reference, proof link and payment id', async () => {
  setPayments([payment()]);
  const id = payments[0]!._id;
  const cases: Array<[Row, string]> = [
    [{ method: 'cash' }, 'method'],
    [{ reference: '' }, 'reference'],
    [{ reference: 'x'.repeat(101) }, 'reference'],
    [{ reference: '<b>1</b>' }, 'reference'],
    [{ proofUrl: 'http://example.com/a.jpg' }, 'proofUrl'],
    [{ proofUrl: 'javascript:alert(1)' }, 'proofUrl'],
    [{ proofUrl: 'https://' + 'x'.repeat(300) }, 'proofUrl'],
    [{ paymentId: 'nope' }, 'paymentId'],
  ];
  for (const [extra, field] of cases) {
    const err = await errorOf(await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, { ...claimBody(id), ...extra })));
    assert.deepEqual([err.status, err.field], [400, field], JSON.stringify(extra).slice(0, 50));
  }
  assert.equal(payments[0]!.status, 'requested');
});

test('claiming twice, or claiming a decided payment, is a 409 and changes nothing', async () => {
  setPayments([payment()]);
  const id = payments[0]!._id;
  assert.equal((await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(id)))).status, 200);
  const twice = await errorOf(await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(id, { reference: 'OTHER' }))));
  assert.deepEqual([twice.status, twice.code], [409, 'PAYMENT_NOT_REQUESTED']);
  assert.equal(payments[0]!.reference, 'TX-77812', 'the first claim stands');

  setPayments([payment({ status: 'confirmed', isOpen: false })]);
  assert.equal((await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(payments[0]!._id)))).status, 409);
});

test('the claim is ONE compare-and-set: when the payment moved between the read and the write, nothing is overwritten (409)', async () => {
  setPayments([payment()]);
  const original = PaymentModel.findOneAndUpdate;
  PaymentModel.findOneAndUpdate = (filter: Row, change: Row) => {
    payments[0]!.status = 'rejected';
    payments[0]!.isOpen = false;
    return original(filter, change);
  };
  try {
    const err = await errorOf(await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(payments[0]!._id))));
    assert.deepEqual([err.status, err.code], [409, 'PAYMENT_NOT_REQUESTED']);
    assert.equal(payments[0]!.status, 'rejected');
  } finally {
    PaymentModel.findOneAndUpdate = original;
  }
});

test('the claim limiter: 10 an hour per seller, then 429', async () => {
  setPayments([payment()]);
  const id = payments[0]!._id;
  for (let i = 0; i < 10; i += 1) await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(id)));
  assert.equal((await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenA, claimBody(id)))).status, 429);
});

test('claim: 401 without a session and 403 for an admin session', async () => {
  setPayments([payment()]);
  assert.equal((await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', null, claimBody(payments[0]!._id)))).status, 401);
  assert.equal((await claimPOST(sellerReq('POST', '/api/subscription/payments/claim', tokenAdmin, claimBody(payments[0]!._id)))).status, 403);
});

// =====================================================================================================================================
// Downgrade

test('a downgrade that fits is stored as pending and takes effect at the period end: the plan in force does not change now', async () => {
  setSubs([sub()]);
  const res = await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'starter' }));
  assert.equal(res.status, 200);
  const body = await json(res);
  assert.equal(ownSubscriptionResponseSchema.safeParse(body).success, true);
  assert.deepEqual([body.subscription.pendingPlanKey, body.subscription.planKey, body.subscription.status], ['starter', 'growth', 'active']);
  assert.deepEqual([subs[0]!.pendingPlanKey, subs[0]!.planKey, subs[0]!.revision], ['starter', 'growth', 1]);
  assert.deepEqual(audits.map((a) => a.action), ['subscription.downgrade_scheduled']);
  const effective = await (await import('../src/lib/plan')).loadEffectivePlan(A, NOW);
  assert.deepEqual([effective.key, effective.status], ['growth', 'active']);
});

test('a downgrade that does not fit is a 422 listing what exceeds, per limit', async () => {
  setSubs([sub()]);
  setStoreRows([{ _id: STORE_A, owner: A }, { _id: STORE_A2, owner: A }, { _id: '65a000000000000000000014', owner: A }]);
  setProductCounts({ [STORE_A]: 120, [STORE_A2]: 5 });
  const res = await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'starter' }));
  assert.equal(res.status, 422);
  const body = await json(res);
  assert.equal(body.code, 'DOWNGRADE_EXCEEDS_LIMITS');
  assert.deepEqual(body.exceeds, [{ limit: 'stores', allowed: 2, used: 3 }, { limit: 'products', allowed: 100, used: 120 }]);
  assert.match(body.errors[0].message, /stores: the Starter plan allows 2 and you have 3/);
  assert.equal(subs[0]!.pendingPlanKey, null);
  assert.equal(audits.length, 0);
});

test('a downgrade that would leave too many team seats or API keys in a store is refused, counting the busiest store of each (S8-B4)', async () => {
  setSubs([sub()]);
  setStoreRows([{ _id: STORE_A, owner: A }, { _id: STORE_A2, owner: A }]);
  setSeatCounts({ [STORE_A]: 3, [STORE_A2]: 1 });
  setKeyCounts({ [STORE_A2]: 2 });
  const res = await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'starter' }));
  assert.equal(res.status, 422);
  const body = await json(res);
  assert.equal(body.code, 'DOWNGRADE_EXCEEDS_LIMITS');
  assert.deepEqual(body.exceeds, [{ limit: 'staffSeats', allowed: 1, used: 3 }, { limit: 'apiKeys', allowed: 1, used: 2 }]);
  assert.match(body.errors[0].message, /staff seats in a store: the Starter plan allows 1 and you have 3/);
  assert.match(body.errors[0].message, /API keys in a store: the Starter plan allows 1 and you have 2/);
  assert.equal(subs[0]!.pendingPlanKey, null);

  // The limits are per store: one seat and one key in EACH store fit a plan that allows one.
  setSeatCounts({ [STORE_A]: 1, [STORE_A2]: 1 });
  setKeyCounts({ [STORE_A]: 1, [STORE_A2]: 1 });
  assert.equal((await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'starter' }))).status, 200);
  assert.equal(subs[0]!.pendingPlanKey, 'starter');
});

test('Free as the target: its own limits count (1 store, 10 products in a store)', async () => {
  setSubs([sub()]);
  setStoreRows([{ _id: STORE_A, owner: A }, { _id: STORE_A2, owner: A }]);
  setProductCounts({ [STORE_A]: 12, [STORE_A2]: 3 });
  const body = await json(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'free' })));
  assert.deepEqual(body.exceeds, [{ limit: 'stores', allowed: 1, used: 2 }, { limit: 'products', allowed: 10, used: 12 }]);
  setStoreRows([{ _id: STORE_A, owner: A }]);
  setProductCounts({ [STORE_A]: 10 });
  assert.equal((await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'free' }))).status, 200);
  assert.equal(subs[0]!.pendingPlanKey, 'free');
});

test('the seller\'s own store-limit override wins over the target plan\'s store limit', async () => {
  setSubs([sub()]);
  setStoreRows([{ _id: STORE_A, owner: A }, { _id: STORE_A2, owner: A }]);
  setProductCounts({});
  users[A]!.storeLimitOverride = 5;
  assert.equal((await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'free' }))).status, 200);
});

test('a pending downgrade can be taken back with planKey null; taking back when none is pending writes nothing', async () => {
  setSubs([sub({ pendingPlanKey: 'starter' })]);
  const body = await json(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: null })));
  assert.equal(body.subscription.pendingPlanKey, null);
  assert.deepEqual(audits.map((a) => a.action), ['subscription.downgrade_cancelled']);
  const revision = subs[0]!.revision;
  await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: null }));
  assert.equal(subs[0]!.revision, revision);
});

test('not a downgrade: the plan you are on, and a dearer plan, are 422 NOT_A_DOWNGRADE; an unknown plan is 404', async () => {
  setSubs([sub()]);
  for (const planKey of ['growth', 'pro']) {
    const err = await errorOf(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey })));
    assert.deepEqual([err.status, err.code], [422, 'NOT_A_DOWNGRADE'], planKey);
  }
  assert.equal((await errorOf(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'gold' })))).status, 404);
  assert.equal(subs[0]!.pendingPlanKey, null);
});

test('a seller on the Free plan (no subscription) has nothing to downgrade: 409 NOTHING_TO_CHANGE', async () => {
  const err = await errorOf(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'free' })));
  assert.deepEqual([err.status, err.code], [409, 'NOTHING_TO_CHANGE']);
  setSubs([sub({ status: 'expired', currentPeriodEnd: at(-40) })]);
  assert.equal((await errorOf(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'free' })))).status, 409, 'expired means Free already');
});

test('a downgrade of the subscription that moved between the read and the write is a 409, not an overwrite', async () => {
  setSubs([sub()]);
  setFailSubscriptionUpdate(true);
  const err = await errorOf(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'starter' })));
  assert.deepEqual([err.status, err.code], [409, 'SUBSCRIPTION_CHANGED']);
  assert.equal(subs[0]!.pendingPlanKey, null);
});

test('downgrade: only the signed-in seller\'s own subscription is read or written; B has none', async () => {
  setSubs([sub()]);
  assert.equal((await errorOf(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenB, { planKey: 'starter' })))).status, 409);
  assert.equal(subs[0]!.pendingPlanKey, null);
  assert.equal((await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', null, { planKey: 'starter' }))).status, 401);
  assert.equal((await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenAdmin, { planKey: 'starter' }))).status, 403);
  assert.deepEqual((await errorOf(await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'starter', now: true })))).field, 'now');
});

// =====================================================================================================================================
// Cancel

test('cancel at the period end sets the flag, the plan stays in force, and the cancel can be taken back', async () => {
  setSubs([sub()]);
  const set = await json(await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: true })));
  assert.equal(ownSubscriptionResponseSchema.safeParse(set).success, true);
  assert.deepEqual([set.subscription.cancelAtPeriodEnd, set.subscription.status, set.subscription.planKey], [true, 'active', 'growth']);
  assert.equal(subs[0]!.cancelAtPeriodEnd, true);
  const effective = await (await import('../src/lib/plan')).loadEffectivePlan(A, NOW);
  assert.deepEqual([effective.key, effective.status], ['growth', 'active']);

  const unset = await json(await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: false })));
  assert.equal(unset.subscription.cancelAtPeriodEnd, false);
  assert.deepEqual(audits.map((a) => a.action), ['subscription.cancel_scheduled', 'subscription.cancel_withdrawn']);
});

test('setting the value it already has is a 200 and writes nothing', async () => {
  setSubs([sub({ cancelAtPeriodEnd: true })]);
  const res = await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: true }));
  assert.equal(res.status, 200);
  assert.deepEqual([subs[0]!.revision, audits.length], [0, 0]);
});

test('only a paid, running period can be cancelled: none, grace, expired and trial are 409', async () => {
  assert.equal((await errorOf(await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: true })))).code, 'NOTHING_TO_CHANGE');
  for (const status of ['grace', 'expired', 'trial']) {
    setSubs([sub({ status, currentPeriodEnd: at(-2), graceUntil: at(3), trialEndsAt: at(3) })]);
    const err = await errorOf(await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: true })));
    assert.equal(err.status, 409, status);
    assert.equal(subs[0]!.cancelAtPeriodEnd, false, status);
  }
});

test('cancel: the body must be a boolean (400 with the field); 401, 403; a moved subscription is a 409', async () => {
  setSubs([sub()]);
  assert.deepEqual((await errorOf(await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: 'yes' })))).field, 'cancelAtPeriodEnd');
  assert.equal((await cancelPOST(sellerReq('POST', '/api/subscription/cancel', null, { cancelAtPeriodEnd: true }))).status, 401);
  assert.equal((await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenAdmin, { cancelAtPeriodEnd: true }))).status, 403);
  setFailSubscriptionUpdate(true);
  assert.equal((await errorOf(await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: true })))).code, 'SUBSCRIPTION_CHANGED');
});

test('the downgrade and cancel limiter: 20 an hour per seller, then 429', async () => {
  setSubs([sub()]);
  for (let i = 0; i < 20; i += 1) await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: i % 2 === 0 }));
  assert.equal((await cancelPOST(sellerReq('POST', '/api/subscription/cancel', tokenA, { cancelAtPeriodEnd: true }))).status, 429);
  assert.equal((await downgradePOST(sellerReq('POST', '/api/subscription/downgrade', tokenA, { planKey: 'starter' }))).status, 429, 'the two routes share the allowance');
});
