import type { QueryClient } from '@tanstack/react-query';

import { kindKey, scopeKey, type KeyScope } from './keys';
import type { QueryKind } from './stale';

function drop(client: QueryClient, queryKey: readonly unknown[], refetchType: 'active' | 'none'): void {
  // Answers no screen is using are thrown away, so the next visit cannot show a figure from before the write.
  client.removeQueries({ queryKey, type: 'inactive' });
  void client.invalidateQueries({ queryKey, refetchType });
}

/**
 * After any write made on this screen: every cached answer of this scope is out of date. No list of affected kinds to forget.
 * The screen that wrote reloads itself (its own refetch), so nothing is asked twice here.
 */
export function dropAfterWrite(client: QueryClient, scope: KeyScope): void {
  drop(client, scopeKey(scope), 'none');
}

/** For a write that did not go through the shared transport: name what it changed. */
export function invalidateKinds(client: QueryClient, scope: KeyScope, kinds: readonly QueryKind[]): void {
  for (const kind of kinds) drop(client, kindKey(scope, kind), 'active');
}

const CHANNEL = 'mz-web-query';

/**
 * A write in one tab drops the cache of the others too. What a tab already shows is left alone (it may hold a half-typed
 * form); anything it opens next is read again. The message carries only the scope's ids, never data.
 * Where BroadcastChannel is missing this does nothing.
 */
export function connectTabs(client: QueryClient, scope: KeyScope): { announce: () => void; close: () => void } {
  if (typeof BroadcastChannel === 'undefined') return { announce: () => {}, close: () => {} };
  const channel = new BroadcastChannel(CHANNEL);
  const mine = scopeKey(scope).join(':');
  channel.onmessage = (event: MessageEvent) => {
    if (event.data === mine) dropAfterWrite(client, scope);
  };
  return { announce: () => channel.postMessage(mine), close: () => channel.close() };
}
