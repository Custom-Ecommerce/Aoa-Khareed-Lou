// Products: trash and retention. Split from test/products.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/products-world.ts.
import { SELLER_A, SELLER_B, ADMIN, STORE_A, STORE_B, MEDIA_A, PRODUCT_A, PRODUCT_B, DEMO_A, SIZED_A, NOW, listGET, itemGET, itemDELETE, adminToken, products, setBetweenReadAndWrite, reviews, setReviews, archived, restorePOST, retentionPOST, ArchiveStub, query, product, type Call, request, ctx, row, errorCode, patch, publish, unpublish, liveIds, trash, trashed } from './support/products-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { assertCan } from '@/lib/services';
import { purgeExpiredProducts, retentionCutoff, toArchivedReview, trashDaysLeft, type PurgeableProduct } from '@/lib/trash';

const purge = (id: string, call: Call = {}): Promise<Response> =>
  itemDELETE(request('DELETE', '/api/products/' + id, { ...call, query: '?permanent=true' }), ctx(id));
const restoreItem = (id: string, call: Call = {}): Promise<Response> => restorePOST(request('POST', '/api/products/' + id + '/restore', call), ctx(id));
const listed = async (query: string): Promise<string[]> => {
  const res = await listGET(request('GET', '/api/products', { query }));
  return ((await res.json()) as { docs: Array<{ id: string }> }).docs.map((doc) => doc.id);
};

test('delete moves a product to trash: unpublished, stamped, and hidden everywhere but the trash view', async () => {
  row(PRODUCT_A).isPublished = true;
  const res = await trash(PRODUCT_A);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { trashed: true, id: PRODUCT_A });

  assert.equal(row(PRODUCT_A).isPublished, false);
  assert.ok(row(PRODUCT_A).deletedAt instanceof Date);
  assert.equal((row(PRODUCT_A).deletedBy as { role: string }).role, 'seller');

  for (const query of ['', '?status=all', '?status=draft', '?status=published']) assert.ok(!(await listed(query)).includes(PRODUCT_A), query);
  assert.deepEqual(await listed('?status=trash'), [PRODUCT_A]);
  assert.equal((await itemGET(request('GET', '/api/products/' + PRODUCT_A), ctx(PRODUCT_A))).status, 404);
  assert.deepEqual(await liveIds(), []);
});

test('a trashed product cannot be edited, published, unpublished, or trashed again', async () => {
  await trash(PRODUCT_A);
  assert.equal((await patch(PRODUCT_A, { title: 'Back from the dead' })).status, 404);
  assert.notEqual(row(PRODUCT_A).title, 'Back from the dead');
  assert.equal((await publish(PRODUCT_A)).status, 404);
  assert.equal((await unpublish(PRODUCT_A)).status, 404);
  assert.equal((await trash(PRODUCT_A)).status, 404);
  assert.equal(row(PRODUCT_A).isPublished, false);
});

test('a product trashed between the read and the write of a PATCH is left alone', async () => {
  setBetweenReadAndWrite(() => {
    row(PRODUCT_A).deletedAt = new Date();
  });
  const res = await patch(PRODUCT_A, { title: 'Too late' });
  assert.equal(res.status, 409);
  assert.notEqual(row(PRODUCT_A).title, 'Too late');
});

test('the trash view says how long is left, and a restored product comes back as a draft', async () => {
  row(PRODUCT_A).isPublished = true;
  await trash(PRODUCT_A);
  const list = (await (await listGET(request('GET', '/api/products', { query: '?status=trash' }))).json()) as {
    docs: Array<{ status: string; trash: { daysLeft: number; restorable: boolean } }>;
  };
  assert.equal(list.docs[0].status, 'trash');
  assert.equal(list.docs[0].trash.daysLeft, 365);
  assert.equal(list.docs[0].trash.restorable, true);

  const res = await restoreItem(PRODUCT_A);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string; trash: unknown };
  assert.equal(body.status, 'draft');
  assert.equal(body.trash, null);
  assert.equal(row(PRODUCT_A).deletedAt, null);
  assert.equal(row(PRODUCT_A).isPublished, false);
});

test('restore: only from trash, only this store, and never what an admin deleted', async () => {
  const notTrashed = await restoreItem(PRODUCT_A);
  assert.equal(notTrashed.status, 409);
  assert.equal(await errorCode(notTrashed), 'PRODUCT_NOT_IN_TRASH');
  assert.equal((await restoreItem(PRODUCT_B)).status, 404);

  Object.assign(row(PRODUCT_A), { deletedAt: new Date(), deletedBy: { user: ADMIN, role: 'admin' } });
  const refused = await restoreItem(PRODUCT_A);
  assert.equal(refused.status, 403);
  assert.equal(await errorCode(refused), 'PRODUCT_ADMIN_DELETED');
  assert.ok(row(PRODUCT_A).deletedAt);

  const list = (await (await listGET(request('GET', '/api/products', { query: '?status=trash' }))).json()) as { docs: Array<{ trash: { restorable: boolean } }> };
  assert.equal(list.docs[0].trash.restorable, false);
  assert.equal((await purge(PRODUCT_A)).status, 403, 'nor may the seller destroy it');
});

test('permanent delete works only from trash, and archives reviews without the customer', async () => {
  const notTrashed = await purge(PRODUCT_A);
  assert.equal(notTrashed.status, 409);
  assert.equal(await errorCode(notTrashed), 'PRODUCT_NOT_IN_TRASH');
  assert.ok(row(PRODUCT_A));

  setReviews([
    {
      _id: 'r1',
      product: PRODUCT_A,
      store: STORE_A,
      customer: SELLER_B,
      order: 'o1',
      images: [MEDIA_A],
      rating: 4,
      title: 'Nice',
      body: 'Soft fabric',
      status: 'approved',
      createdAt: new Date(NOW),
    },
    { _id: 'r2', product: PRODUCT_B, store: STORE_B, rating: 1, body: 'Other product', createdAt: new Date(NOW) },
  ]);
  await trash(PRODUCT_A);
  assert.equal((await purge(PRODUCT_A)).status, 200);

  assert.ok(!products.some((candidate) => candidate._id === PRODUCT_A));
  assert.deepEqual(reviews.map((review) => review._id), ['r2']);
  assert.equal(archived.length, 1);
  const { archivedAt, reviewedAt, ...kept } = archived[0];
  assert.ok(archivedAt instanceof Date);
  assert.equal((reviewedAt as Date).toISOString(), NOW);
  assert.deepEqual(kept, {
    _id: 'r1',
    rating: 4,
    title: 'Nice',
    body: 'Soft fabric',
    product: { title: 'Kurta b1', slug: 'kurta-b1', store: STORE_A },
  });
});

test('the archived shape is built field by field: an identifier added to a review stays out', () => {
  const review = { _id: 'r1', rating: 5, body: 'Good', createdAt: new Date(NOW), phone: '0300', address: 'Home', customerName: 'Sara' };
  const shaped = toArchivedReview(review as never, { _id: 'p', store: 's', title: 'T', slug: 't' } as unknown as PurgeableProduct, new Date(NOW));
  assert.deepEqual(Object.keys(shaped).sort(), ['archivedAt', 'body', 'product', 'rating', 'reviewedAt', 'title']);
  assert.equal(JSON.stringify(shaped).includes('0300'), false);
});

test('a product restored while it was being purged survives with its reviews', async () => {
  await trash(PRODUCT_A);
  setReviews([{ _id: 'r1', product: PRODUCT_A, store: STORE_A, rating: 4, body: 'Soft', createdAt: new Date(NOW) }]);
  const saved = ArchiveStub.bulkWrite;
  ArchiveStub.bulkWrite = async (ops) => {
    row(PRODUCT_A).deletedAt = null;
    return saved(ops);
  };
  assert.equal((await purge(PRODUCT_A)).status, 404);
  assert.ok(row(PRODUCT_A));
  assert.equal(reviews.length, 1);
});

test('an admin session cannot trash or purge through the seller route', async () => {
  assert.equal((await trash(PRODUCT_A, { token: adminToken })).status, 403);
  assert.equal((await purge(PRODUCT_A, { token: adminToken })).status, 403);
});

/* ----------------------------------------------- retention ----------------------------------------------- */

const DAY = 24 * 60 * 60 * 1000;
const RETENTION_NOW = new Date('2027-06-01T00:00:00.000Z');
const daysAgo = (days: number): Date => new Date(RETENTION_NOW.getTime() - days * DAY);

test('retention purges only what has been in trash for more than 365 days', async () => {
  row(PRODUCT_A).deletedAt = daysAgo(366);
  row(PRODUCT_B).deletedAt = daysAgo(365);
  row(SIZED_A).deletedAt = daysAgo(10);
  setReviews([{ _id: 'r1', product: PRODUCT_A, store: STORE_A, rating: 4, body: 'Soft', createdAt: new Date(NOW) }]);

  const seen: unknown[] = [];
  const result = await purgeExpiredProducts(RETENTION_NOW, { beforePurge: async (item) => void seen.push(item._id) });

  assert.deepEqual(result, { purged: 1, failed: 0, more: false });
  assert.deepEqual(seen, [PRODUCT_A], 'the email hook is told first');
  assert.deepEqual(products.map((candidate) => candidate._id).sort(), [DEMO_A, PRODUCT_B, SIZED_A].sort());
  assert.equal(archived.length, 1);
  assert.equal(reviews.length, 0);
});

test('retention keeps a taken-down product and an admin-deleted one for good, and still purges an ordinary one (D-058)', async () => {
  row(PRODUCT_A).deletedAt = daysAgo(400);
  row(PRODUCT_A).moderation = { state: 'takedown', reason: 'Counterfeit', takenDownBy: 'op-1', takenDownAt: daysAgo(401) };
  row(PRODUCT_B).deletedAt = daysAgo(400);
  row(PRODUCT_B).deletedBy = { user: 'op-1', role: 'admin', reason: 'Policy', wasPublished: true };
  row(SIZED_A).deletedAt = daysAgo(366);
  row(SIZED_A).deletedBy = { user: SELLER_A, role: 'seller' };

  const seen: unknown[] = [];
  const result = await purgeExpiredProducts(RETENTION_NOW, { beforePurge: async (item) => void seen.push(item._id) });

  assert.deepEqual(result, { purged: 1, failed: 0, more: false });
  assert.deepEqual(seen, [SIZED_A], 'the kept ones never reach the purge or the email hook');
  assert.ok(row(PRODUCT_A), 'taken down: kept');
  assert.ok(row(PRODUCT_B), 'deleted by an admin: kept');
  assert.equal(products.some((candidate) => candidate._id === SIZED_A), false, 'ordinary expired product: purged');
});

test('retention arithmetic: the cutoff, and the days a seller is told', () => {
  assert.equal(retentionCutoff(RETENTION_NOW).getTime(), daysAgo(365).getTime());
  assert.equal(trashDaysLeft(daysAgo(0), RETENTION_NOW), 365);
  assert.equal(trashDaysLeft(daysAgo(364.5), RETENTION_NOW), 1);
  assert.equal(trashDaysLeft(daysAgo(400), RETENTION_NOW), 0);
});

test('one product that fails to purge does not stop the others', async () => {
  row(PRODUCT_A).deletedAt = daysAgo(400);
  row(SIZED_A).deletedAt = daysAgo(400);
  const logged = console.error;
  console.error = () => {};
  try {
    const result = await purgeExpiredProducts(RETENTION_NOW, {
      beforePurge: async (item) => {
        if (item._id as unknown as string === PRODUCT_A) throw new Error('mail is down');
      },
    });
    assert.deepEqual(result, { purged: 1, failed: 1, more: false });
    assert.ok(row(PRODUCT_A));
  } finally {
    console.error = logged;
  }
});

test('the retention route is closed without its secret, and system is the only actor it runs as', async () => {
  const call = (secret?: string): Promise<Response> =>
    retentionPOST(new NextRequest('http://seller.test/api/internal/retention', { method: 'POST', headers: secret ? { 'x-retention-secret': secret } : {} }));

  delete process.env.RETENTION_CRON_SECRET;
  assert.equal((await call('anything')).status, 503);

  process.env.RETENTION_CRON_SECRET = 'a-long-shared-secret';
  assert.equal((await call()).status, 401);
  assert.equal((await call('wrong')).status, 401);

  row(PRODUCT_A).deletedAt = new Date(Date.now() - 400 * DAY);
  const res = await call('a-long-shared-secret');
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as { purged: number }).purged, 1);
  delete process.env.RETENTION_CRON_SECRET;

  assert.doesNotThrow(() => assertCan('system', 'delete', 'productLifecycle'));
});
