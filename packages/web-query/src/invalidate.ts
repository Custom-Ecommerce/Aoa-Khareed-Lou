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

const SIGNED_OUT = 'signed-out';
const SIGNED_IN = 'signed-in:';

/** For a sign-out on a screen with no cache of its own (accept-invite): tells every tab of this browser to forget. */
export function announceSignedOut(): void {
  post(SIGNED_OUT);
}

/**
 * For the sign-in and sign-up forms: the new session replaced the old cookie for every tab of this browser. A tab that holds another
 * account's cache must forget it at once, not on its next request. A tab of the same account is left alone (it may hold a half-typed
 * form after an expired session). An answer with no id tells every tab.
 */
export function announceSignedIn(userId: unknown): void {
  post(typeof userId === 'string' && userId !== '' ? SIGNED_IN + userId : SIGNED_OUT);
}

function post(message: string): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(message);
  channel.close();
}

export interface Tabs {
  /** Something was written in this scope. */
  announce: () => void;
  /** The person signed out: every tab of this browser must forget what it holds. */
  signedOut: () => void;
  close: () => void;
}

/**
 * A write in one tab drops the cache of the others of the same scope. What a tab already shows is left alone (it may hold a
 * half-typed form); anything it opens next is read again. A sign-out clears every tab's cache, whatever its store, and then
 * calls `onSignedOut`; so does a sign-in as someone else. Messages carry only the scope's ids, never data. Where BroadcastChannel is missing this does nothing.
 */
export function connectTabs(client: QueryClient, scope: KeyScope, onSignedOut: () => void = () => {}): Tabs {
  if (typeof BroadcastChannel === 'undefined') return { announce: () => {}, signedOut: () => {}, close: () => {} };
  const channel = new BroadcastChannel(CHANNEL);
  const mine = scopeKey(scope).join(':');
  const me = SIGNED_IN + (scope.app === 'seller' ? scope.userId : scope.adminId);
  channel.onmessage = (event: MessageEvent) => {
    const message: unknown = event.data;
    if (message === SIGNED_OUT || (typeof message === 'string' && message.startsWith(SIGNED_IN) && message !== me)) {
      client.clear();
      onSignedOut();
    } else if (message === mine) dropAfterWrite(client, scope);
  };
  return {
    announce: () => channel.postMessage(mine),
    signedOut: () => channel.postMessage(SIGNED_OUT),
    close: () => channel.close(),
  };
}
