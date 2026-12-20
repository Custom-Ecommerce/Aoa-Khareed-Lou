"use client";

import { useEffect, useId, useMemo } from "react";
import type { QueryKind } from "@markaz/web-query";
import { useScopedQuery } from "@markaz/web-query/react";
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

/**
 * Loads data and tracks loading and error. The previous data stays on screen while the next page loads, a stale
 * answer from an earlier request is dropped, and refetch() reloads without changing the inputs.
 *
 * Without `cache` the answer belongs to this one screen and is read again every time it opens. With it, screens that
 * give the same `name` and `deps` share the answer for as long as `kind` allows (packages/web-query/src/stale.ts).
 */
export function useAdminFetch<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  cache?: { kind: QueryKind; name: string },
): AdminFetchState<T> {
  const own = useId();
  const query = useScopedQuery<T>(cache?.kind ?? "other", [cache?.name ?? own, ...deps], fetcher);
  const expired = query.error instanceof ApiError && query.error.status === 401;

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
