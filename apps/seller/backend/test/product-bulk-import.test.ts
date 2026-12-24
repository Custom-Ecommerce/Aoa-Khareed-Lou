// Product bulk: SEO, CSV and import. Split from test/product-bulk.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/product-bulk-world.ts.
import { CAT, IMAGE, VIDEO, OTHER_IMAGE, SOURCE, V1, V2, categories, products, writes, exportGET, adminToken, csv, newRow, upload, run, row, errorOf, authed, patch } from './support/product-bulk-world';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { productCreateRequestSchema, productUpdateRequestSchema } from '@/lib/contracts';
import { neutraliseCell, parseCsv, restoreCell, serializeCsv } from '@/lib/product-csv';
import { Category } from '@/lib/services';

/* ---------------------------------------------------- SEO ---------------------------------------------------- */

test('seo: limits of 70 and 160 and no HTML, on create and on update', () => {
  const base = { title: 'T', categories: [CAT], price: 100 };
  assert.equal(productCreateRequestSchema.safeParse({ ...base, seoTitle: 'x'.repeat(70), seoDescription: 'y'.repeat(160) }).success, true);
  assert.equal(productCreateRequestSchema.safeParse({ ...base, seoTitle: 'x'.repeat(71) }).success, false);
  assert.equal(productUpdateRequestSchema.safeParse({ seoDescription: 'y'.repeat(161) }).success, false);
  assert.equal(productUpdateRequestSchema.safeParse({ seoTitle: '<b>Sale</b>' }).success, false);
  assert.equal(productUpdateRequestSchema.safeParse({ seoDescription: 'Buy <script>x</script>' }).success, false);
  assert.equal(productUpdateRequestSchema.safeParse({ seoTitle: '3 < 5 stars' }).success, true);
});

test('seo: the image must be an image of this store', async () => {
  assert.equal((await patch(SOURCE, { seoImage: IMAGE })).status, 200);
  for (const id of [VIDEO, OTHER_IMAGE]) {
    const res = await patch(SOURCE, { seoImage: id });
    assert.equal(res.status, 422, id);
    assert.equal((await errorOf(res)).code, 'PRODUCT_MEDIA_INVALID');
  }
});

test('slug: normalised, and a clash says whether the holder is in trash', async () => {
  assert.equal((await patch(SOURCE, { slug: 'New-Slug' })).status, 200);
  assert.equal(products[0]?.slug, 'new-slug');

  const live = await patch(SOURCE, { slug: 'sample' });
  assert.equal(live.status, 409);
  const liveError = await errorOf(live);
  assert.equal(liveError.code, 'PRODUCT_SLUG_TAKEN');
  assert.doesNotMatch(liveError.message, /trash/);

  const trashed = await patch(SOURCE, { slug: 'old-suit' });
  assert.equal(trashed.status, 409);
  assert.match((await errorOf(trashed)).message, /trash/);

  assert.equal((await patch(SOURCE, { slug: 'new-slug' })).status, 200);
  assert.equal((await patch(SOURCE, { slug: 'foreign' })).status, 200);
});

/* ---------------------------------------------------- CSV ---------------------------------------------------- */

test('csv: quoted commas, line breaks and doubled quotes, CRLF, a byte order mark and blank lines', () => {
  const text = '﻿a,b,c\r\n"one, two","line\nbreak","say ""hi"""\r\n\r\nx,,z\n';
  assert.deepEqual(parseCsv(text), [
    ['a', 'b', 'c'],
    ['one, two', 'line\nbreak', 'say "hi"'],
    ['x', '', 'z'],
  ]);
  assert.throws(() => parseCsv('a,"never closed'));
  assert.deepEqual(parseCsv(serializeCsv([['a,b', 'c\nd', 'e"f']])), [['a,b', 'c\nd', 'e"f']]);
});

test('csv: formula cells are neutralised, and only that prefix comes off', () => {
  for (const value of ['=SUM(A1)', '+1', '-1', '@cmd']) {
    assert.equal(neutraliseCell(value), "'" + value);
    assert.equal(restoreCell(neutraliseCell(value)), value);
  }
  assert.equal(neutraliseCell('Plain'), 'Plain');
  assert.equal(restoreCell("'tis the season"), "'tis the season");
});

/* --------------------------------------------------- import --------------------------------------------------- */

test('BUG-S16-019: a column the import does not know is named in a warning, not dropped in silence', async () => {
  const withExtra = (names: string[], cells: string[]) => {
    const [header, first] = parseCsv(csv(newRow())) as [string[], string[]];
    return serializeCsv([[...header, ...names], [...first, ...cells]]);
  };
  const report = await run(withExtra(['Cost', 'Colour name'], ['900', 'Red']), true);
  assert.equal(report.created, 1, 'the product is still imported');
  assert.deepEqual(report.rows.map((entry) => entry.warnings), [['Not used, the import does not know these columns: Cost, Colour name. Compare the names with the template.']]);
  assert.deepEqual((await run(csv(newRow()), true)).rows[0]?.warnings, []);
  assert.deepEqual((await run(withExtra(['Error'], ['No title.']), true)).rows[0]?.warnings, [], 'the Error column of the failed rows file');
});

test('import: a dry run reports what would happen and writes nothing', async () => {
  const report = await run(csv(newRow()), true);
  assert.equal(report.dryRun, true);
  assert.equal(report.created, 1);
  assert.equal(writes, 0);
  assert.equal(products.some((candidate) => candidate.slug === 'new-suit'), false);
});

test('import: a new product with options; the category is found by name in this store, case and spaces aside', async () => {
  const report = await run(
    csv(newRow({ Category: '  lAWN ', 'Option1 Name': 'Size', 'Option1 Value': 'S', 'Variant SKU': 'NS-S' }), { Handle: 'new-suit', 'Option1 Value': 'M', 'Variant SKU': 'NS-M', 'Variant Price': '2100' }),
  );
  assert.equal(report.created, 1);
  assert.equal(report.failed, 0);
  const created = row('new-suit');
  assert.deepEqual(created.categories.map(String), [CAT]);
  assert.equal(created.variants.length, 2);
  assert.deepEqual(created.options, [{ name: 'Size', values: ['S', 'M'] }]);
  assert.equal(created.isPublished, false);
});

test('import: an unknown category fails the row, and another store\'s name never matches', async () => {
  for (const name of ['Nothing', 'Shoes']) {
    const report = await run(csv(newRow({ Category: name })));
    assert.equal(report.failed, 1, name);
    assert.match(report.rows[0]?.message ?? '', /does not exist in this store/);
  }
  assert.equal(writes, 0);
});

test('import: more than 500 rows is a 422, a file over 2 MB a 413, and nothing is written', async () => {
  const rows = Array.from({ length: 501 }, (_, index) => newRow({ Handle: 'p-' + index }));
  const many = await upload(csv(...rows));
  assert.equal(many.status, 422);
  assert.equal((await errorOf(many)).code, 'IMPORT_TOO_MANY_ROWS');
  assert.equal((await run(csv(...rows.slice(0, 500)), true)).created, 500);

  const big = await upload(new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: 'text/csv' }));
  assert.equal(big.status, 413);
  assert.equal((await errorOf(big)).code, 'IMPORT_FILE_TOO_LARGE');
  assert.equal(writes, 0);
});

test('import: a product is whole or not at all, and one bad product does not stop the next', async () => {
  const report = await run(
    csv(
      newRow({ Handle: 'bad-one', 'Option1 Name': 'Size', 'Option1 Value': 'S' }),
      { Handle: 'bad-one', 'Option1 Value': 'M', 'Variant Price': 'free' },
      newRow({ Handle: 'good-one' }),
    ),
  );
  assert.equal(report.created, 1);
  assert.equal(report.failed, 1);
  assert.equal(products.some((candidate) => candidate.slug === 'bad-one'), false);
  assert.ok(products.some((candidate) => candidate.slug === 'good-one'));
  assert.deepEqual(report.rows.map((entry) => [entry.row, entry.status]), [[2, 'error'], [3, 'error'], [4, 'ok']]);
  assert.match(report.rows[1]?.message ?? '', /Variant Price/);
  assert.match(report.rows[0]?.message ?? '', /row 3/);
  assert.match(report.failedCsv ?? '', /bad-one/);
  assert.doesNotMatch(report.failedCsv ?? '', /good-one/);
});

test('import: an update keeps existing stock, warns, adds a new variant with its own stock, and never removes one', async () => {
  const report = await run(
    csv(
      { Handle: 'blue-suit', 'Option1 Name': 'Size', 'Option1 Value': 'S', 'Variant Price': '1200', 'Variant Inventory Qty': '999' },
      { Handle: 'blue-suit', 'Option1 Value': 'L', 'Variant Price': '1300', 'Variant Inventory Qty': '4' },
    ),
  );
  assert.equal(report.updated, 1);
  assert.match(report.rows[0]?.warnings[0] ?? '', /Inventory/);
  const updated = row('blue-suit');
  const [small, medium, large] = updated.variants;
  assert.equal(String(small?._id), V1);
  assert.equal(small?.stockQuantity, 7);
  assert.equal(small?.price, 1200);
  assert.equal(String(medium?._id), V2);
  assert.equal(medium?.stockQuantity, 3);
  assert.equal(large?.stockQuantity, 4);
  assert.deepEqual(updated.options[0]?.values, ['S', 'M', 'L']);
});

test('import: an empty cell leaves a field alone, and a dry-run update writes nothing', async () => {
  await run(csv({ Handle: 'blue-suit', Title: 'Renamed' }), true);
  assert.equal(writes, 0);
  assert.equal(row('blue-suit').title, 'blue-suit');
  await run(csv({ Handle: 'blue-suit', Title: 'Renamed' }));
  assert.equal(row('blue-suit').title, 'Renamed');
  assert.deepEqual(row('blue-suit').media, [IMAGE]);
  assert.equal(row('blue-suit').seoTitle, 'Blue suit');
});

test('import: never publishes a taken-down product and never clears the takedown', async () => {
  const report = await run(csv({ Handle: 'removed', Title: 'Changed', Published: 'TRUE' }));
  assert.equal(report.updated, 1);
  assert.match(report.rows[0]?.warnings[0] ?? '', /admin removed/i);
  const taken = row('removed');
  assert.equal(taken.isPublished, false);
  assert.deepEqual(taken.moderation, { reason: 'Counterfeit' });
});

test('import: a Handle held in trash is a row error and the product is untouched', async () => {
  const report = await run(csv(newRow({ Handle: 'old-suit', Title: 'Back' })));
  assert.equal(report.failed, 1);
  assert.match(report.rows[0]?.message ?? '', /trash/);
  assert.equal(row('old-suit').title, 'old-suit');
});

test('import: Published=TRUE publishes a new product that passes, and leaves one with no price above 0 a draft with a warning', async () => {
  const report = await run(csv(newRow({ Handle: 'priced', Published: 'TRUE' }), newRow({ Handle: 'free-one', Published: 'TRUE', 'Variant Price': '0' })));
  assert.equal(report.created, 2);
  assert.equal(row('priced').isPublished, true);
  assert.equal(row('free-one').isPublished, false);
  assert.match(report.rows[1]?.warnings[0] ?? '', /draft/i);
});

test('import: the sample product is refused whole, so an import can never make it publishable (D-037)', async () => {
  const report = await run(csv({ Handle: 'sample', Title: 'Edited', Published: 'TRUE' }));
  assert.equal(report.failed, 1);
  assert.match(report.rows[0]?.message ?? '', /sample product/);
  assert.equal(row('sample').isPublished, false);
  assert.equal(row('sample').isDemo, true);
  assert.equal(row('sample').title, 'sample');
  assert.equal(writes, 0);
});

test('import: media must already be in this store, the right kind, and is never fetched', async () => {
  const realFetch = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = (async () => {
    fetched += 1;
    return new Response('{}');
  }) as typeof fetch;
  try {
    assert.match((await run(csv(newRow({ 'Image URLs': 'https://cdn.test/other.jpg' })))).rows[0]?.message ?? '', /not in this store/);
    assert.match((await run(csv(newRow({ 'Image URLs': 'https://evil.test/x.jpg' })))).rows[0]?.message ?? '', /not in this store/);
    assert.match((await run(csv(newRow({ 'Video URLs': 'https://cdn.test/a.jpg' })))).rows[0]?.message ?? '', /not a video/);
    assert.match((await run(csv(newRow({ 'Image URLs': 'https://cdn.test/v.mp4' })))).rows[0]?.message ?? '', /not an image/);
    assert.equal(fetched, 0);
    const good = await run(csv(newRow({ 'Image URLs': 'https://cdn.test/a.jpg', 'Video URLs': 'https://cdn.test/v.mp4' })));
    assert.equal(good.created, 1);
    assert.deepEqual(row('new-suit').media.map(String), [IMAGE]);
    assert.deepEqual(row('new-suit').videos.map(String), [VIDEO]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('import: one SKU on two new products fails the second, in a dry run too', async () => {
  const text = csv(newRow({ Handle: 'a-one', 'Variant SKU': 'SAME' }), newRow({ Handle: 'b-two', 'Variant SKU': 'SAME' }));
  const report = await run(text, true);
  assert.equal(report.created, 1);
  assert.equal(report.failed, 1);
});

test('import: a bad header is refused, and an admin may not import', async () => {
  assert.equal((await upload('Title,Price\nA,1\n')).status, 422);
  assert.equal((await upload(csv(newRow()), false, adminToken)).status, 403);
});

test('import: what the export wrote imports again with no change to stock', async () => {
  const exported = await (await exportGET(authed('GET', '/api/products/export'))).text();
  const report = await run(exported);
  assert.equal(report.failed, 1, JSON.stringify(report.rows.filter((entry) => entry.status === 'error')));
  assert.equal(report.rows.find((entry) => entry.status === 'error')?.handle, 'sample');
  assert.equal(report.updated, 2);
  assert.equal(report.rows.flatMap((entry) => entry.warnings).length, 0);
  assert.deepEqual(row('blue-suit').variants.map((entry) => [String(entry._id), entry.stockQuantity]), [[V1, 7], [V2, 3]]);
  assert.deepEqual(row('removed').moderation, { reason: 'Counterfeit' });
});
