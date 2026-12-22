'use client';

/**
 * The React side. Both portals import TanStack Query only from here, so there is exactly one copy of its context.
 *
 * D-122: the React context carries the session, the store and the role. It is not a cache; the cache is the query client.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QueryClientContext, QueryClientProvider, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { createWebQueryClient } from './client';
import { connectTabs, dropAfterWrite, type Tabs } from './invalidate';
import { queryKey, scopeKey, type KeyScope } from './keys';
import { isSessionChanged } from './session-check';
import { isTooOld, seedUpdatedAt, timesFor, type QueryKind } from './stale';

export { useQueryClient };

/**
 * True once the document has been hydrated and a screen opened after that. A page's own first render uses the server's answer as fresh
 * from now (it was read for this very document, and a slow phone may take a while to start); a copy of that page's payload that the
 * browser replays later (the back button) must not: it keeps the age the server gave it.
 */
let documentHydrated = false;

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
  /** Connected once mounted. */
  tabs: { current: Tabs | null };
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
 * One cache per signed-in user, store and role. When any of them changes the screens below are mounted again with an empty
 * one, and the old cache is cleared. It is also cleared when the provider goes away (leaving the store, signing out).
 */
export function QueryProvider({ scope, session, children }: { scope: KeyScope; session: Session; children: ReactNode }) {
  const identity = [...scopeKey(scope), session.role].join(':');
  const [held, setHeld] = useState(() => ({ identity, client: createWebQueryClient() }));
  if (held.identity !== identity) setHeld({ identity, client: createWebQueryClient() });

  const inUse = useRef(new Set<QueryClient>());
  useEffect(() => {
    // After the first commit: the screens of this document have taken their first render.
    documentHydrated = true;
    const clients = inUse.current;
    const { client } = held;
    clients.add(client);
    return () => {
      clients.delete(client);
      // After the current task: React's development double-mount takes the client straight back, and it must keep its data.
      setTimeout(() => {
        if (!clients.has(client)) client.clear();
      }, 0);
    };
  }, [held]);

  return (
    <QueryClientProvider client={held.client} key={held.identity}>
      <Connected client={held.client} scope={scope} session={session}>
        {children}
      </Connected>
    </QueryClientProvider>
  );
}

function Connected({ client, scope, session, children }: { client: QueryClient; scope: KeyScope; session: Session; children: ReactNode }) {
  const tabs = useRef<Tabs | null>(null);
  const identity = scopeKey(scope).join(':');
  useEffect(() => {
    const connected = connectTabs(client, scope, () => {
      // Signed out in another tab: this one is signed out too, so it leaves for the sign-in page (both portals use /login).
      if (typeof window !== 'undefined') window.location.assign('/login');
    });
    tabs.current = connected;
    return () => {
      tabs.current = null;
      connected.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, identity]);
  const value = useMemo(() => ({ scope, session, tabs }), [scope, session]);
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
    current.tabs.current?.announce();
  }, [client]);
}

/** Call once the sign-out has succeeded: clears this cache and tells the other tabs to clear theirs. */
export function useSignedOut(): () => void {
  const scoped = useContext(ScopedContext);
  const client = useContext(QueryClientContext);
  return useCallback(() => {
    client?.clear();
    scoped?.tabs.current?.signedOut();
  }, [client, scoped]);
}

/**
 * Hand every answer's session header to this. When it names another user or role than the cache was filled for, the cache is
 * cleared and `onChanged` runs (re-read the server layout, which replaces the provider). Stable across renders; one call of
 * `onChanged` per new header value, so a layout that does not catch up cannot make a loop.
 */
export function useSessionCheck(onChanged: () => void): (header: string | null | undefined) => void {
  const scoped = useContext(ScopedContext);
  const client = useContext(QueryClientContext);
  const latest = useRef({ scoped, onChanged });
  latest.current = { scoped, onChanged };
  const handled = useRef<string | null>(null);
  return useCallback(
    (header) => {
      const { scoped: current, onChanged: changed } = latest.current;
      if (!current || !client || handled.current === header) return;
      const who = current.scope.app === 'seller' ? current.scope.userId : current.scope.adminId;
      if (!isSessionChanged(header, who, current.session.role)) return;
      handled.current = header ?? null;
      client.clear();
      changed();
    },
    [client],
  );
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

/** An answer the server already read for this very request (S12-B7), handed to the first render so the page does not start empty. */
export interface ServerRead<T> {
  data: T;
  /** When the server read it (ms since 1970). */
  readAt: number;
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
  /** Reads again; resolves once the answer (or the failure) is in. */
  refetch: () => Promise<void>;
}

/** One read of the current scope's data, kept for the time its kind allows (stale.ts). */
export function useScopedQuery<T>(
  kind: QueryKind,
  parts: readonly unknown[],
  read: (signal: AbortSignal) => Promise<T>,
  options: { enabled?: boolean; refreshOnFocus?: boolean; seed?: ServerRead<T> | null } = {},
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
    // Used only when the cache has no entry for this key yet; an entry that is already there always wins.
    initialData: options.seed ? options.seed.data : undefined,
    initialDataUpdatedAt: options.seed ? seedUpdatedAt(options.seed.readAt, Date.now(), documentHydrated) : undefined,
    staleTime,
    gcTime,
    // Only for plain lists: a screen with a form or typed input is never read again behind the person's back.
    refetchOnWindowFocus: options.refreshOnFocus ? 'always' : false,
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
  const refetch = useCallback(async () => void (await refetchQuery()), [refetchQuery]);

  return {
    data,
    missing: !answered || hidden,
    fetching: query.isFetching,
    error: query.isFetching ? null : query.error,
    errorUpdatedAt: query.errorUpdatedAt,
    refetch,
  };
}
