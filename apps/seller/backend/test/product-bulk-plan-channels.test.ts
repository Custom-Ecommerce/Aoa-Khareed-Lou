// Product bulk: the plan product limit (EP-14.US02) and sales channels (Sprint 10). Split from test/product-bulk.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/product-bulk-world.ts.
import { SELLER, STORE, SOURCE, TRASHED, DEMO, TAKEN, FOREIGN, stubs, products, writes, chain, importPOST, exportGET, duplicatePOST, token, csv, newRow, run, row, errorOf, authed, ctx, patch, duplicate } from './support/product-bulk-world';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { NextRequest } from 'next/server';
import { PRODUCT_CSV_COLUMNS } from '@/lib/contracts';
import { parseCsv } from '@/lib/product-csv';
import { setPlanLoader, type EffectivePlan } from '@/lib/plan';

// ---------------------------------------------------------------------------------------------------------------------
// Sprint 6 EP-14.US02 (D-118): the plan's product limit on duplicate and import. The plan is installed through setPlanLoader.

const planWith = (productLimit: number | null): EffectivePlan => ({
  key: 'free',
  name: 'Free',
  status: 'none',
  subscribedPlanKey: null,
  limits: { stores: 1, products: productLimit, staffSeats: 0, apiKeys: 0, customDomain: false },
  periodEnd: null,
  graceUntil: null,
  daysLeft: null,
  fallbackLimits: false,
});

function withProductLimit(limit: number | null): void {
  setPlanLoader(async () => planWith(limit));
  stubs.store.findById = () => chain(() => ({ owner: SELLER }));
}

const countedIn = (store: string): number => products.filter((p) => p.store === store && !p.deletedAt && !p.isDemo).length;

test('plan: duplicate at the limit is 403 PLAN_LIMIT_REACHED and writes nothing; under the limit it makes the copy', async () => {
  const used = countedIn(STORE);
  withProductLimit(used);
  try {
    const before = products.length;
    const res = await duplicate(SOURCE);
    assert.equal(res.status, 403);
    const body = (await res.json()) as { code: string; limit: number; used: number; plan: string; upgradeHint: string };
    assert.deepEqual([body.code, body.limit, body.used, body.plan], ['PLAN_LIMIT_REACHED', used, used, 'free']);
    assert.ok(body.upgradeHint.length > 0);
    assert.equal(products.length, before);
    assert.equal(writes, 0);
  } finally {
    setPlanLoader(null);
  }
  withProductLimit(used + 1);
  try {
    assert.equal((await duplicate(SOURCE)).status, 201);
  } finally {
    setPlanLoader(null);
  }
});

test('plan: duplicate checks the record first: a foreign product is 404, a trashed one 404, the sample 422, a taken-down one 403 PRODUCT_TAKEN_DOWN, never a plan message', async () => {
  withProductLimit(0);
  try {
    for (const [id, status] of [[FOREIGN, 404], [TRASHED, 404], [DEMO, 422], [TAKEN, 403]] as const) {
      const res = await duplicate(id);
      assert.equal(res.status, status, id);
      const refusal = await errorOf(res.clone());
      assert.notEqual(refusal.code, 'PLAN_LIMIT_REACHED', id);
    }
    assert.equal(writes, 0);
  } finally {
    setPlanLoader(null);
  }
});

test('plan: duplicate that names no store is 400 STORE_ID_REQUIRED (CO-72)', async () => {
  const res = await duplicatePOST(
    new NextRequest('http://seller.test/api/products/' + SOURCE + '/duplicate', { method: 'POST', headers: { authorization: 'Bearer ' + token } }),
    ctx(SOURCE),
  );
  assert.equal(res.status, 400);
  assert.equal(((await res.json()) as { code: string }).code, 'STORE_ID_REQUIRED');
  assert.equal(writes, 0);
});

test('plan: an import creates new products only up to the limit; the rest fail with PLAN_LIMIT_REACHED in their message, and nothing past the limit is written', async () => {
  const used = countedIn(STORE);
  withProductLimit(used + 2);
  try {
    const report = await run(csv(newRow({ Handle: 'one' }), newRow({ Handle: 'two' }), newRow({ Handle: 'three' }), newRow({ Handle: 'four' })));
    assert.equal(report.created, 2);
    assert.equal(report.failed, 2);
    const failed = report.rows.filter((entry) => entry.status === 'error');
    assert.deepEqual(failed.map((entry) => entry.handle), ['three', 'four']);
    for (const entry of failed) assert.match(entry.message ?? '', /PLAN_LIMIT_REACHED: your Free plan allows \d+ products and you have \d+\./);
    assert.equal(countedIn(STORE), used + 2);
  } finally {
    setPlanLoader(null);
  }
});

test('plan: an import that UPDATES a product is never refused for a plan, even when the seller is over the limit; only new ones fail', async () => {
  withProductLimit(0);
  try {
    const report = await run(csv({ Handle: 'blue-suit', Title: 'Blue suit (renamed)' }, newRow({ Handle: 'brand-new' })));
    assert.equal(report.updated, 1);
    assert.equal(report.created, 0);
    assert.equal(report.failed, 1);
    assert.equal(report.rows.find((entry) => entry.handle === 'brand-new')?.status, 'error');
    assert.equal(row('blue-suit').title, 'Blue suit (renamed)');
  } finally {
    setPlanLoader(null);
  }
});

test('plan: a dry run counts the same slots as a real run and writes nothing; an unlimited plan takes every row', async () => {
  const used = countedIn(STORE);
  withProductLimit(used + 1);
  try {
    const before = products.length;
    const dry = await run(csv(newRow({ Handle: 'one' }), newRow({ Handle: 'two' })), true);
    assert.deepEqual([dry.created, dry.failed], [1, 1]);
    assert.equal(products.length, before);
  } finally {
    setPlanLoader(null);
  }
  withProductLimit(null);
  try {
    const report = await run(csv(newRow({ Handle: 'one' }), newRow({ Handle: 'two' }), newRow({ Handle: 'three' })));
    assert.deepEqual([report.created, report.failed], [3, 0]);
  } finally {
    setPlanLoader(null);
  }
});

test('plan: an import that names no store is 400 STORE_ID_REQUIRED (CO-72) and reads nothing', async () => {
  const form = new FormData();
  form.append('file', new Blob([csv(newRow())], { type: 'text/csv' }), 'products.csv');
  const res = await importPOST(new NextRequest('http://seller.test/api/products/import', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: form }));
  assert.equal(res.status, 400);
  assert.equal(((await res.json()) as { code: string }).code, 'STORE_ID_REQUIRED');
  assert.equal(writes, 0);
});

/* ------------------------------------------- Sprint 10: sales channels ------------------------------------------- */
// EP-34.US01.T01 (D-121): where a product is live goes through the API, the CSV and duplicate. Not sent means online; an update without it keeps it.

test('channels: a new product without Live On is online; pos and both are kept; a wrong value fails the row', async () => {
  const report = await run(
    csv(
      newRow(),
      newRow({ Handle: 'counter-suit', Title: 'Counter suit', 'Live On': 'POS' }),
      newRow({ Handle: 'all-suit', Title: 'All suit', 'Live On': 'both' }),
      newRow({ Handle: 'odd-suit', Title: 'Odd suit', 'Live On': 'shop' }),
    ),
  );
  assert.equal(report.created, 3);
  assert.equal(report.failed, 1);
  assert.match(report.rows.find((entry) => entry.handle === 'odd-suit')?.message ?? '', /Live On must be online, pos or both/);
  assert.equal(row('new-suit').channels, 'online');
  assert.equal(row('counter-suit').channels, 'pos');
  assert.equal(row('all-suit').channels, 'both');
});

test('channels: an import update with an empty Live On keeps the channel; a filled one changes it', async () => {
  row('blue-suit').channels = 'both';
  await run(csv({ Handle: 'blue-suit', Title: 'Renamed' }));
  assert.equal(row('blue-suit').channels, 'both');
  await run(csv({ Handle: 'blue-suit', 'Live On': 'pos' }));
  assert.equal(row('blue-suit').channels, 'pos');
});

test('channels: export writes Live On on the first row of a product (a product before Sprint 10 as online), and the template shows it', async () => {
  const at = PRODUCT_CSV_COLUMNS.indexOf('Live On');
  assert.equal(at, PRODUCT_CSV_COLUMNS.length - 1, 'the new column is last, so an older file still lines up');
  let records = parseCsv(await (await exportGET(authed('GET', '/api/products/export'))).text());
  assert.equal(records[1]?.[at], 'online');
  assert.equal(records[2]?.[at], '', 'the second variant row leaves product fields empty');
  row('blue-suit').channels = 'pos';
  records = parseCsv(await (await exportGET(authed('GET', '/api/products/export'))).text());
  assert.equal(records[1]?.[at], 'pos');
  const template = parseCsv(await (await exportGET(authed('GET', '/api/products/export?template=1'))).text());
  assert.equal(template[1]?.[at], 'online');
});

test('channels: PATCH sets the channel, a PATCH without it keeps it, a wrong value is refused (422), and the copy keeps the channel', async () => {
  assert.equal((await patch(SOURCE, { channels: 'pos' })).status, 200);
  assert.equal(row('blue-suit').channels, 'pos');
  assert.equal((await patch(SOURCE, { title: 'Still counter' })).status, 200);
  assert.equal(row('blue-suit').channels, 'pos');
  assert.equal((await patch(SOURCE, { channels: 'shop' })).status, 422);
  assert.equal(row('blue-suit').channels, 'pos');
  assert.equal((await duplicate(SOURCE)).status, 201);
  assert.equal(products.find((candidate) => String(candidate.slug).endsWith('-copy'))?.channels, 'pos');
});
