'use client';

/**
 * The React side. Both portals import TanStack Query only from here, so there is exactly one copy of its context.
 *
 * D-122: the React context carries the session, the store and the role. It is not a cache; the cache is the query client.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QueryClientContext, QueryClientProvider, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { createWebQueryClient } from './client';
import { connectTabs, dropAfterWrite } from './invalidate';
import { queryKey, scopeKey, type KeyScope } from './keys';
import { isTooOld, timesFor, type QueryKind } from './stale';

export { useQueryClient };

export interface Session {
  user: { id: string; name: string; email: string };
  /** The active store in the seller portal; null in the admin console. */
  store: { id: string; slug: string; status: string } | null;
  /** The role in that store, or the admin's level. */
  role: string;
}

interface Scoped {
  scope: KeyScope;
  session: Session;
  /** Set once mounted: tells the other tabs that something was written. */
  announce: { current: () => void };
}

const ScopedContext = createContext<Scoped | null>(null);

function useScoped(): Scoped {
  const scoped = useContext(ScopedContext);
  if (!scoped) throw new Error('This hook must be used inside QueryProvider');
  return scoped;
}

export function useSession(): Session {
  return useScoped().session;
}

/**
 * One cache per signed-in user, store and role. When any of them changes the old cache is cleared and the screens below are
 * mounted again with an empty one.
 */
export function QueryProvider({ scope, session, children }: { scope: KeyScope; session: Session; children: ReactNode }) {
  const identity = [...scopeKey(scope), session.role].join(':');
  const [held, setHeld] = useState(() => ({ identity, client: createWebQueryClient() }));
  if (held.identity !== identity) {
    held.client.clear();
    setHeld({ identity, client: createWebQueryClient() });
  }
  return (
    <QueryClientProvider client={held.client} key={held.identity}>
      <Tabs client={held.client} scope={scope} session={session}>
        {children}
      </Tabs>
    </QueryClientProvider>
  );
}

function Tabs({ client, scope, session, children }: { client: QueryClient; scope: KeyScope; session: Session; children: ReactNode }) {
  const announce = useRef<() => void>(() => {});
  const identity = scopeKey(scope).join(':');
  useEffect(() => {
    const tabs = connectTabs(client, scope);
    announce.current = tabs.announce;
    return () => {
      announce.current = () => {};
      tabs.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, identity]);
  const value = useMemo(() => ({ scope, session, announce }), [scope, session]);
  return <ScopedContext.Provider value={value}>{children}</ScopedContext.Provider>;
}

/**
 * Call after a write. Stable across renders. Does nothing outside a provider (a screen with no cache has nothing to drop).
 */
export function useAfterWrite(): () => void {
  const scoped = useContext(ScopedContext);
  const client = useContext(QueryClientContext);
  const latest = useRef(scoped);
  latest.current = scoped;
  return useCallback(() => {
    const current = latest.current;
    if (!current || !client) return;
    dropAfterWrite(client, current.scope);
    current.announce.current();
  }, [client]);
}

/** A refresh button: reads again everything this screen shows. */
export function useRefresh(): { refresh: () => void; isRefreshing: boolean } {
  const client = useQueryClient();
  const { scope } = useScoped();
  const [isRefreshing, setRefreshing] = useState(false);
  const refresh = useCallback(() => {
    setRefreshing(true);
    void client.refetchQueries({ queryKey: scopeKey(scope), type: 'active' }).finally(() => setRefreshing(false));
  }, [client, scope]);
  return { refresh, isRefreshing };
}

export interface ScopedQuery<T> {
  /** The answer; while a different page or filter is loading, the previous one; null when there is none or it is too old to show. */
  data: T | null;
  /** There is no answer for exactly this request on screen yet. */
  missing: boolean;
  fetching: boolean;
  /** The last failure; null while a new attempt is running. */
  error: unknown;
  errorUpdatedAt: number;
  refetch: () => void;
}

/** One read of the current scope's data, kept for the time its kind allows (stale.ts). */
export function useScopedQuery<T>(
  kind: QueryKind,
  parts: readonly unknown[],
  read: (signal: AbortSignal) => Promise<T>,
  options: { enabled?: boolean } = {},
): ScopedQuery<T> {
  const { scope } = useScoped();
  const key = queryKey(scope, kind, ...parts);
  const { staleTime, gcTime } = timesFor(kind);
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const value = await read(signal);
      // TanStack refuses `undefined` as an answer.
      return value === undefined ? (null as T) : value;
    },
    enabled: options.enabled ?? true,
    staleTime,
    gcTime,
  });

  const id = key.join(':');
  const opened = useRef<{ id: string; at: number } | null>(null);
  if (opened.current?.id !== id) opened.current = { id, at: Date.now() };
  const hidden = isTooOld(kind, query, opened.current.at);

  const previous = useRef<T | null>(null);
  const answered = query.data !== undefined;
  const data = answered ? (hidden ? null : (query.data as T)) : previous.current;
  if (answered) previous.current = data;

  const refetchQuery = query.refetch;
  const refetch = useCallback(() => void refetchQuery(), [refetchQuery]);

  return {
    data,
    missing: !answered || hidden,
    fetching: query.isFetching,
    error: query.isFetching ? null : query.error,
    errorUpdatedAt: query.errorUpdatedAt,
    refetch,
  };
}
