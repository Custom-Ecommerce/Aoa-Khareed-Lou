// Products: images and publishing. Split from test/products.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/products-world.ts.
import { CAT_A, MEDIA_A, MEDIA_B, PRODUCT_A, PRODUCT_B, DEMO_A, SIZED_A, VARIANT_A, VARIANT_S, VARIANT_M, MediaStub, itemGET, adminToken, writes, request, ctx, row, errorCode, patch, create, validCreate, publish, unpublish, liveIds } from './support/products-world';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { publishProblem } from '@/lib/product-lifecycle';

/* ------------------------------------------------ images ------------------------------------------------ */

const MEDIA_IDS = Array.from({ length: 11 }, (_, index) => '65a0000000000000000001' + index.toString(16).padStart(2, '0'));

function ownAllMedia(): void {
  MediaStub.countDocuments = async (filter) => filter._id.$in.filter((id) => id !== MEDIA_B).length;
}

test('images: an image of another store is refused on the gallery and on a variant', async () => {
  const gallery = await patch(PRODUCT_A, { media: [MEDIA_A, MEDIA_B] });
  assert.equal(gallery.status, 422);
  assert.equal(await errorCode(gallery), 'PRODUCT_MEDIA_INVALID');

  const linked = await patch(PRODUCT_A, { variants: [{ id: VARIANT_A, imageId: MEDIA_B }] });
  assert.equal(linked.status, 422);
  assert.equal(await errorCode(linked), 'PRODUCT_MEDIA_INVALID');
  assert.equal(row(PRODUCT_A).variants[0].imageId, null);
});

test('images: ten fit and an eleventh is refused', async () => {
  ownAllMedia();
  assert.equal((await patch(PRODUCT_A, { media: MEDIA_IDS.slice(0, 10) })).status, 200);
  assert.equal(row(PRODUCT_A).media.length, 10);
  assert.equal((await patch(PRODUCT_A, { media: MEDIA_IDS })).status, 422);
  assert.equal(row(PRODUCT_A).media.length, 10);
});

test('images: a new order persists, the first is the primary, and a removed image is gone', async () => {
  ownAllMedia();
  await patch(PRODUCT_A, { media: MEDIA_IDS.slice(0, 3) });
  const res = await patch(PRODUCT_A, { media: [MEDIA_IDS[2], MEDIA_IDS[0]] });
  assert.equal(res.status, 200);
  assert.deepEqual(row(PRODUCT_A).media.map(String), [MEDIA_IDS[2], MEDIA_IDS[0]]);
  const body = (await res.json()) as { imageUrl: string; media: Array<{ id: string }> };
  assert.match(body.imageUrl, new RegExp(MEDIA_IDS[2]));
  assert.deepEqual(body.media.map((image) => image.id), [MEDIA_IDS[2], MEDIA_IDS[0]]);
});

test('images: a variant links to an image of this store', async () => {
  const res = await patch(SIZED_A, { media: [MEDIA_A], variants: [{ id: VARIANT_S, imageId: MEDIA_A }, { id: VARIANT_M }] });
  assert.equal(res.status, 200);
  assert.equal(String(row(SIZED_A).variants[0].imageId), MEDIA_A);
  assert.equal(row(SIZED_A).variants[1].imageId, null);
});

test('images: a variant link can be cleared', async () => {
  row(SIZED_A).variants[0].imageId = MEDIA_A;
  assert.equal((await patch(SIZED_A, { variants: [{ id: VARIANT_S, imageId: null }, { id: VARIANT_M }] })).status, 200);
  assert.equal(row(SIZED_A).variants[0].imageId, null);
});

/* ---------------------------------------------- publishing ---------------------------------------------- */

test('variant builder: a first option keeps the Default variant, its id, SKU and stock, on the first combination', async () => {
  row(PRODUCT_A).variants[0].sku = 'KEEP-ME';
  row(PRODUCT_A).variants[0].stockQuantity = 7;
  const res = await patch(PRODUCT_A, {
    options: [{ name: 'Size', values: ['S', 'M'] }],
    variants: [
      { id: VARIANT_A, optionValues: ['S'] },
      { optionValues: ['M'], price: 1200, stockQuantity: 4 },
    ],
  });
  assert.equal(res.status, 200);
  const [first, second] = row(PRODUCT_A).variants;
  assert.equal(String(first._id), VARIANT_A);
  assert.equal(first.stockQuantity, 7);
  assert.equal(first.sku, 'KEEP-ME');
  assert.equal(first.title, 'S');
  assert.deepEqual(first.optionValues, ['S']);
  assert.equal(second.stockQuantity, 4);
  assert.equal(second.title, 'M');
  assert.deepEqual(row(PRODUCT_A).options, [{ name: 'Size', values: ['S', 'M'] }]);
});

test('variant builder: re-sending the whole list keeps every stock, and a variant left out is removed', async () => {
  const res = await patch(SIZED_A, {
    options: [{ name: 'Size', values: ['S', 'L'] }],
    variants: [
      { id: VARIANT_S, optionValues: ['S'], price: 950 },
      { optionValues: ['L'], price: 1000, stockQuantity: 2 },
    ],
  });
  assert.equal(res.status, 200);
  const variants = row(SIZED_A).variants;
  assert.equal(variants.length, 2);
  assert.equal(String(variants[0]._id), VARIANT_S);
  assert.equal(variants[0].stockQuantity, 3);
  assert.equal(variants[0].price, 950);
  assert.ok(!variants.some((candidate) => String(candidate._id) === VARIANT_M));
});

test('variant builder: a repeated combination is refused and nothing is written', async () => {
  const before = writes;
  const res = await patch(SIZED_A, {
    variants: [
      { id: VARIANT_S, optionValues: ['S'] },
      { id: VARIANT_M, optionValues: ['S'] },
    ],
  });
  assert.equal(res.status, 422);
  assert.equal(await errorCode(res), 'INVALID_VARIANTS');
  assert.equal(writes, before);
});

test("variant image: it must be one of this product's images, on create, on patch, and when the gallery changes", async () => {
  ownAllMedia();
  const outside = await patch(PRODUCT_A, { variants: [{ id: VARIANT_A, imageId: MEDIA_A }] });
  assert.equal(outside.status, 422);
  assert.equal(await errorCode(outside), 'PRODUCT_MEDIA_INVALID');

  const together = await patch(PRODUCT_A, { media: [MEDIA_A], variants: [{ id: VARIANT_A, imageId: MEDIA_A }] });
  assert.equal(together.status, 200);

  const dropped = await patch(PRODUCT_A, { media: [] });
  assert.equal(dropped.status, 422);
  assert.equal(await errorCode(dropped), 'PRODUCT_MEDIA_INVALID');
  assert.equal(row(PRODUCT_A).media.length, 1);

  const created = await create({ title: validCreate.title, categories: validCreate.categories, variants: [{ price: 1000, imageId: MEDIA_A }] });
  assert.equal(created.status, 422);
  assert.equal(await errorCode(created), 'PRODUCT_MEDIA_INVALID');
});

/** These ids are videos of the store; every other id is an image of the store. */
function storeHasVideos(videos: readonly string[]): void {
  MediaStub.countDocuments = async (filter) =>
    filter._id.$in.filter((id) => (filter.resourceType === 'video' ? videos.includes(id) : !videos.includes(id))).length;
}

test('videos: accepted only as video media of this store, in the order sent, and returned on the product', async () => {
  const [first, second] = MEDIA_IDS;
  storeHasVideos([first, second]);
  const res = await patch(PRODUCT_A, { videos: [second, first] });
  assert.equal(res.status, 200);
  assert.deepEqual(row(PRODUCT_A).videos?.map(String), [second, first]);
  const body = (await res.json()) as { videos: Array<{ id: string; url: string; posterUrl: string; duration: number }> };
  assert.deepEqual(body.videos.map((video) => video.id), [second, first]);
  assert.equal(body.videos[0].duration, 30);

  const reordered = await patch(PRODUCT_A, { videos: [first] });
  assert.equal(reordered.status, 200);
  assert.deepEqual(row(PRODUCT_A).videos?.map(String), [first]);
});

test('videos: an image is not a video, a video is not an image, and a video cannot be a variant image', async () => {
  const [video, image] = MEDIA_IDS;
  storeHasVideos([video]);

  const imageAsVideo = await patch(PRODUCT_A, { videos: [image] });
  assert.equal(imageAsVideo.status, 422);
  assert.equal(await errorCode(imageAsVideo), 'PRODUCT_MEDIA_INVALID');

  const videoAsImage = await patch(PRODUCT_A, { media: [video] });
  assert.equal(videoAsImage.status, 422);
  assert.equal(await errorCode(videoAsImage), 'PRODUCT_MEDIA_INVALID');

  const variantVideo = await patch(PRODUCT_A, { variants: [{ id: VARIANT_A, imageId: video }] });
  assert.equal(variantVideo.status, 422);
  assert.equal(await errorCode(variantVideo), 'PRODUCT_MEDIA_INVALID');
});

test('videos: another store\'s video is refused, four fit, a fifth and a repeat do not', async () => {
  storeHasVideos(MEDIA_IDS.slice(0, 4));
  assert.equal((await patch(PRODUCT_A, { videos: [MEDIA_IDS[5]] })).status, 422);
  assert.equal((await patch(PRODUCT_A, { videos: MEDIA_IDS.slice(0, 4) })).status, 200);
  assert.equal((await patch(PRODUCT_A, { videos: MEDIA_IDS.slice(0, 5) })).status, 422);
  assert.equal((await patch(PRODUCT_A, { videos: [MEDIA_IDS[0], MEDIA_IDS[0]] })).status, 422);
  assert.equal(row(PRODUCT_A).videos?.length, 4);
});

test('videos: create takes them too, and a product without any reads as an empty list', async () => {
  const [video] = MEDIA_IDS;
  storeHasVideos([video]);
  const res = await create({ ...validCreate, videos: [video] });
  assert.equal(res.status, 201);
  const { videos } = (await res.json()) as { videos: Array<{ id: string }> };
  assert.deepEqual(videos.map((entry) => entry.id), [video]);

  const read = await itemGET(request('GET', '/api/products/' + PRODUCT_A), ctx(PRODUCT_A));
  assert.deepEqual(((await read.json()) as { videos: unknown[] }).videos, []);
});

test('publish makes a draft Live, and unpublish takes it back', async () => {
  assert.deepEqual(await liveIds(), []);
  const res = await publish(PRODUCT_A);
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as { status: string }).status, 'published');
  assert.deepEqual(await liveIds(), [PRODUCT_A]);

  assert.equal((await unpublish(PRODUCT_A)).status, 200);
  assert.equal(row(PRODUCT_A).isPublished, false);
  assert.deepEqual(await liveIds(), []);
});

test('an unedited demo product cannot be published; after an edit it can (D-022, D-037)', async () => {
  const refused = await publish(DEMO_A);
  assert.equal(refused.status, 422);
  assert.equal(await errorCode(refused), 'PRODUCT_DEMO_NOT_EDITED');
  assert.equal(row(DEMO_A).isPublished, false);

  await patch(DEMO_A, { title: 'My first kurta' });
  assert.equal((await publish(DEMO_A)).status, 200);
});

test('the publish rules, each with its own code', () => {
  const complete = { title: 'Kurta', isDemo: false, categories: [CAT_A], variants: [{ price: 100 }] };
  assert.equal(publishProblem(complete), null);
  assert.equal(publishProblem({ ...complete, title: ' ' })?.code, 'PRODUCT_TITLE_REQUIRED');
  assert.equal(publishProblem({ ...complete, categories: [] })?.code, 'PRODUCT_CATEGORY_REQUIRED');
  assert.equal(publishProblem({ ...complete, variants: [] })?.code, 'PRODUCT_PRICE_REQUIRED');
  assert.equal(publishProblem({ ...complete, variants: [{ price: 0 }] })?.code, 'PRODUCT_PRICE_REQUIRED');
  assert.equal(publishProblem({ ...complete, variants: [{ price: 0 }, { price: 5 }] }), null);
});

test('a PATCH still cannot publish, and an admin or another store cannot either', async () => {
  assert.equal((await patch(PRODUCT_A, { isPublished: true })).status, 422);
  assert.equal((await publish(PRODUCT_A, { token: adminToken })).status, 403);
  assert.equal((await publish(PRODUCT_B)).status, 404);
  assert.equal((await unpublish(PRODUCT_B)).status, 404);
  assert.equal(row(PRODUCT_B).isPublished, false);
});

test('hideWhenOutOfStock leaves Live lists only while nothing can be bought', async () => {
  row(PRODUCT_A).isPublished = true;
  assert.equal((await patch(PRODUCT_A, { hideWhenOutOfStock: true })).status, 200);
  assert.deepEqual(await liveIds(), [PRODUCT_A]);

  row(PRODUCT_A).variants[0].stockQuantity = 0;
  assert.deepEqual(await liveIds(), []);

  row(PRODUCT_A).variants[0].trackQuantity = false;
  assert.deepEqual(await liveIds(), [PRODUCT_A]);

  row(PRODUCT_A).variants[0].trackQuantity = true;
  row(PRODUCT_A).hideWhenOutOfStock = false;
  assert.deepEqual(await liveIds(), [PRODUCT_A], 'without the option an out-of-stock product stays listed');
});
