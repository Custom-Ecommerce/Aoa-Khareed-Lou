// Products: list, create, read, edit and delete. Split from test/products.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/products-world.ts.
import { STORE_A, STORE_B, CAT_A, CAT_B, MEDIA_A, MEDIA_B, PRODUCT_A, PRODUCT_B, DEMO_A, SIZED_A, VARIANT_A, VARIANT_B, VARIANT_S, VARIANT_M, type Doc, listGET, itemGET, itemDELETE, liveListGET, adminToken, products, writes, setBetweenReadAndWrite, query, request, ctx, row, errorCode, patch, create, validCreate } from './support/products-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';

test('every product route needs a session; the old open GET by id is gone', async () => {
  const anonymous = new NextRequest('http://seller.test/api/products');
  assert.equal((await listGET(anonymous)).status, 401);
  assert.equal((await itemGET(anonymous, ctx(PRODUCT_A))).status, 401);
});

test('the list shows only the seller\'s store, with derived stock and a demo marker', async () => {
  const res = await listGET(request('GET', '/api/products'));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { docs: Array<Doc>; totalDocs: number; hasDemoProduct: boolean };
  assert.equal(body.totalDocs, 3);
  assert.equal(body.hasDemoProduct, true);
  assert.ok(!body.docs.some((doc) => doc.id === PRODUCT_B));

  const sized = body.docs.find((doc) => doc.id === SIZED_A);
  assert.equal(sized?.stockStatus, 'in_stock');
  assert.equal(sized?.totalStock, 3);
  assert.equal(sized?.variantCount, 2);
  assert.equal(sized?.minPrice, 900);
  assert.equal(sized?.status, 'draft');
});

test('the list refuses an unknown status or sort', async () => {
  assert.equal((await listGET(request('GET', '/api/products', { query: '?status=archived' }))).status, 422);
  assert.equal((await listGET(request('GET', '/api/products', { query: '?sort=stockQuantity' }))).status, 422);
});

test('a seller cannot read, change or delete a product of another store: 404, and nothing is written', async () => {
  assert.equal((await itemGET(request('GET', '/api/products/' + PRODUCT_B), ctx(PRODUCT_B))).status, 404);
  assert.equal((await patch(PRODUCT_B, { title: 'Stolen' })).status, 404);
  assert.equal((await itemDELETE(request('DELETE', '/api/products/' + PRODUCT_B), ctx(PRODUCT_B))).status, 404);
  assert.equal(writes, 0);
  assert.equal(row(PRODUCT_B).title, 'Kurta b2');
});

test('naming another seller\'s store is refused with 403', async () => {
  assert.equal((await listGET(request('GET', '/api/products', { storeHeader: STORE_B }))).status, 403);
  assert.equal((await itemGET(request('GET', '/api/products/' + PRODUCT_B, { storeHeader: STORE_B }), ctx(PRODUCT_B))).status, 403);
});

test('the owner reads one product with its variants and their availability', async () => {
  const res = await itemGET(request('GET', '/api/products/' + SIZED_A), ctx(SIZED_A));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { options: unknown[]; variants: Array<{ id: string; availability: string }> };
  assert.equal(body.options.length, 1);
  assert.deepEqual(body.variants.map((v) => [v.id, v.availability]), [[VARIANT_S, 'in_stock'], [VARIANT_M, 'out_of_stock']]);
});

test('an admin may read but not write', async () => {
  assert.equal((await itemGET(request('GET', '/api/products/' + PRODUCT_A, { token: adminToken }), ctx(PRODUCT_A))).status, 200);
  assert.equal((await create(validCreate, { token: adminToken })).status, 403);
  assert.equal((await patch(PRODUCT_A, { title: 'X' }, { token: adminToken })).status, 403);
  assert.equal((await itemDELETE(request('DELETE', '/api/products/' + DEMO_A, { token: adminToken }), ctx(DEMO_A))).status, 403);
});

test('create makes a draft in the owned store with a Default variant, a slug from the title and a rounded price', async () => {
  const res = await create(validCreate);
  assert.equal(res.status, 201);
  const body = (await res.json()) as { slug: string; status: string; minPrice: number; variants: Array<{ title: string; stockQuantity: number }> };
  assert.equal(body.slug, 'blue-lawn-suit');
  assert.equal(body.status, 'draft');
  assert.equal(body.minPrice, 2500);
  assert.deepEqual(body.variants.map((v) => [v.title, v.stockQuantity]), [['Default', 5]]);
  assert.equal(products.at(-1)?.store, STORE_A);
  assert.equal(products.at(-1)?.isPublished, false);
});

test('create refuses a store in the body, and every other field it does not know', async () => {
  assert.equal((await create({ ...validCreate, store: STORE_B })).status, 422);
  assert.equal((await create({ ...validCreate, storeId: STORE_B })).status, 422);
  assert.equal((await create({ ...validCreate, isPublished: true })).status, 422);
  assert.equal((await create({ ...validCreate, isDemo: true })).status, 422);
});

test('create needs a category, and every category must be of this store', async () => {
  assert.equal((await create({ title: 'X', price: 1 })).status, 422);
  assert.equal((await create({ title: 'X', price: 1, categories: [] })).status, 422);
  const foreign = await create({ ...validCreate, categories: [CAT_A, CAT_B] });
  assert.equal(foreign.status, 422);
  assert.equal(await errorCode(foreign), 'PRODUCT_CATEGORY_INVALID');
});

test('an image of another store is refused', async () => {
  const res = await create({ ...validCreate, media: [MEDIA_B] });
  assert.equal(res.status, 422);
  assert.equal(await errorCode(res), 'PRODUCT_MEDIA_INVALID');
  assert.equal((await create({ ...validCreate, media: [MEDIA_A] })).status, 201);
});

test('slug rules: taken in the store is 409, an Urdu title needs a manual slug', async () => {
  const taken = await create({ ...validCreate, slug: 'kurta-b1' });
  assert.equal(taken.status, 409);
  assert.equal(await errorCode(taken), 'PRODUCT_SLUG_TAKEN');

  const urdu = await create({ ...validCreate, title: 'لان کا سوٹ' });
  assert.equal(urdu.status, 422);
  assert.equal(await errorCode(urdu), 'PRODUCT_SLUG_REQUIRED');
  assert.equal((await create({ ...validCreate, title: 'لان کا سوٹ', slug: 'lawn-suit' })).status, 201);

  assert.equal((await create({ ...validCreate, slug: 'kurta-b2' })).status, 201, 'another store holds this slug');
});

test('the description is plain text: line breaks stay, HTML is refused, the cap is 5000', async () => {
  assert.equal((await create({ ...validCreate, description: 'Line one\nLine two, 3 < 5' })).status, 201);
  assert.match(String(products.at(-1)?.description), /Line one\nLine two/);
  assert.equal((await create({ ...validCreate, slug: 'a', description: 'Soft <b>lawn</b>' })).status, 422);
  assert.equal((await create({ ...validCreate, slug: 'b', description: 'x'.repeat(5001) })).status, 422);
  assert.equal((await patch(PRODUCT_A, { description: '<script>alert(1)</script>' })).status, 422);
});

test('highlights are at most 10 plain strings of 200 characters', async () => {
  assert.equal((await create({ ...validCreate, highlights: Array.from({ length: 11 }, () => 'x') })).status, 422);
  assert.equal((await create({ ...validCreate, highlights: ['y'.repeat(201)] })).status, 422);
  assert.equal((await create({ ...validCreate, highlights: ['<i>x</i>'] })).status, 422);
});

test('a patch changes only what was sent, and a new title keeps the slug', async () => {
  const res = await patch(PRODUCT_A, { title: 'Renamed $100 off' });
  assert.equal(res.status, 200);
  assert.equal(row(PRODUCT_A).title, 'Renamed $100 off');
  assert.equal(row(PRODUCT_A).slug, 'kurta-b1');
  assert.equal(row(PRODUCT_A).variants[0].stockQuantity, 7);
});

test('a patch cannot move a product, publish it or empty its categories', async () => {
  assert.equal((await patch(PRODUCT_A, { store: STORE_B })).status, 422);
  assert.equal((await patch(PRODUCT_A, { isPublished: true })).status, 422);
  assert.equal((await patch(PRODUCT_A, { categories: [] })).status, 422);
  const foreign = await patch(PRODUCT_A, { categories: [CAT_B] });
  assert.equal(foreign.status, 422);
  assert.equal(await errorCode(foreign), 'PRODUCT_CATEGORY_INVALID');
  assert.equal(writes, 0);
});

test('D-034: a changed stockQuantity on an existing variant is refused with STOCK_VIA_INVENTORY', async () => {
  const res = await patch(PRODUCT_A, { variants: [{ id: VARIANT_A, stockQuantity: 99 }] });
  assert.equal(res.status, 422);
  assert.equal(await errorCode(res), 'STOCK_VIA_INVENTORY');
  assert.equal(writes, 0);
  assert.equal(row(PRODUCT_A).variants[0].stockQuantity, 7);
});

test('D-034: repeating the unchanged stock is fine', async () => {
  const res = await patch(PRODUCT_A, { variants: [{ id: VARIANT_A, stockQuantity: 7, price: 1200.6 }] });
  assert.equal(res.status, 200);
  assert.equal(row(PRODUCT_A).variants[0].price, 1201);
  assert.equal(row(PRODUCT_A).minPrice, 1201);
});

test('D-034: an order that lands between the read and the write keeps its decrement', async () => {
  setBetweenReadAndWrite(() => {
    row(PRODUCT_A).variants[0].stockQuantity -= 2;
  });
  const res = await patch(PRODUCT_A, { variants: [{ id: VARIANT_A, price: 1300 }] });
  assert.equal(res.status, 200);
  assert.equal(row(PRODUCT_A).variants[0].price, 1300);
  assert.equal(row(PRODUCT_A).variants[0].stockQuantity, 5);
});

test('a patch keeps every field of a variant it does not name, and a new variant brings its own stock', async () => {
  const res = await patch(SIZED_A, {
    variants: [
      { id: VARIANT_S },
      { id: VARIANT_M, price: 800 },
      { optionValues: ['L'], price: 1500, stockQuantity: 4 },
    ],
  });
  assert.equal(res.status, 200);
  const variants = row(SIZED_A).variants;
  assert.deepEqual(variants.map((v) => [v.title, v.price, v.stockQuantity, v.position]), [
    ['S', 900, 3, 0],
    ['M', 800, 0, 1],
    ['L', 1500, 4, 2],
  ]);
  assert.equal(row(SIZED_A).minPrice, 800);
  assert.ok(variants[2]._id, 'the new variant has an id');
});

test('a patch naming a variant of another product is refused', async () => {
  const res = await patch(PRODUCT_A, { variants: [{ id: VARIANT_B, price: 1 }] });
  assert.equal(res.status, 422);
  assert.equal(await errorCode(res), 'INVALID_VARIANTS');
});

test('a variant removed by another edit in the meantime is a 409, not a variant with no stock', async () => {
  setBetweenReadAndWrite(() => {
    row(SIZED_A).variants = row(SIZED_A).variants.filter((v) => v._id !== VARIANT_M);
  });
  const res = await patch(SIZED_A, { variants: [{ id: VARIANT_S }, { id: VARIANT_M, price: 800 }] });
  assert.equal(res.status, 409);
  assert.equal(await errorCode(res), 'PRODUCT_CHANGED');
});

test('the first edit makes a demo product the seller\'s own', async () => {
  assert.equal((await patch(DEMO_A, { title: 'My first kurta' })).status, 200);
  assert.equal(row(DEMO_A).isDemo, false);
  assert.equal(row(DEMO_A).isPublished, false);
});

test('delete: a demo product skips trash and goes for good', async () => {
  assert.equal((await itemDELETE(request('DELETE', '/api/products/' + DEMO_A), ctx(DEMO_A))).status, 200);
  assert.ok(!products.some((candidate) => candidate._id === DEMO_A));
});

test('Live never lists a demo product, even a published one, while the seller\'s list does', async () => {
  row(DEMO_A).isPublished = true;
  row(PRODUCT_A).isPublished = true;

  const res = await liveListGET(new NextRequest('http://seller.test/api/storefront/v1/stores/' + STORE_A + '/products'), ctx(STORE_A));
  assert.equal(res.status, 200);
  const live = (await res.json()) as { data: Array<{ id: string }> };
  assert.deepEqual(live.data.map((item) => item.id), [PRODUCT_A]);

  const seller = (await (await listGET(request('GET', '/api/products'))).json()) as { docs: Array<{ id: string }> };
  assert.ok(seller.docs.some((doc) => doc.id === DEMO_A));
});
