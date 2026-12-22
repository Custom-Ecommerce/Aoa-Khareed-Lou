// Subscription payments: GET /api/subscription and /instructions, and the upgrade request. Split from test/subscription-payments.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/subscription-payments-world.ts.
import { A, B, PaymentModel, payments, setPayments, setSubs, plans, settingsDoc, setSettingsDoc, audits, tokenA, tokenB, tokenAdmin, subscriptionGET, instructionsGET, paymentsPOST, dup, payment, claimed, sub, sellerReq, json, errorOf } from './support/subscription-payments-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownPaymentSchema, ownSubscriptionResponseSchema, paymentInstructionsSchema } from '../../../../packages/contracts/src/subscription-payments';

// =====================================================================================================================================
// GET /api/subscription and /instructions

test('the subscription page: 401 without a session, 403 for an admin session, and the seller reads only their own payments', async () => {
  assert.equal((await subscriptionGET(sellerReq('GET', '/api/subscription', null))).status, 401);
  assert.equal((await subscriptionGET(sellerReq('GET', '/api/subscription', tokenAdmin))).status, 403);
  setSubs([sub()]);
  setPayments([claimed({ seller: A }), claimed({ seller: B, planKey: 'pro', amountRs: 6000, isOpen: false, status: 'confirmed' })]);
  const res = await subscriptionGET(sellerReq('GET', '/api/subscription', tokenA));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await json(res);
  assert.equal(ownSubscriptionResponseSchema.safeParse(body).success, true);
  assert.equal(body.payments.length, 1);
  assert.equal(body.open.status, 'claimed');
  assert.equal(body.subscription.planKey, 'growth');
  assert.equal('seller' in body.payments[0], false, 'no seller id, no admin, no revision on the wire');
  assert.equal('revision' in body.payments[0], false);
  assert.equal('decidedBy' in body.payments[0], false);
  const other = await json(await subscriptionGET(sellerReq('GET', '/api/subscription', tokenB)));
  assert.deepEqual([other.subscription, other.payments.length], [null, 1]);
});

test('a seller with no subscription and no payment reads empty, not an error', async () => {
  const body = await json(await subscriptionGET(sellerReq('GET', '/api/subscription', tokenA)));
  assert.deepEqual(body, { subscription: null, open: null, payments: [] });
});

test('the payment instructions come from the platform settings as plain text; markup in them stays text (the portal escapes it)', async () => {
  setSettingsDoc({ ...settingsDoc, paymentInstructions: 'Send to <b>IBAN</b> PK00 & <script>alert(1)</script>', supportEmail: 'billing@markazify.test' });
  const res = await instructionsGET(sellerReq('GET', '/api/subscription/instructions', tokenA));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type')?.includes('application/json'), true, 'JSON, not an HTML page');
  const body = await json(res);
  assert.equal(paymentInstructionsSchema.safeParse(body).success, true);
  assert.deepEqual(body, { paymentInstructions: 'Send to <b>IBAN</b> PK00 & <script>alert(1)</script>', supportEmail: 'billing@markazify.test', supportPhone: '+92 300 0000000' });
});

test('instructions: null when the admin set none; 401 and 403 as everywhere', async () => {
  setSettingsDoc({});
  assert.deepEqual(await json(await instructionsGET(sellerReq('GET', '/api/subscription/instructions', tokenA))), { paymentInstructions: null, supportEmail: null, supportPhone: null });
  assert.equal((await instructionsGET(sellerReq('GET', '/api/subscription/instructions', null))).status, 401);
  assert.equal((await instructionsGET(sellerReq('GET', '/api/subscription/instructions', tokenAdmin))).status, 403);
});

// =====================================================================================================================================
// POST /api/subscription/payments (the upgrade request)

test('an upgrade request writes a requested payment at the plan\'s price, for the signed-in seller, and audits it', async () => {
  const res = await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }));
  assert.equal(res.status, 201);
  const { payment: created } = await json(res);
  assert.equal(ownPaymentSchema.safeParse(created).success, true);
  assert.deepEqual([created.planKey, created.amountRs, created.status, created.method, created.reference], ['growth', 2500, 'requested', null, null]);
  assert.equal(payments.length, 1);
  assert.deepEqual([payments[0]!.seller, payments[0]!.isOpen], [A, true]);
  assert.deepEqual(audits.map((a) => [a.action, a.entity, a.actorId]), [['subscription_payment.request', 'subscriptionPayment', 'seller:' + A]]);
  assert.deepEqual([audits[0]!.details.planKey, audits[0]!.details.amountRs], ['growth', 2500]);
});

test('amount tampering is refused: a body that carries an amount, a price, a status or a seller is a 400 naming the field, and nothing is written', async () => {
  for (const extra of [{ amountRs: 1 }, { priceRs: 1 }, { status: 'confirmed' }, { seller: B }]) {
    const res = await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth', ...extra }));
    const err = await errorOf(res);
    assert.deepEqual([err.status, err.field], [400, Object.keys(extra)[0]], JSON.stringify(extra));
  }
  assert.equal(payments.length, 0);
});

test('the amount is the plan\'s price when asked, and a later price change does not touch an earlier request', async () => {
  await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'pro' }));
  assert.equal(payments[0]!.amountRs, 6000);
  plans.find((plan) => plan.key === 'pro')!.priceRs = 7000;
  assert.equal(payments[0]!.amountRs, 6000);
});

test('a bad or missing plan key is a 400 with the field; an unknown plan is a 404; an archived one too', async () => {
  assert.deepEqual((await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'Not A Key' })))).field, 'planKey');
  assert.equal((await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, {})))).status, 400);
  assert.equal((await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, 'not json')))).status, 400);
  const unknown = await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'gold' })));
  assert.deepEqual([unknown.status, unknown.code], [404, 'PLAN_NOT_FOUND']);
  plans.find((plan) => plan.key === 'pro')!.isActive = false;
  assert.equal((await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'pro' })))).status, 404);
  assert.equal(payments.length, 0);
});

test('a free plan (price 0) cannot be requested: 422 PLAN_IS_FREE', async () => {
  const err = await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'free' })));
  assert.deepEqual([err.status, err.code, err.field], [422, 'PLAN_IS_FREE', 'planKey']);
  assert.equal(payments.length, 0);
});

test('401 without a session and 403 for an admin session; neither writes', async () => {
  assert.equal((await paymentsPOST(sellerReq('POST', '/api/subscription/payments', null, { planKey: 'growth' }))).status, 401);
  assert.equal((await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenAdmin, { planKey: 'growth' }))).status, 403);
  assert.equal(payments.length, 0);
});

test('only one open payment per seller: the same unclaimed request again is the same payment (a double click), nothing new is written', async () => {
  const first = await json(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' })));
  const again = await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }));
  assert.equal(again.status, 200);
  assert.equal((await json(again)).payment.id, first.payment.id);
  assert.equal(payments.length, 1);
});

test('an unclaimed request for another plan replaces the old one (it becomes void); a claimed one blocks with 409 PAYMENT_OPEN', async () => {
  await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'starter' }));
  const second = await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }));
  assert.equal(second.status, 201);
  assert.deepEqual(payments.map((row) => [row.planKey, row.status, row.isOpen]), [['starter', 'void', false], ['growth', 'requested', true]]);
  assert.equal(payments[0]!.reason, 'Replaced by a new request');

  payments[1]!.status = 'claimed';
  const blocked = await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'pro' })));
  assert.deepEqual([blocked.status, blocked.code], [409, 'PAYMENT_OPEN']);
  assert.equal(payments.length, 2);
});

test('another seller\'s open payment does not block this one', async () => {
  setPayments([claimed({ seller: B })]);
  const res = await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }));
  assert.equal(res.status, 201);
  assert.equal(payments.length, 2);
});

test('a lost race on the unique open-payment index is the same 409, not a 500', async () => {
  const original = PaymentModel.create;
  PaymentModel.create = async () => {
    throw dup();
  };
  try {
    const err = await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' })));
    assert.deepEqual([err.status, err.code], [409, 'PAYMENT_OPEN']);
  } finally {
    PaymentModel.create = original;
  }
});

test('a cheaper plan than the one in force goes through Downgrade (422 USE_DOWNGRADE); a dearer one and the same plan are fine', async () => {
  setSubs([sub()]);
  const err = await errorOf(await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'starter' })));
  assert.deepEqual([err.status, err.code], [422, 'USE_DOWNGRADE']);
  assert.equal((await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'pro' }))).status, 201);
  setPayments([]);
  assert.equal((await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }))).status, 201, 'a renewal');
});

test('the limiter allows 10 requests an hour per seller and then answers 429 with Retry-After; another seller is not affected', async () => {
  for (let i = 0; i < 10; i += 1) {
    const res = await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }));
    assert.equal(res.status === 200 || res.status === 201, true, 'request ' + (i + 1));
  }
  const limited = await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenA, { planKey: 'growth' }));
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) >= 1);
  assert.equal((await paymentsPOST(sellerReq('POST', '/api/subscription/payments', tokenB, { planKey: 'growth' }))).status, 201);
});
