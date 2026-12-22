import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createElement, type FunctionComponent } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { focusManager, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { announceSignedIn, announceSignedOut, connectTabs } from './invalidate';
import { queryKey, type KeyScope } from './keys';
import { QueryProvider, useScopedQuery, useSessionCheck, useSignedOut, type Session } from './react';

// Gate V-05: nothing cached survives a sign-out, a store switch or a change of role.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const user = { id: 'u1', name: 'Seller', email: 's@example.test' };
const seller = (storeId: string): KeyScope => ({ app: 'seller', userId: 'u1', storeId });
const session = (storeId: string, role: string): Session => ({ user, store: { id: storeId, slug: storeId, status: 'active' }, role });

interface Seen {
  client: QueryClient;
  signedOut: () => void;
  check: (header: string | null) => void;
  changed: number;
}

/** Mounts the provider and hands back what a screen inside it can reach. */
async function mount(storeId: string, role: string) {
  const seen = { changed: 0 } as Seen;
  const Screen: FunctionComponent = () => {
    seen.client = useQueryClient();
    seen.signedOut = useSignedOut();
    seen.check = useSessionCheck(() => (seen.changed += 1));
    return null;
  };
  const tree = (store: string, as: string) => createElement(QueryProvider, { scope: seller(store), session: session(store, as), children: createElement(Screen) });
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(tree(storeId, role));
  });
  return {
    seen,
    change: (store: string, as: string) => act(async () => renderer.update(tree(store, as))),
    unmount: () => act(async () => renderer.unmount()),
  };
}

/** Puts something private in the cache, kept long enough that only a clear removes it. */
const fill = (client: QueryClient, storeId: string) => {
  const key = queryKey(seller(storeId), 'categories', 'x');
  client.setQueryDefaults(key, { gcTime: 60_000 });
  client.setQueryData(key, ['private']);
  assert.equal(held(client), 1);
};
const held = (client: QueryClient) => client.getQueryCache().getAll().length;
const tick = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 40))));

test('switching store clears the old cache and starts an empty one', async () => {
  const app = await mount('s1', 'owner');
  const first = app.seen.client;
  fill(first, 's1');
  await app.change('s2', 'manager');
  await tick();
  assert.equal(held(first), 0);
  assert.notEqual(app.seen.client, first);
  assert.equal(held(app.seen.client), 0);
  await app.unmount();
});

test('a new role in the same store clears the cache', async () => {
  const app = await mount('s1', 'manager');
  const first = app.seen.client;
  fill(first, 's1');
  await app.change('s1', 'support');
  await tick();
  assert.equal(held(first), 0);
  assert.notEqual(app.seen.client, first);
  await app.unmount();
});

test('an answer made for another role or account clears the cache at once, once per change', async () => {
  const app = await mount('s1', 'manager');
  fill(app.seen.client, 's1');
  await act(async () => app.seen.check('u1:manager'));
  assert.equal(held(app.seen.client), 1, 'the same person in the same role');
  await act(async () => app.seen.check('u1:support'));
  assert.equal(held(app.seen.client), 0);
  assert.equal(app.seen.changed, 1);
  await act(async () => app.seen.check('u1:support'));
  assert.equal(app.seen.changed, 1, 'no loop if the screen does not catch up');
  fill(app.seen.client, 's1');
  await act(async () => app.seen.check('u2:owner'));
  assert.equal(held(app.seen.client), 0);
  assert.equal(app.seen.changed, 2);
  await app.unmount();
});

test('leaving the store (the provider goes away) clears the cache', async () => {
  const app = await mount('s1', 'owner');
  const client = app.seen.client;
  fill(client, 's1');
  await app.unmount();
  await tick();
  assert.equal(held(client), 0);
});

test('sign-out clears this tab, and every other tab of the browser whatever its store', async () => {
  const here = await mount('s1', 'owner');
  const there = await mount('s2', 'manager');
  fill(here.seen.client, 's1');
  fill(there.seen.client, 's2');
  let told = 0;
  const bare = connectTabs(there.seen.client, seller('s9'), () => (told += 1));
  await act(async () => here.seen.signedOut());
  await tick();
  assert.equal(held(here.seen.client), 0);
  assert.equal(held(there.seen.client), 0);
  assert.equal(told, 1);
  // A screen without a cache of its own (accept-invite) can still tell the others.
  fill(there.seen.client, 's2');
  announceSignedOut();
  await tick();
  assert.equal(held(there.seen.client), 0);
  assert.equal(told, 2);
  bare.close();
  await here.unmount();
  await there.unmount();
});

test('a sign-in as someone else clears the other tabs at once; the same account keeps them', async () => {
  const tab = await mount('s1', 'owner');
  let told = 0;
  const bare = connectTabs(tab.seen.client, seller('s9'), () => (told += 1));
  fill(tab.seen.client, 's1');
  announceSignedIn('u1');
  await tick();
  assert.equal(held(tab.seen.client), 1, 'the same person signed in again: a half-typed form stays');
  assert.equal(told, 0);
  announceSignedIn('u2');
  await tick();
  assert.equal(held(tab.seen.client), 0);
  assert.equal(told, 1);
  // An answer that does not say who: nobody keeps anything.
  fill(tab.seen.client, 's1');
  announceSignedIn(undefined);
  await tick();
  assert.equal(held(tab.seen.client), 0);
  assert.equal(told, 2);
  bare.close();
  await tab.unmount();
});

/** How often a screen reads: once when it opens, and again on tab focus only if it asked for that. */
async function readsAfterTwoFocuses(refreshOnFocus: boolean | undefined): Promise<number> {
  let reads = 0;
  const Screen: FunctionComponent = () => {
    useScopedQuery('customers', ['focus'], async () => ++reads, { refreshOnFocus });
    return null;
  };
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(createElement(QueryProvider, { scope: seller('s1'), session: session('s1', 'owner'), children: createElement(Screen) }));
  });
  await tick();
  for (let i = 0; i < 2; i++) {
    await act(async () => focusManager.setFocused(false));
    await act(async () => focusManager.setFocused(true));
    await tick();
  }
  await act(async () => renderer.unmount());
  focusManager.setFocused(undefined);
  return reads;
}

test('tab focus reads a plain list again, and nothing else', async () => {
  assert.equal(await readsAfterTwoFocuses(undefined), 1);
  assert.equal(await readsAfterTwoFocuses(false), 1);
  assert.equal(await readsAfterTwoFocuses(true), 3);
});
