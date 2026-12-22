// Team: the settings by role (S8-B3) and the cashier (Sprint 10). Split from test/team.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/team-world.ts.
import { OWNER, MANAGER, STAFF, SUPPORT, STORE_A, StoreModel, stores, members, outbox, setSeatLimit, tokens, type Handler, settingsGET, clone, call, json, team, invite, member, accept, patch, seedMember, inviteAndToken } from './support/team-world';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';

// ============================================================================================================ S8-B3: the settings by role

const readSettings = async (who: string, store = STORE_A) => call(settingsGET, 'GET', '/api/stores/' + store + '/settings', { token: tokens[who], store });

test('S8-B3 GET settings: every role that works in the store reads it (capability store.view), each its own view; the Tax tab data reaches a manager', async () => {
  seedMember(MANAGER, 'manager');
  seedMember(STAFF, 'staff');
  seedMember(SUPPORT, 'support');
  stores[STORE_A]!.payoutDetails = { method: 'bank', accountTitle: 'Zara Lawn', accountNumber: '12345678901234', bankName: 'HBL' };
  stores[STORE_A]!.paymentSettings = { codEnabled: false, cardEnabled: true, fraud: { codConfirmation: 'all', riskRules: { flaggedCities: ['Karachi'] } } };
  stores[STORE_A]!.storefront = { deliveryRate: 250, tax: { enabled: true, ratePercent: 17, mode: 'inclusive', label: 'GST' } };

  const owner = await json(await readSettings('owner'));
  assert.equal(owner.settings.payout.accountNumberMasked, '••••1234');
  assert.equal(owner.settings.payments.codEnabled, false);

  const manager = await json(await readSettings('manager'));
  assert.equal(manager.settings.payout, null, 'payouts are owner-only: not even masked');
  assert.equal(manager.settings.payments.codEnabled, false, 'a manager sees the payment switches (read only)');
  assert.deepEqual(manager.settings.tax, { enabled: true, ratePercent: 17, mode: 'inclusive', label: 'GST' });

  for (const who of ['staff', 'support']) {
    const res = await readSettings(who);
    assert.equal(res.status, 200, who);
    const body = await json(res);
    const text = JSON.stringify(body);
    assert.equal(body.settings.payout, null, who);
    assert.deepEqual(body.settings.payments, { codEnabled: true, cardEnabled: false, cardAvailable: false }, who + ': neutral defaults, not the stored switches');
    assert.equal(text.includes('Karachi'), false, who + ': no fraud details');
    assert.equal(text.includes('HBL') || text.includes('1234'), false, who + ': no bank data');
    assert.equal(body.settings.delivery.defaultRate, 250, who + ': the store basics stay');
  }
});

test('S8-B3 GET settings: an invited or disabled member and a stranger are refused, and the stored data is not changed by reading', async () => {
  seedMember(MANAGER, 'manager', 'disabled');
  seedMember(SUPPORT, 'support', 'invited', { user: undefined });
  const before = JSON.stringify(stores);
  for (const who of ['manager', 'support', 'stranger', 'ownerB']) assert.equal((await readSettings(who)).status, 403, who);
  assert.equal(JSON.stringify(stores), before);
});

test('S8-B3 GET /api/stores/:id: a member reads the store WITHOUT the payment and courier settings; the owner reads them as always', async () => {
  seedMember(STAFF, 'staff');
  const selects: Array<{ filter: any; select: string }> = [];
  const original = StoreModel.findOne;
  StoreModel.findOne = (filter: any) => {
    const q: any = { select: (fields: string) => (selects.push({ filter, select: fields }), q), sort: () => q, lean: async () => clone(stores[STORE_A]!) };
    return q;
  };
  const storeGET = (await import('../src/app/api/stores/[id]/route')).GET as Handler;
  const asOwner = await call(storeGET, 'GET', '/api/stores/' + STORE_A, { token: tokens.owner });
  const asStaff = await call(storeGET, 'GET', '/api/stores/' + STORE_A, { token: tokens.staff });
  StoreModel.findOne = original;
  assert.equal(asOwner.status, 200);
  assert.equal(asStaff.status, 200);
  assert.match(selects[0]!.select, /paymentSettings/);
  assert.equal(String(selects[0]!.filter.owner), OWNER, 'the owner is read through the owner filter');
  assert.doesNotMatch(selects[1]!.select, /paymentSettings|courierSettings/);
  assert.match(selects[1]!.select, /name/);
  assert.equal(selects[1]!.filter.owner, undefined);
  const stranger = await call(storeGET, 'GET', '/api/stores/' + STORE_A, { token: tokens.stranger });
  assert.equal(stranger.status, 403);
});

test('S8-B3 a branding upload needs settings.write: staff and a stranger are refused before anything is uploaded or written', async () => {
  seedMember(STAFF, 'staff');
  const brandingPOST = (await import('../src/app/api/stores/[id]/branding/[kind]/route')).POST as Handler;
  const send = (who: string) => {
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(8)], { type: 'image/png' }), 'logo.png');
    return brandingPOST(new NextRequest('http://seller.test/api/stores/' + STORE_A + '/branding/logo', { method: 'POST', headers: { authorization: 'Bearer ' + tokens[who] }, body: form }), { params: Promise.resolve({ id: STORE_A, kind: 'logo' }) });
  };
  const staff = await send('staff');
  assert.equal(staff.status, 403);
  assert.equal((await json(staff)).code, 'CAPABILITY_DENIED');
  const stranger = await send('stranger');
  assert.equal(stranger.status, 403);
  assert.equal(stores[STORE_A]!.storefront.logo, undefined);
});

// ============================================================================================================ Sprint 10: the cashier (D-124)

test('Sprint 10: a cashier is invited and accepted like any staff role, and the invite email names the role Cashier', async () => {
  const { raw } = await inviteAndToken('new@zara.pk', 'cashier');
  const mail = outbox.filter((r) => r.template === 'staff_invite').at(-1)!;
  assert.match(JSON.stringify(mail), /Cashier/);
  const res = await accept(raw);
  assert.equal(res.status, 200);
  const row = members.find((m) => m.email === 'new@zara.pk')!;
  assert.equal(row.role, 'cashier');
  assert.equal(row.status, 'active');
});

test('Sprint 10: cashiers hold their own seats: a full staff team still takes a cashier, and cashiers do not fill the staff seats', async () => {
  setSeatLimit(1);
  seedMember(MANAGER, 'manager');
  const staffFull = await invite({ email: 'three@example.pk', role: 'staff' });
  assert.equal((await json(staffFull)).limitKind, 'staffSeats');
  assert.equal((await invite({ email: 'till@example.pk', role: 'cashier' })).status, 201, 'the cashier seat is free');
  const cashierFull = await invite({ email: 'till2@example.pk', role: 'cashier' });
  assert.equal(cashierFull.status, 403);
  const body = await json(cashierFull);
  assert.equal(body.code, 'PLAN_LIMIT_REACHED');
  assert.equal(body.limitKind, 'cashierSeats');
  assert.equal(body.limit, 1);
  const list = await json(await team());
  assert.deepEqual(list.seats, { used: 1, limit: 1 });
  assert.deepEqual(list.cashierSeats, { used: 1, limit: 1 });
});

test('Sprint 10: a role change into or out of the cashier seats needs a free seat in the new pool; a disabled member moves freely', async () => {
  setSeatLimit(1);
  seedMember(MANAGER, 'manager');
  const cashier = seedMember(STAFF, 'cashier');
  const refused = await member('role', String(cashier._id), { role: 'staff', revision: 0 });
  assert.equal(refused.status, 403);
  assert.equal((await json(refused)).limitKind, 'staffSeats');
  assert.equal(cashier.role, 'cashier', 'nothing was written');
  const support = seedMember(SUPPORT, 'support', 'disabled');
  assert.equal((await member('role', String(support._id), { role: 'cashier', revision: 0 })).status, 200, 'a disabled member holds no seat');
  setSeatLimit(3);
  assert.equal((await member('role', String(cashier._id), { role: 'staff', revision: 0 })).status, 200);
});

test('Sprint 10: the pos settings group: the owner and a manager set the cashier discount limit and receipt texts; staff cannot; it is stored outside the storefront', async () => {
  seedMember(MANAGER, 'manager');
  seedMember(STAFF, 'staff');
  const owner = await patch({ pos: { cashierDiscountLimitPercent: 10, receiptHeader: 'Shukriya!', receiptStoreName: 'Zara Lawn Counter' } }, 'owner');
  assert.equal(owner.status, 200);
  assert.deepEqual(stores[STORE_A]!.paymentSettings.pos, { cashierDiscountLimitPercent: 10, receiptHeader: 'Shukriya!', receiptStoreName: 'Zara Lawn Counter' });
  assert.equal(stores[STORE_A]!.storefront.pos, undefined, 'never in storefront, which the public store reads');
  const read = await json(owner);
  assert.deepEqual(read.pos ?? read.settings?.pos, { cashierDiscountLimitPercent: 10, receiptHeader: 'Shukriya!', receiptFooter: null, receiptStoreName: 'Zara Lawn Counter' });
  assert.equal((await patch({ pos: { receiptFooter: 'Phir aayen' } }, 'manager')).status, 200);
  assert.equal(stores[STORE_A]!.paymentSettings.pos.receiptFooter, 'Phir aayen');
  assert.equal(stores[STORE_A]!.paymentSettings.pos.cashierDiscountLimitPercent, 10, 'only the fields sent change');
  const staff = await patch({ pos: { cashierDiscountLimitPercent: 100 } }, 'staff');
  assert.equal(staff.status, 403);
  assert.equal(stores[STORE_A]!.paymentSettings.pos.cashierDiscountLimitPercent, 10);
  assert.equal((await patch({ pos: { cashierDiscountLimitPercent: 101 } }, 'owner')).status, 400);
  assert.equal((await patch({ pos: { receiptHeader: '<b>x</b>' } }, 'owner')).status, 400);
});
