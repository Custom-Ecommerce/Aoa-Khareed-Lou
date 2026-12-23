// Products: the inventory routes. Split from test/products.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/products-world.ts.
import { SELLER_A, STORE_A, STORE_B, MEDIA_A, MEDIA_B, PRODUCT_A, PRODUCT_B, SIZED_A, VARIANT_A, VARIANT_B, VARIANT_S, VARIANT_M, adminToken, adjustPOST, inventoryGET, historyGET, setMovements, query, variant, type Call, request, row, errorCode, create, validCreate, trash, movement } from './support/products-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';

/* --------------------------------------------- inventory routes --------------------------------------------- */

const adjust = (lines: unknown, call: Call = {}): Promise<Response> =>
  adjustPOST(request('POST', '/api/inventory/adjust', { ...call, body: { lines } }));

test('adjust: this store only, a body naming a store is refused, and an admin may not adjust', async () => {
  const foreign = await adjust([{ productId: PRODUCT_B, variantId: VARIANT_B, delta: 1, reason: 'x' }]);
  assert.equal(foreign.status, 422);
  assert.equal(await errorCode(foreign), 'PRODUCT_NOT_FOUND');
  assert.equal(row(PRODUCT_B).variants[0].stockQuantity, 7);

  const stray = await adjustPOST(request('POST', '/api/inventory/adjust', { body: { store: STORE_B, lines: [] } }));
  assert.equal(stray.status, 422);
  assert.equal((await adjust([{ productId: PRODUCT_A, variantId: VARIANT_A, delta: 1, reason: 'x' }], { token: adminToken })).status, 403);
});

test('adjust: a line needs exactly one of delta and setTo, and a reason', async () => {
  const base = { productId: PRODUCT_A, variantId: VARIANT_A };
  for (const line of [{ ...base, reason: 'x' }, { ...base, delta: 1, setTo: 1, reason: 'x' }, { ...base, delta: 1 }, { ...base, delta: 0, reason: 'x' }, { ...base, setTo: -1, reason: 'x' }]) {
    assert.equal((await adjust([line])).status, 422, JSON.stringify(line));
  }
  assert.equal(row(PRODUCT_A).variants[0].stockQuantity, 7);
});

test('adjust answers 200 with per-line results when any line worked', async () => {
  const res = await adjust([
    { productId: PRODUCT_A, variantId: VARIANT_A, delta: 2, reason: 'Delivery' },
    { productId: PRODUCT_B, variantId: VARIANT_B, delta: 2, reason: 'Delivery' },
  ]);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { succeeded: number; failed: number };
  assert.deepEqual([body.succeeded, body.failed], [1, 1]);
  assert.equal(row(PRODUCT_A).variants[0].stockQuantity, 9);
});

test('the inventory list leaves out trash and carries the status the backend derived', async () => {
  await trash(PRODUCT_A);
  const res = await inventoryGET(request('GET', '/api/inventory'));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { docs: Array<{ id: string; variants: Array<{ id: string; availability: string }> }> };
  assert.ok(!body.docs.some((doc) => doc.id === PRODUCT_A || doc.id === PRODUCT_B));
  const sized = body.docs.find((doc) => doc.id === SIZED_A);
  assert.deepEqual(sized?.variants.map((v) => [v.id, v.availability]), [[VARIANT_S, 'in_stock'], [VARIANT_M, 'out_of_stock']]);
});

test('the inventory list searches by title and says how many pages there are, so every product can be reached', async () => {
  const found = (await (await inventoryGET(request('GET', '/api/inventory', { query: '?q=KURTA%20B4' }))).json()) as { docs: Array<{ id: string }> };
  assert.deepEqual(found.docs.map((doc) => doc.id), [SIZED_A]);

  const paged = (await (await inventoryGET(request('GET', '/api/inventory', { query: '?page=2&limit=1' }))).json()) as { page: number; totalDocs: number; totalPages: number };
  assert.deepEqual([paged.page, paged.totalDocs, paged.totalPages], [2, 3, 3]);
});

type InventoryDoc = { id: string; imageUrl?: string | null; variants: Array<Record<string, unknown>> };
const inventoryDocs = async (): Promise<InventoryDoc[]> => ((await (await inventoryGET(request('GET', '/api/inventory'))).json()) as { docs: InventoryDoc[] }).docs;

test('the inventory list carries the main picture of a product that has pictures, the first of its gallery (Sprint 15 phase 8)', async () => {
  row(SIZED_A).media = [MEDIA_B, MEDIA_A];
  const sized = (await inventoryDocs()).find((doc) => doc.id === SIZED_A);
  assert.equal(sized?.imageUrl, 'https://cdn.test/' + MEDIA_B + '.jpg');
});

test('the inventory list says null for a product with no picture, and every other field is where it was', async () => {
  const docs = await inventoryDocs();
  const sized = docs.find((doc) => doc.id === SIZED_A);
  assert.equal(sized?.imageUrl, null);
  assert.deepEqual(Object.keys(sized ?? {}).sort(), ['id', 'imageUrl', 'isDemo', 'status', 'stockStatus', 'title', 'variants']);
  assert.deepEqual(Object.keys(sized?.variants[0] ?? {}).sort(), ['availability', 'id', 'lowStockThreshold', 'sku', 'stockQuantity', 'title', 'trackQuantity']);
});

test('a variant with a picture of its own does not change the product picture, and the variants carry no picture field', async () => {
  const target = row(SIZED_A);
  target.media = [MEDIA_A, MEDIA_B];
  target.variants[1].imageId = MEDIA_B;
  const sized = (await inventoryDocs()).find((doc) => doc.id === SIZED_A);
  assert.equal(sized?.imageUrl, 'https://cdn.test/' + MEDIA_A + '.jpg');
  assert.ok(sized?.variants.every((variant) => !('imageUrl' in variant) && !('imageId' in variant)));
});

test('stock history reads this store only, can narrow to a variant, and says who made a change', async () => {
  setMovements([
    movement('65a0000000000000000000f1', STORE_A, SIZED_A, VARIANT_S, { actor: SELLER_A, reason: 'Stock count', delta: 2, quantity: 9 }),
    movement('65a0000000000000000000f2', STORE_A, SIZED_A, VARIANT_M),
    movement('65a0000000000000000000f3', STORE_B, SIZED_A, VARIANT_S),
  ]);
  const read = async (query: string): Promise<Array<{ id: string; actor: string | null; reason: string }>> => {
    const res = await historyGET(request('GET', '/api/inventory/history', { query }));
    assert.equal(res.status, 200);
    return ((await res.json()) as { docs: Array<{ id: string; actor: string | null; reason: string }> }).docs;
  };

  const all = await read('?productId=' + SIZED_A);
  assert.deepEqual(all.map((entry) => entry.id), ['65a0000000000000000000f1', '65a0000000000000000000f2']);

  const one = await read('?productId=' + SIZED_A + '&variantId=' + VARIANT_S);
  assert.deepEqual(one.map((entry) => [entry.reason, entry.actor]), [['Stock count', SELLER_A]]);
  assert.deepEqual((await read('?productId=' + SIZED_A + '&variantId=' + VARIANT_M)).map((entry) => entry.actor), [null]);
});

test('stock history needs a product, refuses a malformed id, and is not open to an admin or another store', async () => {
  const history = (query: string, call: Call = {}): Promise<Response> => historyGET(request('GET', '/api/inventory/history', { ...call, query }));
  assert.equal((await history('')).status, 422);
  assert.equal((await history('?productId=nope')).status, 422);
  assert.equal((await history('?productId=' + SIZED_A + '&variantId=nope')).status, 422);
  assert.equal((await history('?productId=' + SIZED_A, { token: adminToken })).status, 403);
  assert.equal((await history('?productId=' + SIZED_A, { storeHeader: STORE_B })).status, 403);
});

test('a trashed product keeps its slug and SKU, so restoring it can never clash, and the refusal says why', async () => {
  row(PRODUCT_A).slug = 'blue-lawn-suit';
  row(PRODUCT_A).variants[0].sku = 'BLS-1';
  await trash(PRODUCT_A);

  const slug = await create(validCreate);
  assert.equal(slug.status, 409);
  const slugError = ((await slug.json()) as { errors: Array<{ code: string; message: string }> }).errors[0];
  assert.equal(slugError.code, 'PRODUCT_SLUG_TAKEN');
  assert.match(slugError.message, /trash/);

  const sku = await create({ ...validCreate, slug: 'another-suit', sku: 'BLS-1' });
  assert.equal(sku.status, 409);
  const skuError = ((await sku.json()) as { errors: Array<{ code: string; message: string }> }).errors[0];
  assert.equal(skuError.code, 'SKU_TAKEN');
  assert.match(skuError.message, /trash/);
});
