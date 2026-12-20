import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryObserver } from '@tanstack/react-query';

import { createWebQueryClient, shouldRetry } from './client';
import { connectTabs, dropAfterWrite, invalidateKinds } from './invalidate';
import { queryKey, scopeKey, type KeyScope } from './keys';
import { isTooOld, KIND_CLASS, STALE_CLASSES, timesFor } from './stale';

const seller: KeyScope = { app: 'seller', userId: 'u1', storeId: 's1' };
const otherStore: KeyScope = { app: 'seller', userId: 'u1', storeId: 's2' };
const otherUser: KeyScope = { app: 'seller', userId: 'u2', storeId: 's1' };
const admin: KeyScope = { app: 'admin', adminId: 'a1', level: 'owner' };

test('a key starts with the app, the user and the store (admin: id and level), then the kind', () => {
  assert.deepEqual(queryKey(seller, 'orders', 1).slice(0, 4), ['seller', 'u1', 's1', 'orders']);
  assert.deepEqual(queryKey(admin, 'stores', 1).slice(0, 4), ['admin', 'a1', 'owner', 'stores']);
});

test('two stores, two users and two levels never share a key', () => {
  const keys = [seller, otherStore, otherUser, admin, { app: 'admin', adminId: 'a1', level: 'support' } as const].map((scope) =>
    JSON.stringify(queryKey(scope, 'orders', '/api/orders')),
  );
  assert.equal(new Set(keys).size, keys.length);
});

test('search text, phone numbers and emails never appear in a key; the same input gives the same key', () => {
  const url = '/api/customers/%2B923001234567?q=someone@example.test';
  const key = JSON.stringify(queryKey(seller, 'customers', url));
  assert.ok(!key.includes('923001234567') && !key.includes('someone'));
  assert.equal(JSON.stringify(queryKey(seller, 'customers', url)), key);
  assert.notEqual(JSON.stringify(queryKey(seller, 'customers', url + '&page=2')), key);
});

test('money and stock are kept for seconds at most and are strict; settings are kept longest', () => {
  for (const kind of ['inventory', 'orderDetail', 'productDetail', 'orders', 'products', 'earnings', 'commission', 'payouts', 'discounts', 'analytics'] as const) {
    assert.ok(timesFor(kind).staleTime <= 10_000 && timesFor(kind).strict, kind);
    assert.equal(timesFor(kind).gcTime, timesFor(kind).staleTime, kind);
  }
  assert.ok(timesFor('settings').staleTime > timesFor('customers').staleTime);
  assert.equal(KIND_CLASS.other, 'live');
  for (const name of Object.values(KIND_CLASS)) assert.ok(name in STALE_CLASSES);
});

test('a strict answer already too old when the screen opened is hidden until a new one arrives', () => {
  const old = { data: 1, dataUpdatedAt: 1_000, isFetchedAfterMount: false, isError: false };
  assert.equal(isTooOld('orders', old, 60_000), true);
  assert.equal(isTooOld('orders', old, 5_000), false, 'fresh when opened');
  assert.equal(isTooOld('orders', { ...old, isFetchedAfterMount: true }, 60_000), false, 'read again');
  assert.equal(isTooOld('orders', { ...old, isFetchedAfterMount: true, isError: true }, 60_000), true, 'the re-read failed');
  assert.equal(isTooOld('customers', old, 60_000), false, 'not money or stock');
  assert.equal(isTooOld('orders', { ...old, data: undefined }, 60_000), false);
});

test('an answer below 500 is final; a server error or no answer is tried twice more', () => {
  for (const status of [200, 400, 401, 403, 404, 409, 429]) assert.equal(shouldRetry(0, { status }), false, String(status));
  for (const error of [{ status: 500 }, { status: 502 }, { status: 0 }, new TypeError('offline')]) {
    assert.equal(shouldRetry(0, error), true);
    assert.equal(shouldRetry(1, error), true);
    assert.equal(shouldRetry(2, error), false);
  }
});

test('the client retries no write, pauses nothing while offline and never reads again by itself', () => {
  const options = createWebQueryClient().getDefaultOptions();
  assert.equal(options.mutations?.retry, false);
  assert.equal(options.queries?.networkMode, 'always');
  assert.equal(options.queries?.refetchOnWindowFocus, false);
  assert.equal(options.queries?.refetchOnReconnect, false);
});

/** A client holding one answer on screen (watched) and one no screen is using (idle), plus one of another store. */
function filled() {
  const client = createWebQueryClient();
  // Kept long enough that only the code under test can remove an answer (the client's own default throws idle ones away at once).
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, gcTime: 60_000 } });
  let reads = 0;
  const watched = queryKey(seller, 'categories', 'on screen');
  const idle = queryKey(seller, 'inventory', 'left');
  const elsewhere = queryKey(otherStore, 'inventory', 'left');
  client.setQueryData(watched, 'a');
  client.setQueryData(idle, 'b');
  client.setQueryData(elsewhere, 'c');
  const stop = new QueryObserver(client, {
    queryKey: watched,
    queryFn: async () => `read ${(reads += 1)}`,
    staleTime: 60_000,
    gcTime: 60_000,
  }).subscribe(() => {});
  return { client, watched, idle, elsewhere, reads: () => reads, done: () => (stop(), client.clear()) };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 30));

test('after a write on this screen, idle answers are gone and the rest are stale; nothing is read twice', async () => {
  const cache = filled();
  dropAfterWrite(cache.client, seller);
  await tick();
  assert.equal(cache.client.getQueryData(cache.idle), undefined);
  assert.equal(cache.client.getQueryState(cache.watched)?.isInvalidated, true);
  assert.equal(cache.reads(), 0);
  assert.equal(cache.client.getQueryData(cache.elsewhere), 'c', 'another store is untouched');
  cache.done();
});

test('invalidating a kind leaves the other kinds alone', async () => {
  const cache = filled();
  invalidateKinds(cache.client, seller, ['inventory']);
  await tick();
  assert.equal(cache.client.getQueryData(cache.idle), undefined);
  assert.equal(cache.reads(), 0);
  invalidateKinds(cache.client, seller, ['categories']);
  await tick();
  assert.equal(cache.reads(), 1);
  cache.done();
});

test('tabs of the same user and store hear each other; another store does not', async () => {
  const cache = filled();
  const writer = connectTabs(createWebQueryClient(), seller);
  const stranger = connectTabs(createWebQueryClient(), otherStore);
  const reader = connectTabs(cache.client, seller);
  stranger.announce();
  await tick();
  assert.equal(cache.client.getQueryData(cache.idle), 'b');
  writer.announce();
  await tick();
  assert.equal(cache.client.getQueryData(cache.idle), undefined);
  assert.equal(cache.client.getQueryState(cache.watched)?.isInvalidated, true);
  assert.equal(cache.reads(), 0, 'what is on screen is left alone');
  assert.deepEqual(scopeKey(seller), ['seller', 'u1', 's1']);
  writer.close();
  stranger.close();
  reader.close();
  cache.done();
});
