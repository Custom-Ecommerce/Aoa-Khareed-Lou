// Subscription payments: the admin side (signed internal routes) and the libraries directly. Split from test/subscription-payments.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/subscription-payments-world.ts.
import { A, B, ADMIN, NOW, at, type Row, PaymentModel, AuditModel, payments, setPayments, subs, setSubs, plans, setPlans, audits, setFailSubscriptionUpdate, setFailSubscriptionCreate, tokenA, tokenAdmin, paymentsPOST, internalListGET, confirmPOST, rejectPOST, voidPOST, payment, claimed, sub, sellerReq, signed, json, errorOf } from './support/subscription-payments-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminPaymentListSchema } from '@markaz/contracts/subscription-payments';
import { claimPayment, requestUpgrade } from '../src/lib/subscription-payments';
import { confirmPayment, rejectPayment, voidPayment } from '../src/lib/subscription-payment-admin';
import { addPakistanMonths } from '@markaz/contracts/pakistan-day';

// =====================================================================================================================================
// The admin side: the signed internal routes (confirm, reject, void, list)

const CONFIRM = '/api/internal/subscription-payments/confirm';
const REJECT = '/api/internal/subscription-payments/reject';
const VOID = '/api/internal/subscription-payments/void';
const LIST = '/api/internal/subscription-payments';

test('the internal routes answer only a signed call: an unsigned one, a seller session, an admin session and a wrong secret are all 401', async () => {
  setPayments([claimed()]);
  const id = payments[0]!._id;
  const body = { paymentId: id, amountRs: 2500, reason: 'Slip checked' };
  const plain = (token: string | null) => sellerReq('POST', CONFIRM, token, body);
  assert.equal((await confirmPOST(plain(null))).status, 401);
  assert.equal((await confirmPOST(plain(tokenA))).status, 401, 'a seller can never confirm their own payment');
  assert.equal((await confirmPOST(plain(tokenAdmin))).status, 401, 'a session is not a signature');
  assert.equal((await confirmPOST(signed('POST', CONFIRM, body, 'w'.repeat(40)))).status, 401);
  assert.equal((await rejectPOST(sellerReq('POST', REJECT, tokenA, { paymentId: id, reason: 'not valid' }))).status, 401);
  assert.equal((await voidPOST(sellerReq('POST', VOID, tokenA, { paymentId: id, reason: 'not valid' }))).status, 401);
  assert.equal((await internalListGET(sellerReq('GET', LIST, tokenA))).status, 401);
  assert.deepEqual([payments[0]!.status, payments[0]!.revision], ['claimed', 0]);
  assert.equal(subs.length, 0);
  delete process.env.MODERATION_API_SECRET;
  assert.equal((await confirmPOST(signed('POST', CONFIRM, body))).status, 503, 'a missing secret closes the routes');
});

test('confirm creates the subscription for a seller who had none: active, the plan, a one month period, no grace, source manual', async () => {
  setPayments([claimed()]);
  const res = await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }));
  assert.equal(res.status, 200);
  const { payment: out } = await json(res);
  assert.deepEqual([out.status, out.decidedBy, out.reason, out.amountRs], ['confirmed', 'admin:' + ADMIN, 'Slip checked', 2500]);
  assert.deepEqual([out.seller.name, out.seller.email, out.planName], ['Ayesha Khan', 'ayesha@example.com', 'Growth']);
  assert.equal(subs.length, 1);
  const created = subs[0]!;
  assert.deepEqual([created.planKey, created.status, created.graceUntil, created.source, created.cancelAtPeriodEnd, created.pendingPlanKey, created.revision], ['growth', 'active', null, 'manual', false, null, 1]);
  assert.equal(created.currentPeriodEnd.getTime(), addPakistanMonths(created.periodStart, 1).getTime());
  assert.deepEqual([payments[0]!.status, payments[0]!.isOpen, payments[0]!.subscriptionBefore, payments[0]!.subscriptionRevisionAfter], ['confirmed', false, null, 1]);
  assert.equal(payments[0]!.periodEnd.getTime(), created.currentPeriodEnd.getTime());
});

test('the audit line of a confirm names the admin, the seller, the plan, the AMOUNT, the method, the reference, the reason and the period', async () => {
  setPayments([claimed()]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }, ADMIN, NOW);
  const entry = audits.find((a) => a.action === 'subscription_payment.confirm')!;
  assert.deepEqual([entry.entity, entry.entityId, entry.actorId], ['subscriptionPayment', payments[0]!._id, 'admin:' + ADMIN]);
  assert.deepEqual(
    [entry.details.seller, entry.details.planKey, entry.details.amountRs, entry.details.method, entry.details.reference, entry.details.reason],
    [A, 'growth', 2500, 'jazzcash', 'TX-1001', 'Slip checked'],
  );
  assert.deepEqual([entry.details.periodStart, entry.details.periodEnd, entry.details.extended], [NOW.toISOString(), '2026-12-20T10:00:00.000Z', false]);
});

test('a renewal while still active extends from the current period end and clears a cancel, a pending downgrade and a stale grace', async () => {
  setSubs([sub({ currentPeriodEnd: at(5), cancelAtPeriodEnd: true, pendingPlanKey: 'starter', graceUntil: at(9) })]);
  setPayments([claimed()]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Renewal paid' }, ADMIN, NOW);
  assert.equal(subs[0]!.periodStart.getTime(), at(5).getTime());
  assert.equal(subs[0]!.currentPeriodEnd.getTime(), addPakistanMonths(at(5), 1).getTime());
  assert.deepEqual([subs[0]!.status, subs[0]!.cancelAtPeriodEnd, subs[0]!.pendingPlanKey, subs[0]!.graceUntil, subs.length], ['active', false, null, null, 1]);
  assert.equal(audits.find((a) => a.action === 'subscription_payment.confirm')!.details.extended, true);
});

test('a payment after the period ended (grace or expired) starts a new period at the confirm date and clears the grace', async () => {
  for (const [status, end, grace] of [['grace', at(-3), at(4)], ['expired', at(-40), null]] as const) {
    setSubs([sub({ status, currentPeriodEnd: end, graceUntil: grace })]);
    setPayments([claimed()]);
    await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Paid late' }, ADMIN, NOW);
    assert.equal(subs[0]!.periodStart.getTime(), NOW.getTime(), status);
    assert.deepEqual([subs[0]!.status, subs[0]!.graceUntil], ['active', null], status);
    assert.equal(subs[0]!.currentPeriodEnd.getTime(), addPakistanMonths(NOW, 1).getTime(), status);
  }
});

test('an upgrade payment switches the plan (and starts at the confirm date: no days carried over)', async () => {
  setSubs([sub({ planKey: 'starter', currentPeriodEnd: at(15) })]);
  setPayments([claimed({ planKey: 'growth' })]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Upgrade paid' }, ADMIN, NOW);
  assert.deepEqual([subs[0]!.planKey, subs[0]!.periodStart.getTime()], ['growth', NOW.getTime()]);
});

test('a DOUBLE confirm has exactly one effect: two at once leave one subscription write and one 409', async () => {
  setPayments([claimed()]);
  const input = { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' };
  const results = await Promise.allSettled([confirmPayment(input, ADMIN, NOW), confirmPayment(input, ADMIN, NOW)]);
  assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
  const lost = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
  assert.equal(lost.reason.status, 409);
  assert.equal(subs.length, 1);
  assert.equal(subs[0]!.revision, 1, 'the subscription was written once');
  assert.equal(payments[0]!.revision, 1, 'the payment was decided once');
  assert.equal(audits.filter((a) => a.action === 'subscription_payment.confirm').length, 1);
});

test('a second confirm after the first is a 409 and the subscription is not extended again', async () => {
  setPayments([claimed()]);
  const first = await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }));
  assert.equal(first.status, 200);
  const end = subs[0]!.currentPeriodEnd.getTime();
  const second = await errorOf(await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' })));
  assert.deepEqual([second.status, second.code], [409, 'PAYMENT_NOT_CLAIMED']);
  assert.equal(subs[0]!.currentPeriodEnd.getTime(), end);
  assert.equal(subs[0]!.revision, 1);
});

test('confirming a rejected, a void or a not yet claimed payment is refused (409) and nothing changes', async () => {
  for (const status of ['rejected', 'void', 'requested']) {
    setPayments([payment({ status, isOpen: status === 'requested' })]);
    const err = await errorOf(await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' })));
    assert.deepEqual([err.status, err.code], [409, 'PAYMENT_NOT_CLAIMED'], status);
    assert.deepEqual([payments[0]!.status, payments[0]!.revision], [status, 0], status);
  }
  assert.equal(subs.length, 0);
});

test('confirm at a different amount than the payment\'s is a 409 PAYMENT_AMOUNT_MISMATCH: the screen was stale', async () => {
  setPayments([claimed()]);
  const err = await errorOf(await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 900, reason: 'Slip checked' })));
  assert.deepEqual([err.status, err.code], [409, 'PAYMENT_AMOUNT_MISMATCH']);
  assert.match(err.message, /Rs\. 2,500/);
  assert.deepEqual([payments[0]!.status, subs.length], ['claimed', 0]);
});

test('confirm needs a whole amount and a reason of 3 or more characters: 422 from the contract, nothing written', async () => {
  setPayments([claimed()]);
  const id = payments[0]!._id;
  for (const body of [{ paymentId: id, amountRs: 2500.5, reason: 'Slip checked' }, { paymentId: id, amountRs: 2500, reason: 'ok' }, { paymentId: id, amountRs: 2500 }, { paymentId: 'x', amountRs: 2500, reason: 'Slip checked' }, { paymentId: id, amountRs: 2500, reason: 'Slip checked', status: 'confirmed' }]) {
    assert.equal((await confirmPOST(signed('POST', CONFIRM, body))).status, 422, JSON.stringify(body));
  }
  assert.equal(payments[0]!.status, 'claimed');
});

test('an unknown payment id is a 404', async () => {
  assert.equal((await confirmPOST(signed('POST', CONFIRM, { paymentId: '65a0000000000000000eaaaa', amountRs: 2500, reason: 'Slip checked' }))).status, 404);
});

test('a plan that no longer exists: 409 PLAN_GONE and the payment stays claimed', async () => {
  setPayments([claimed({ planKey: 'growth' })]);
  setPlans(plans.filter((plan) => plan.key !== 'growth'));
  const err = await errorOf(await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' })));
  assert.deepEqual([err.status, err.code], [409, 'PLAN_GONE']);
  assert.equal(payments[0]!.status, 'claimed');
});

test('if the subscription moved at the same instant, the payment is put back to claimed and the admin is told to try again (nothing half done)', async () => {
  setSubs([sub({ currentPeriodEnd: at(5) })]);
  setPayments([claimed()]);
  setFailSubscriptionUpdate(true);
  const err = await errorOf(await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' })));
  assert.deepEqual([err.status, err.code], [409, 'SUBSCRIPTION_CHANGED']);
  assert.deepEqual([payments[0]!.status, payments[0]!.isOpen, payments[0]!.decidedBy, payments[0]!.periodEnd, payments[0]!.reason], ['claimed', true, null, null, null]);
  assert.equal(subs[0]!.revision, 0);
  assert.equal(audits.filter((a) => a.action === 'subscription_payment.confirm').length, 0);
  setFailSubscriptionUpdate(false);
  assert.equal((await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }))).status, 200, 'and it can be confirmed afterwards');
});

test('a subscription created by someone else in the same instant (the unique index) also puts the payment back', async () => {
  setPayments([claimed()]);
  setFailSubscriptionCreate(true);
  const err = await errorOf(await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' })));
  assert.deepEqual([err.status, err.code], [409, 'SUBSCRIPTION_CHANGED']);
  assert.equal(payments[0]!.status, 'claimed');
});

test('a failing audit write does not undo a confirmed payment', async () => {
  setPayments([claimed()]);
  AuditModel.create = async () => {
    throw new Error('audit down');
  };
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.equal((await confirmPOST(signed('POST', CONFIRM, { paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }))).status, 200);
  } finally {
    console.error = quiet;
  }
  assert.equal(payments[0]!.status, 'confirmed');
});

test('reject: a claimed or requested payment is refused with a reason of 5 or more characters; the subscription is not touched; the seller may ask again', async () => {
  setSubs([sub()]);
  setPayments([claimed()]);
  const res = await rejectPOST(signed('POST', REJECT, { paymentId: payments[0]!._id, reason: 'Amount does not match' }));
  assert.equal(res.status, 200);
  assert.deepEqual([(await json(res)).payment.status, payments[0]!.isOpen, payments[0]!.reason, payments[0]!.decidedBy], ['rejected', false, 'Amount does not match', 'admin:' + ADMIN]);
  assert.equal(subs[0]!.revision, 0);
  assert.deepEqual(audits.map((a) => a.action), ['subscription_payment.reject']);
  assert.equal((await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }))).status, 201, 'the open slot is free again');

  setPayments([payment()]);
  assert.equal((await rejectPOST(signed('POST', REJECT, { paymentId: payments[0]!._id, reason: 'Never paid' }))).status, 200, 'an unclaimed request can be refused too');
});

test('reject: a short reason is 422; a confirmed, rejected or void payment is a 409; a rejected payment can then not be confirmed', async () => {
  setPayments([claimed()]);
  const id = payments[0]!._id;
  assert.equal((await rejectPOST(signed('POST', REJECT, { paymentId: id, reason: 'nope' }))).status, 422);
  assert.equal((await rejectPOST(signed('POST', REJECT, { paymentId: id, reason: 'Amount does not match' }))).status, 200);
  assert.equal((await errorOf(await rejectPOST(signed('POST', REJECT, { paymentId: id, reason: 'Amount does not match' })))).code, 'PAYMENT_NOT_OPEN');
  assert.equal((await confirmPOST(signed('POST', CONFIRM, { paymentId: id, amountRs: 2500, reason: 'Slip checked' }))).status, 409);
  setPayments([payment({ status: 'confirmed', isOpen: false })]);
  assert.equal((await rejectPOST(signed('POST', REJECT, { paymentId: payments[0]!._id, reason: 'Amount does not match' }))).status, 409);
});

test('reject loses cleanly to a decision made at the same instant (compare-and-set): 409 and no overwrite', async () => {
  setPayments([claimed()]);
  const original = PaymentModel.findOneAndUpdate;
  PaymentModel.findOneAndUpdate = (filter: Row, change: Row) => {
    payments[0]!.status = 'confirmed';
    payments[0]!.isOpen = false;
    return original(filter, change);
  };
  try {
    const err = await errorOf(await rejectPOST(signed('POST', REJECT, { paymentId: payments[0]!._id, reason: 'Amount does not match' })));
    assert.deepEqual([err.status, err.code], [409, 'PAYMENT_ALREADY_DECIDED']);
    assert.equal(payments[0]!.status, 'confirmed');
  } finally {
    PaymentModel.findOneAndUpdate = original;
  }
});

test('void: a claimed or requested payment is closed; a rejected one is a 409', async () => {
  setPayments([claimed()]);
  const res = await voidPOST(signed('POST', VOID, { paymentId: payments[0]!._id, reason: 'Seller asked to cancel' }));
  assert.equal(res.status, 200);
  assert.deepEqual([payments[0]!.status, payments[0]!.isOpen], ['void', false]);
  assert.equal((await errorOf(await voidPOST(signed('POST', VOID, { paymentId: payments[0]!._id, reason: 'Seller asked to cancel' })))).code, 'PAYMENT_NOT_VOIDABLE');
  setPayments([payment({ status: 'rejected', isOpen: false })]);
  assert.equal((await voidPOST(signed('POST', VOID, { paymentId: payments[0]!._id, reason: 'Seller asked to cancel' }))).status, 409);
  assert.equal((await voidPOST(signed('POST', VOID, { paymentId: payments[0]!._id, reason: 'no' }))).status, 422);
});

test('void of a CONFIRMED payment takes the subscription back to what it was, while nothing else changed it', async () => {
  setSubs([sub({ planKey: 'starter', currentPeriodEnd: at(3) })]);
  setPayments([claimed({ planKey: 'growth' })]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }, ADMIN, NOW);
  assert.equal(subs[0]!.planKey, 'growth');
  const res = await voidPOST(signed('POST', VOID, { paymentId: payments[0]!._id, reason: 'Payment bounced' }));
  assert.equal(res.status, 200);
  assert.deepEqual([payments[0]!.status, payments[0]!.reason], ['void', 'Payment bounced']);
  assert.deepEqual([subs[0]!.planKey, subs[0]!.status, subs[0]!.currentPeriodEnd.getTime()], ['starter', 'active', at(3).getTime()]);
  assert.equal(audits.find((a) => a.action === 'subscription_payment.void')!.details.subscriptionRestored, true);
});

test('void of a confirmed first payment (no subscription before) leaves the subscription expired, never deleted', async () => {
  setPayments([claimed()]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }, ADMIN, NOW);
  await voidPayment({ paymentId: payments[0]!._id, reason: 'Payment bounced' }, ADMIN, NOW);
  assert.equal(subs.length, 1);
  assert.deepEqual([subs[0]!.status, subs[0]!.planKey], ['expired', 'growth']);
});

test('void of a confirmed payment is refused (409, nothing changed) once the subscription moved on: a later cancel, payment or the expiry job', async () => {
  setPayments([claimed()]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }, ADMIN, NOW);
  subs[0]!.revision += 1;
  const err = await errorOf(await voidPOST(signed('POST', VOID, { paymentId: payments[0]!._id, reason: 'Payment bounced' })));
  assert.deepEqual([err.status, err.code], [409, 'SUBSCRIPTION_CHANGED']);
  assert.deepEqual([payments[0]!.status, subs[0]!.status], ['confirmed', 'active']);
});

test('if the subscription moves while a confirmed payment is being voided, the payment is put back to confirmed', async () => {
  setPayments([claimed()]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }, ADMIN, NOW);
  setFailSubscriptionUpdate(true);
  const err = await errorOf(await voidPOST(signed('POST', VOID, { paymentId: payments[0]!._id, reason: 'Payment bounced' })));
  assert.deepEqual([err.status, err.code], [409, 'SUBSCRIPTION_CHANGED']);
  assert.deepEqual([payments[0]!.status, payments[0]!.reason], ['confirmed', 'Slip checked']);
});

test('the admin list: filtered by status, paged, newest first, with the seller, the plan name and the number waiting', async () => {
  setPayments([claimed(), claimed({ seller: B, isOpen: true, planKey: 'pro', amountRs: 6000 }), payment({ seller: B, status: 'confirmed', isOpen: false }), payment({ seller: A, status: 'rejected', isOpen: false })]);
  const all = await json(await internalListGET(signed('GET', LIST)));
  assert.equal(adminPaymentListSchema.safeParse(all).success, true);
  assert.deepEqual([all.totalDocs, all.pendingCount, all.page, all.limit, all.totalPages], [4, 2, 1, 20, 1]);
  assert.equal(all.docs[0].id, payments[3]!._id, 'newest first');
  const pending = await json(await internalListGET(signed('GET', LIST + '?status=claimed')));
  assert.deepEqual([pending.totalDocs, pending.docs.map((d: Row) => d.seller.name).sort(), pending.docs.map((d: Row) => d.planName).sort()], [2, ['Ayesha Khan', 'Bilal Raza'], ['Growth', 'Pro']]);
  const page = await json(await internalListGET(signed('GET', LIST + '?limit=3&page=2')));
  assert.deepEqual([page.docs.length, page.totalPages, page.pendingCount], [1, 2, 2]);
});

test('the admin list rejects an unknown status or parameter with 422', async () => {
  for (const query of ['?status=paid', '?page=0', '?limit=101', '?sort=amount']) assert.equal((await internalListGET(signed('GET', LIST + query))).status, 422, query);
});

// =====================================================================================================================================
// The libraries directly (fixed dates)

test('requestUpgrade and claimPayment work on the seller id they are given: a payment of another seller is a 404', async () => {
  const { payment: created } = await requestUpgrade(A, 'growth', NOW);
  await assert.rejects(() => claimPayment(B, { paymentId: created.id, method: 'bank', reference: 'R-1' }, NOW), (err: any) => err.status === 404);
  const out = await claimPayment(A, { paymentId: created.id, method: 'bank', reference: 'R-1' }, NOW);
  assert.deepEqual([out.status, out.claimedAt], ['claimed', NOW.toISOString()]);
});

test('rejectPayment on a stale id of a payment that is already confirmed is a 409', async () => {
  setPayments([claimed()]);
  await confirmPayment({ paymentId: payments[0]!._id, amountRs: 2500, reason: 'Slip checked' }, ADMIN, NOW);
  await assert.rejects(() => rejectPayment({ paymentId: payments[0]!._id, reason: 'Changed my mind' }, ADMIN, NOW), (err: any) => err.status === 409 && err.errorCode === 'PAYMENT_NOT_OPEN');
});
