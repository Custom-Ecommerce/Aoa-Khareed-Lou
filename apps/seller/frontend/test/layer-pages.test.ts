import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { GET as homeGET } from '../app/api/dashboard/home/route';
import { GET as ordersGET } from '../app/api/dashboard/orders/route';
import { ordersApiUrl, ordersQuery, readOrderFilters } from '../lib/order-list-url';
import { productsApiUrl, readProductFilters } from '../lib/product-list-url';

// S12-B3: the lists and detail pages read through the cache layer. Which screens are read again on tab focus, and Home's one request.
const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split('/')), 'utf8').replace(/\r\n/g, '\n');
const STORE = 'app/(dashboard)/s/[storeId]';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

test('tab focus refresh is on for the three plain lists and for nothing else', () => {
  for (const list of ['components/dashboard/orders/OrdersList.tsx', 'components/dashboard/ProductsList.tsx', `${STORE}/customers/page.tsx`]) {
    assert.match(read(list), /refreshOnFocus: true/, list);
  }
  const others = [
    `${STORE}/orders/[id]/page.tsx`,
    // S13-B3: the parts moved out of the order page.
    'components/dashboard/orders/detail/AddNoteBox.tsx',
    'components/dashboard/orders/detail/CancelOrderDialog.tsx',
    'components/dashboard/orders/detail/CourierFields.tsx',
    'components/dashboard/orders/detail/DispatchDialog.tsx',
    'components/dashboard/orders/detail/EditTrackingDialog.tsx',
    'components/dashboard/orders/detail/MarkCollectedDialog.tsx',
    'components/dashboard/orders/detail/OrderTimeline.tsx',
    `${STORE}/customers/[key]/page.tsx`,
    `${STORE}/products/[id]/page.tsx`,
    `${STORE}/inventory/page.tsx`,
    'components/dashboard/ProductForm.tsx',
    'components/dashboard/home/HomeView.tsx',
    'components/dashboard/orders/CustomerWhatsappButton.tsx',
    'components/dashboard/orders/EarlierAddresses.tsx',
  ];
  for (const file of others) assert.doesNotMatch(read(file), /refreshOnFocus|refetchOnWindowFocus/, file);
});

test('no screen under POS asks for a focus refresh', () => {
  for (const file of ['components/pos/PosCounter.tsx', 'components/pos/ShiftScreens.tsx']) assert.doesNotMatch(read(file), /refreshOnFocus|useStoreQuery/, file);
});

test('the order list address keeps only what was asked for, and the list reads twenty at a time', () => {
  const filters = readOrderFilters({ status: 'nonsense', q: '  ali  ', from: '2026-01-02', to: 'soon', page: '3', channel: 'pos' });
  assert.equal(ordersQuery(filters), 'q=ali&from=2026-01-02&channel=pos&page=3');
  assert.equal(ordersApiUrl(filters), '/api/dashboard/orders?q=ali&from=2026-01-02&channel=pos&page=3&limit=20');
});

interface Asked {
  path: string;
}

/** Stubs the backend: the signed-in user has `role` in store s1. */
function backend(role: string, fail: (path: string) => boolean = () => false): Asked[] {
  const asked: Asked[] = [];
  const user = { id: 'u1', stores: role === 'owner' ? ['s1'] : [], storeAccess: [{ id: 's1', role }] };
  globalThis.fetch = (async (url: string | URL | Request) => {
    const path = new URL(String(url)).pathname + new URL(String(url)).search;
    if (path === '/api/users/me') return json(200, { user });
    asked.push({ path });
    if (fail(path)) return json(500, { error: 'boom' });
    return json(200, { totalDocs: 4, openCount: 2, docs: [], counts: { all: 7 }, unconfirmedCount: 1 });
  }) as typeof fetch;
  return asked;
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const get = (route: (req: NextRequest) => Promise<Response>, path: string, cookie = 'markaz-session=tok') =>
  route(new NextRequest(`http://seller.local${path}`, { headers: { cookie, 'x-store-id': 's1' } }));

test("Home answers in one request with the reads the owner may see, stamped with who asked", async () => {
  const asked = backend('owner');
  const res = await get(homeGET, '/api/dashboard/home?live=1');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-mz-session'), 'u1:owner');
  const data = (await res.json()) as { all: { counts: { all: number } }; lowStock: number; openCarts: number; readiness: unknown };
  assert.equal(data.all.counts.all, 7);
  assert.equal(data.lowStock, 4);
  assert.equal(data.openCarts, 2);
  assert.equal(data.readiness, null);
  assert.equal(asked.some((a) => a.path.includes('/readiness')), false, 'a live store has no setup card to read');
  assert.ok(asked.some((a) => a.path.includes('/plan-usage')));
});

test('a store that is not live also reads its readiness', async () => {
  const asked = backend('owner');
  await get(homeGET, '/api/dashboard/home?live=0');
  assert.ok(asked.some((a) => a.path === '/api/stores/s1/readiness'));
});

test("support is not asked money, stock or plan reads, and gets no figure for them", async () => {
  const asked = backend('support');
  const res = await get(homeGET, '/api/dashboard/home?live=1');
  const data = (await res.json()) as { sales: unknown; lowStock: unknown; plan: unknown };
  assert.deepEqual([data.sales, data.lowStock, data.plan], [null, null, null]);
  for (const part of ['status%22%3A%7B%22equals%22%3A%22delivered', 'stock=low', 'plan-usage']) {
    assert.equal(asked.some((a) => a.path.includes(part)), false, part);
  }
});

test('a read that fails is left out, never shown as zero', async () => {
  backend('owner', (path) => path.includes('stock=low'));
  const data = (await (await get(homeGET, '/api/dashboard/home?live=1')).json()) as { lowStock: unknown; products: unknown };
  assert.equal(data.lowStock, null);
  assert.equal(data.products, 4);
});

test('without a session nothing is read', async () => {
  const asked = backend('owner');
  assert.equal((await get(homeGET, '/api/dashboard/home?live=1', '')).status, 401);
  assert.equal((await get(ordersGET, '/api/dashboard/orders', '')).status, 401);
  assert.equal(asked.length, 0);
});

test('the order list route passes the filters on to the backend and keeps a refusal as it is', async () => {
  const asked = backend('owner');
  await get(ordersGET, '/api/dashboard/orders?status=pending&limit=20');
  assert.equal(asked[0]!.path, '/api/orders?status=pending&limit=20');
  backend('owner', () => true);
  assert.equal((await get(ordersGET, '/api/dashboard/orders')).status, 500);
});

// S12-B7: Home, Orders and Products are read on the server for the document itself and handed to the cache, so the first load is not an empty shape.
test('Home, Orders and Products are seeded on the server for the document, and the seed reaches the cache entry the screen reads', () => {
  const pages: Array<[string, RegExp, string, RegExp]> = [
    [`${STORE}/page.tsx`, /await seedHome\(/, 'components/dashboard/home/HomeView.tsx', /useStoreQuery<HomeData>\([^)]*\{ seed \}/],
    [`${STORE}/orders/page.tsx`, /await seedFromApi<DashboardOrderListResponse>\([^)]*ordersApiUrl\(filters\)/, 'components/dashboard/orders/OrdersList.tsx', /refreshOnFocus: true, seed/],
    [`${STORE}/products/page.tsx`, /await seedFromApi<ProductList>\([^)]*productsApiUrl\(filters\)/, 'components/dashboard/ProductsList.tsx', /refreshOnFocus: true, seed/],
  ];
  for (const [page, call, view, use] of pages) {
    assert.match(read(page), call, page);
    assert.match(read(page), /seed=\{seed\}/, page);
    assert.match(read(view), use, view);
  }
});

test('the server read is for the document only: moving between pages of the portal is answered by the cache', () => {
  const source = read('lib/server-seed.ts');
  assert.match(source, /sent\.get\("sec-fetch-dest"\) === "document" && !sent\.get\("next-router-state-tree"\)/);
  assert.equal((source.match(/if \(!\(await isDocumentRequest\(\)\)\) return null;/g) ?? []).length, 2, 'both readers stop at once for a page move');
  assert.match(source, /catch \{\n\s+return null;/, 'a failed read is null: the screen then reads for itself');
});

test('the product list reads twenty at a time at one address, shared by the screen and the server read', () => {
  const filters = readProductFilters({ q: 'lawn', status: 'draft', page: '2' });
  const url = productsApiUrl(filters);
  assert.match(url, /^\/api\/dashboard\/products\?/);
  const query = new URL(url, 'http://x').searchParams;
  assert.equal(query.get('limit'), '20');
  assert.equal(query.get('q'), 'lawn');
  assert.equal(query.get('status'), 'draft');
  assert.equal(query.get('page'), '2');
  assert.equal(url.replace('/api/dashboard/', '/api/').startsWith('/api/products?'), true, 'the backend address is the same query');
});
