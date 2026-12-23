// Product bulk: export, encoding and apostrophes, duplicate, media safety. Split from test/product-bulk.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/product-bulk-world.ts.
import { STORE, IMAGE, VIDEO, SOURCE, TRASHED, DEMO, TAKEN, FOREIGN, V1, V2, media, products, writes, mediaCreated, view, product, exportGET, itemDELETE, mediaRoute, token, adminToken, type Cells, csv, newRow, run, row, errorOf, authed, ctx, duplicate } from './support/product-bulk-world';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { PRODUCT_CSV_COLUMNS } from '@/lib/contracts';
import { neutraliseCell, parseCsv, restoreCell, serializeCsv } from '@/lib/product-csv';
import { copyTitle } from '@/lib/product-duplicate';
import { Category } from '@/lib/services';

/* --------------------------------------------------- export --------------------------------------------------- */

test('export: this store only, not trash, one row per variant, and nothing about moderation', async () => {
  const res = await exportGET(authed('GET', '/api/products/export'));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /text\/csv/);
  assert.match(res.headers.get('content-disposition') ?? '', /attachment/);
  const text = await res.text();
  const records = parseCsv(text);
  assert.deepEqual(records[0], [...PRODUCT_CSV_COLUMNS]);
  const handles = records.slice(1).map((record) => record[0]);
  assert.deepEqual(handles, ['blue-suit', 'blue-suit', 'sample', 'removed']);
  assert.doesNotMatch(text, /foreign|old-suit|Counterfeit/);
  assert.equal(records[1]?.[PRODUCT_CSV_COLUMNS.indexOf('Image URLs')], 'https://cdn.test/a.jpg');
  assert.equal(records[1]?.[PRODUCT_CSV_COLUMNS.indexOf('Video URLs')], 'https://cdn.test/v.mp4');
  assert.equal(records[2]?.[PRODUCT_CSV_COLUMNS.indexOf('Title')], '');
});

test('export: a cell starting = + - @ is neutralised', async () => {
  for (const title of ['=HYPERLINK("http://evil.test")', '+1', '-1', '@cmd']) {
    row('blue-suit').title = title;
    const records = parseCsv(await (await exportGET(authed('GET', '/api/products/export'))).text());
    assert.equal(records[1]?.[PRODUCT_CSV_COLUMNS.indexOf('Title')], "'" + title);
  }
});

test('export: an admin may not export, and the template is the columns with an example', async () => {
  assert.equal((await exportGET(authed('GET', '/api/products/export', undefined, adminToken))).status, 403);
  const records = parseCsv(await (await exportGET(authed('GET', '/api/products/export?template=1'))).text());
  assert.deepEqual(records[0], [...PRODUCT_CSV_COLUMNS]);
  assert.equal(records.length, 3);
});

/* ------------------------------------------- encoding and apostrophes ------------------------------------------- */

const URDU_TITLE = 'اردو عنوان';
const URDU_TEXT = 'یہ ایک خوبصورت سوٹ ہے۔ کیا آپ کو پسند آیا؟';
const startsWithBom = (bytes: ArrayBuffer): boolean => {
  const view = new Uint8Array(bytes);
  return view[0] === 0xef && view[1] === 0xbb && view[2] === 0xbf;
};

test('csv: a seller\'s own leading apostrophe survives the round trip exactly (GAP 9)', () => {
  const cases: Array<[string, string]> = [
    ["'=x", "''=x"],
    ['=x', "'=x"],
    ["'x", "'x"],
    ["''=x", "'''=x"],
    ['x', 'x'],
  ];
  for (const [value, written] of cases) {
    assert.equal(neutraliseCell(value), written, value);
    assert.equal(restoreCell(neutraliseCell(value)), value, value);
    assert.deepEqual(parseCsv(serializeCsv([[value]])).map((record) => record.map(restoreCell)), [[value]], value);
  }
});

test('export: the file, the template and the failed rows start with a UTF-8 byte order mark, EF BB BF (GAP 4)', async () => {
  // Response.text() would drop the mark, so the bytes are read.
  assert.ok(startsWithBom(await (await exportGET(authed('GET', '/api/products/export'))).arrayBuffer()), 'export');
  assert.ok(startsWithBom(await (await exportGET(authed('GET', '/api/products/export?template=1'))).arrayBuffer()), 'template');
  const report = await run(csv(newRow({ Category: 'Nothing' })));
  assert.ok(report.failedCsv?.startsWith('﻿'), 'failed rows');
  assert.ok(startsWithBom(await new Blob([report.failedCsv ?? '']).arrayBuffer()), 'failed rows, as the browser saves them');
});

test('import: Urdu survives export and re-import unchanged, byte order mark and all (GAP 4)', async () => {
  row('blue-suit').title = URDU_TITLE;
  row('blue-suit').description = URDU_TEXT;
  const bytes = await (await exportGET(authed('GET', '/api/products/export'))).arrayBuffer();
  assert.ok(startsWithBom(bytes));
  const records = parseCsv(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes));
  assert.equal(records[0]?.[0], 'Handle', 'the mark never leaks into the first column name');
  assert.equal(records[1]?.[PRODUCT_CSV_COLUMNS.indexOf('Title')], URDU_TITLE);

  const report = await run(new Blob([bytes], { type: 'text/csv' }));
  const blue = report.rows.filter((entry) => entry.handle === 'blue-suit');
  assert.ok(blue.length > 0 && blue.every((entry) => entry.status === 'ok' && entry.warnings.length === 0), JSON.stringify(blue));
  assert.equal(row('blue-suit').title, URDU_TITLE);
  assert.equal(row('blue-suit').description, URDU_TEXT);
});

test('import: text a wrong encoding already damaged is refused, never stored (GAP 4)', async () => {
  const damaged: Cells[] = [
    { Title: 'Ø§Ø±Ø¯Ùˆ Ø¹Ù†ÙˆØ§Ù†' },
    { Title: 'Lawn suit', Description: 'ÛŒÛ Ø§ÛŒÚ© Ø³ÙˆÙ¹ ÛÛ’' },
    { Title: '???? ?????' },
    { Title: 'Lawn suit', Description: '?? ??? ???? ?? ????' },
    { Title: 'Lawn suit', 'Option1 Name': 'Size', 'Option1 Value': 'S�' },
    { Title: 'Suit ��' },
  ];
  for (const cells of damaged) {
    const report = await run(csv(newRow(cells)));
    assert.equal(report.failed, 1, JSON.stringify(cells));
    assert.equal(report.rows[0]?.message, 'This text looks damaged by the wrong file encoding. Save the file as CSV UTF-8 and import again.');
  }
  assert.equal(writes, 0);
  assert.equal(products.some((candidate) => candidate.slug === 'new-suit'), false);
});

test('import: real Urdu, accented Latin and an honest question mark are not mistaken for damage', async () => {
  const fine: Cells[] = [
    { Handle: 'cafe', Title: 'Café', Description: 'Crème brûlée, Größe M, São Paulo, Øl' },
    { Handle: 'what', Title: 'What?', Description: 'Really??? Yes.' },
    { Handle: 'urdu', Title: URDU_TITLE, Description: URDU_TEXT },
  ];
  const report = await run(csv(...fine.map((cells) => newRow(cells))));
  assert.equal(report.failed, 0, JSON.stringify(report.rows));
  assert.equal(report.created, 3);
  assert.equal(row('urdu').title, URDU_TITLE);
  assert.equal(row('cafe').title, 'Café');
  assert.equal(row('what').title, 'What?');
});

/* -------------------------------------------------- duplicate -------------------------------------------------- */

test('duplicate: a draft with new variant ids, unique SKUs, the same Media rows, and no new Media row', async () => {
  const res = await duplicate(SOURCE);
  assert.equal(res.status, 201);
  const body = (await res.json()) as { id: string; slug: string; title: string; status: string };
  assert.equal(body.title, 'blue-suit (Copy)');
  assert.equal(body.slug, 'blue-suit-copy');
  assert.equal(body.status, 'draft');

  const copy = row('blue-suit-copy');
  assert.equal(copy.isPublished, false);
  assert.equal(copy.isDemo, false);
  assert.equal(copy.moderation, null);
  assert.equal(copy.deletedAt, null);
  assert.equal(copy.viewCount, 0);
  assert.equal(copy.avgRating, 0);
  assert.equal(copy.reviewCount, 0);
  assert.equal(copy.seoTitle, 'Blue suit');
  assert.deepEqual(copy.options, [{ name: 'Size', values: ['S', 'M'] }]);

  const ids = copy.variants.map((entry) => String(entry._id));
  assert.equal(ids.includes(V1) || ids.includes(V2), false);
  assert.equal(new Set(ids).size, 2);
  // BS-S-COPY is held by a product in trash, so the next one is taken (D-041).
  assert.deepEqual(copy.variants.map((entry) => entry.sku), ['BS-S-COPY-2', 'BS-M-COPY']);
  assert.deepEqual(copy.variants.map((entry) => entry.stockQuantity), [7, 3]);
  assert.deepEqual(copy.variants.map((entry) => entry.compareAtPrice), [1500, 1500]);
  assert.deepEqual(copy.variants.map((entry) => String(entry.imageId)), [IMAGE, IMAGE]);

  assert.deepEqual(copy.media.map(String), [IMAGE]);
  assert.deepEqual(copy.videos.map(String), [VIDEO]);
  assert.equal(mediaCreated, 0);
  assert.equal(media.length, 3);
});

test('duplicate: a slug held by a product in trash is skipped, and the source is untouched', async () => {
  products.push(product('65a0000000000000000000b6', 'blue-suit-copy', { deletedAt: new Date() }));
  const res = await duplicate(SOURCE);
  assert.equal(((await res.json()) as { slug: string }).slug, 'blue-suit-copy-2');
  assert.equal(row('blue-suit').variants[0]?.sku, 'BS-S');
  assert.equal(row('blue-suit').avgRating, 4.5);
});

test('duplicate: a long title and slug still fit', async () => {
  assert.equal(copyTitle('x'.repeat(200)).length, 200);
  assert.ok(copyTitle('x'.repeat(200)).endsWith(' (Copy)'));
  row('blue-suit').slug = 'a'.repeat(200);
  const res = await duplicate(SOURCE);
  assert.equal(res.status, 201);
  assert.equal(((await res.json()) as { slug: string }).slug.length, 200);
});

test('duplicate: refused for the sample, a taken-down, a trashed, another store\'s, and for an admin', async () => {
  const demo = await duplicate(DEMO);
  assert.equal(demo.status, 422);
  assert.equal((await errorOf(demo)).code, 'PRODUCT_DEMO_NOT_DUPLICABLE');

  const taken = await duplicate(TAKEN);
  assert.equal(taken.status, 403);
  assert.equal((await errorOf(taken)).code, 'PRODUCT_TAKEN_DOWN');

  assert.equal((await duplicate(TRASHED)).status, 404);
  assert.equal((await duplicate(FOREIGN)).status, 404);
  assert.equal((await duplicate(SOURCE, adminToken)).status, 403);
  assert.equal(products.length, 5);
});

/* ------------------------------------------------- media safety ------------------------------------------------- */

test('media: no route can delete a Media row, and purging one product leaves the row its copy shares', async () => {
  assert.equal('DELETE' in mediaRoute, false);

  const copy = (await (await duplicate(SOURCE)).json()) as { id: string };
  row('blue-suit').deletedAt = new Date();
  const purge = new NextRequest('http://seller.test/api/products/' + SOURCE + '?permanent=true', { method: 'DELETE', headers: { authorization: 'Bearer ' + token, 'x-store-id': STORE } });
  assert.equal((await itemDELETE(purge, ctx(SOURCE))).status, 200);

  assert.equal(products.some((candidate) => candidate._id === SOURCE), false);
  assert.equal(media.length, 3);
  const survivor = products.find((candidate) => candidate._id === copy.id);
  assert.deepEqual(survivor?.media.map(String), [IMAGE]);
});
