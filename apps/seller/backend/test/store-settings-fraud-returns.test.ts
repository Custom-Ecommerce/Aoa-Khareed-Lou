// Store settings: the fraud and returns groups. Split from test/store-settings.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/store-settings-world.ts.
import { STORE_A, stores, audits, tokenA, tokenB, tokenAdmin, settingsGET, params, req, save, fieldOf } from './support/store-settings-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// ---------------------------------------------------------------------------------------------------------------------
// Sprint 5 EP-11.US01.T01 and US03.T01 (D-107): the 'fraud' group

const readFraudSettings = async () => ((await (await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { settings: any }).settings.fraud;

const THIRTY_CITIES = [
  'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Hyderabad', 'Gujranwala',
  'Sialkot', 'Sargodha', 'Bahawalpur', 'Sukkur', 'Larkana', 'Sheikhupura', 'Rahim Yar Khan', 'Jhang', 'Dera Ghazi Khan', 'Gujrat',
  'Sahiwal', 'Wah Cantt', 'Mardan', 'Kasur', 'Okara', 'Mingora', 'Nawabshah', 'Chiniot', 'Kotri', 'Kamoke',
];

test('fraud: a store that never saved the group reads mode off and no rules', async () => {
  assert.deepEqual(await readFraudSettings(), { codConfirmation: 'off', riskRules: { flagOrderValueAbove: null, flaggedCities: [], flagReturnsAtLeast: null } });
});

test('fraud: the mode and the rules are saved in paymentSettings (never in storefront), audited by group and field, and read back', async () => {
  const res = await save({
    fraud: { codConfirmation: 'flagged', riskRules: { flagOrderValueAbove: 15000, flaggedCities: ['karachi', 'Quetta'], flagReturnsAtLeast: 2 } },
  });
  assert.equal(res.status, 200);
  const settings = ((await res.json()) as { settings: any }).settings;
  assert.deepEqual(settings.fraud, {
    codConfirmation: 'flagged',
    riskRules: { flagOrderValueAbove: 15000, flaggedCities: ['Karachi', 'Quetta'], flagReturnsAtLeast: 2 },
  });
  assert.equal(stores[STORE_A]!.paymentSettings.fraud.codConfirmation, 'flagged');
  assert.equal('fraud' in stores[STORE_A]!.storefront, false, 'the public storefront reads storefront, so the rules are not kept there');
  assert.equal(JSON.stringify(stores[STORE_A]!.storefront).includes('Quetta'), false);
  assert.deepEqual(await readFraudSettings(), settings.fraud);
  assert.equal(audits.length, 1);
  assert.deepEqual(audits[0]!.details.groups, ['fraud']);
  assert.deepEqual(audits[0]!.details.fields, ['paymentSettings']);
});

test('fraud: only the fields sent change; null clears a rule; the payment switches saved before are kept', async () => {
  stores[STORE_A]!.paymentSettings = { codEnabled: true, cardEnabled: false };
  await save({ fraud: { codConfirmation: 'all', riskRules: { flagOrderValueAbove: 9000, flaggedCities: ['Lahore'], flagReturnsAtLeast: 3 } } });
  await save({ fraud: { riskRules: { flagOrderValueAbove: null } } });
  assert.deepEqual(await readFraudSettings(), {
    codConfirmation: 'all',
    riskRules: { flagOrderValueAbove: null, flaggedCities: ['Lahore'], flagReturnsAtLeast: 3 },
  });
  await save({ fraud: { codConfirmation: 'off' } });
  assert.equal((await readFraudSettings()).codConfirmation, 'off');
  assert.equal((await readFraudSettings()).riskRules.flaggedCities.length, 1, 'the rules stay while the mode is off');
  assert.equal(stores[STORE_A]!.paymentSettings.codEnabled, true);
  assert.equal(stores[STORE_A]!.paymentSettings.cardEnabled, false);
});

test('fraud: a payments save keeps the saved fraud group', async () => {
  await save({ fraud: { codConfirmation: 'flagged' } });
  await save({ payments: { codEnabled: true, cardEnabled: false } });
  assert.equal((await readFraudSettings()).codConfirmation, 'flagged');
});

test('fraud: bad values are 400 and name the field; nothing is written', async () => {
  const cases: Array<[unknown, string]> = [
    [{ codConfirmation: 'sometimes' }, 'fraud.codConfirmation'],
    [{ riskRules: { flagOrderValueAbove: 0 } }, 'fraud.riskRules.flagOrderValueAbove'],
    [{ riskRules: { flagOrderValueAbove: -5 } }, 'fraud.riskRules.flagOrderValueAbove'],
    [{ riskRules: { flagOrderValueAbove: 1500.5 } }, 'fraud.riskRules.flagOrderValueAbove'],
    [{ riskRules: { flagOrderValueAbove: '15000' } }, 'fraud.riskRules.flagOrderValueAbove'],
    [{ riskRules: { flagReturnsAtLeast: 0 } }, 'fraud.riskRules.flagReturnsAtLeast'],
    [{ riskRules: { flagReturnsAtLeast: 11 } }, 'fraud.riskRules.flagReturnsAtLeast'],
    [{ riskRules: { flagReturnsAtLeast: 2.5 } }, 'fraud.riskRules.flagReturnsAtLeast'],
    [{ riskRules: { flaggedCities: ['Atlantis'] } }, 'fraud.riskRules.flaggedCities.0'],
    [{ riskRules: { flaggedCities: ['Karachi', 'karachi'] } }, 'fraud.riskRules.flaggedCities'],
    [{ riskRules: { flaggedCities: [...THIRTY_CITIES, 'Hafizabad'] } }, 'fraud.riskRules.flaggedCities'],
    [{ banana: true }, 'banana'],
    [{ riskRules: { banana: 1 } }, 'banana'],
  ];
  for (const [fraud, field] of cases) {
    const res = await save({ fraud });
    assert.equal(res.status, 400, JSON.stringify(fraud).slice(0, 80));
    assert.equal(await fieldOf(res), field, JSON.stringify(fraud).slice(0, 80));
  }
  assert.deepEqual(stores[STORE_A]!.paymentSettings, {});
  assert.equal(audits.length, 0);
});

test('fraud: 30 cities are accepted, and so are the edges of the order value and the returns count', async () => {
  const res = await save({ fraud: { riskRules: { flaggedCities: THIRTY_CITIES, flagOrderValueAbove: 1, flagReturnsAtLeast: 10 } } });
  assert.equal(res.status, 200);
  assert.equal((await readFraudSettings()).riskRules.flaggedCities.length, 30);
});

test("fraud: Seller B cannot change Seller A's fraud settings and an admin session is refused", async () => {
  assert.equal((await save({ fraud: { codConfirmation: 'all' } }, tokenB)).status, 403);
  assert.equal((await save({ fraud: { codConfirmation: 'all' } }, tokenAdmin)).status, 403);
  assert.equal((await readFraudSettings()).codConfirmation, 'off');
});

// ---------------------------------------------------------------------------------------------------------------------
// Sprint 5 EP-13.US01.T02 (D-107): the 'returns' group (the return window)

const readReturnsSettings = async () => ((await (await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { settings: any }).settings.returns;

test('returns: a store that never saved the window reads 7 days', async () => {
  assert.deepEqual(await readReturnsSettings(), { returnWindowDays: 7 });
});

test('returns: the window is saved in storefront, audited by group and field, and read back; 0 means no returns, 30 is the most', async () => {
  for (const days of [14, 0, 30]) {
    const res = await save({ returns: { returnWindowDays: days } });
    assert.equal(res.status, 200, String(days));
    assert.deepEqual(((await res.json()) as { settings: any }).settings.returns, { returnWindowDays: days });
    assert.equal(stores[STORE_A]!.storefront.returnWindowDays, days);
  }
  assert.equal(audits.length, 3);
  assert.deepEqual(audits[0]!.details.groups, ['returns']);
  assert.deepEqual(audits[0]!.details.fields, ['storefront']);
  assert.equal(stores[STORE_A]!.storefront.deliveryRate, 250, 'the other storefront settings are kept');
});

test('returns: a window outside 0 to 30, a decimal or a text is 400 naming the field, and nothing is written', async () => {
  for (const returnWindowDays of [-1, 31, 7.5, '7', null]) {
    const res = await save({ returns: { returnWindowDays } });
    assert.equal(res.status, 400, String(returnWindowDays));
    assert.equal(await fieldOf(res), 'returns.returnWindowDays');
  }
  assert.equal('returnWindowDays' in stores[STORE_A]!.storefront, false);
  assert.equal((await save({ returns: { banana: 1 } })).status, 400);
  assert.equal(audits.length, 0);
});

test("returns: a stored value that is not a whole number from 0 to 30 reads as the default, and Seller B cannot change Seller A's window", async () => {
  stores[STORE_A]!.storefront.returnWindowDays = 99;
  assert.deepEqual(await readReturnsSettings(), { returnWindowDays: 7 });
  stores[STORE_A]!.storefront.returnWindowDays = 'soon';
  assert.deepEqual(await readReturnsSettings(), { returnWindowDays: 7 });
  delete stores[STORE_A]!.storefront.returnWindowDays;
  assert.equal((await save({ returns: { returnWindowDays: 3 } }, tokenB)).status, 403);
  assert.equal((await save({ returns: { returnWindowDays: 3 } }, tokenAdmin)).status, 403);
  assert.deepEqual(await readReturnsSettings(), { returnWindowDays: 7 });
});
