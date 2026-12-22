"use client";

import { useEffect, useId, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { QueryKind } from "@markaz/web-query";
import { useQueryClient, useScopedQuery } from "@markaz/web-query/react";
import { ApiError } from "@/lib/api/client";

export interface AdminFetchState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  refetch: () => void;
}

/** A session the backend no longer accepts sends the operator back to sign in. */
export function redirectIfExpired(error: unknown): boolean {
  if (error instanceof ApiError && error.status === 401 && typeof window !== "undefined") {
    window.location.assign("/login?reason=expired");
    return true;
  }
  return false;
}

/** When the console last re-read who the operator is after a refused answer (at most once in 30 seconds, so a page that is refused for good cannot loop). */
let lastLevelCheck = 0;

/**
 * Loads data and tracks loading and error. The previous data stays on screen while the next page loads, a stale
 * answer from an earlier request is dropped, and refetch() reloads without changing the inputs.
 *
 * Without `cache` the answer belongs to this one screen and is read again every time it opens. With it, screens that
 * give the same `name` and `deps` share the answer for as long as `kind` allows (packages/web-query/src/stale.ts).
 * `refreshOnFocus` is for plain lists only: a screen with a form or typed input must never be read again behind the person's back.
 */
export function useAdminFetch<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  cache?: { kind: QueryKind; name: string; refreshOnFocus?: boolean },
): AdminFetchState<T> {
  const own = useId();
  const query = useScopedQuery<T>(cache?.kind ?? "other", [cache?.name ?? own, ...deps], fetcher, { refreshOnFocus: cache?.refreshOnFocus === true });
  const expired = query.error instanceof ApiError && query.error.status === 401;
  const refused = query.error instanceof ApiError && query.error.status === 403;
  const router = useRouter();
  const client = useQueryClient();

  // A refused read can mean the operator's level was changed by someone else since this page was drawn. The cache is a view of what the
  // old level could see, so it is cleared and the layout reads the session again (new level, new capabilities, new cache).
  useEffect(() => {
    if (!refused || Date.now() - lastLevelCheck < 30_000) return;
    lastLevelCheck = Date.now();
    client.clear();
    router.refresh();
  }, [refused, query.errorUpdatedAt, client, router]);

  useEffect(() => {
    if (query.error) redirectIfExpired(query.error);
  }, [query.error, query.errorUpdatedAt]);

  const error = useMemo(() => {
    if (!query.error || expired) return null;
    return query.error instanceof ApiError ? query.error : new ApiError(0, "Something went wrong. Try again.");
  }, [query.error, expired]);

  // An expired session is on its way to the sign-in page: the screen keeps its loading state until then.
  return { data: query.data, error, loading: query.fetching || expired, refetch: query.refetch };
}
