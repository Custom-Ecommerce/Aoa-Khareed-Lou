"use client";

import { useCallback } from "react";
import { useAfterWrite } from "@markaz/web-query/react";
import { SESSION_HEADER } from "@markaz/web-query/session-check";
import { useActiveStoreId } from "@/lib/dashboard-context";
import { useSessionWatch } from "@/lib/hooks/use-session-watch";

/**
 * `fetch` with the active store injected as `x-store-id` (Blueprint §6.4 step 2).
 *
 * For one-shot calls (mutations, uploads, downloads) that don't go through
 * `useDashboardFetch`. Without the header the proxy can only resolve a store
 * implicitly (single-store + `MULTISTORE_IMPLICIT_DEFAULT`) and otherwise
 * answers 400 `STORE_CONTEXT_REQUIRED`.
 *
 * Accepts the same arguments as `fetch`; an explicit `x-store-id` in `init`
 * wins. Safe with `FormData` bodies (no content-type is set here).
 *
 * Any call that is not a `GET` or `HEAD` is a write: once it has answered (or failed, since the server may still have
 * applied it) every cached read of this store is dropped, in this tab and the others.
 */
export function useStoreFetch(): (input: string, init?: RequestInit) => Promise<Response> {
  const storeId = useActiveStoreId();
  const wrote = useAfterWrite();
  const seen = useSessionWatch();
  return useCallback(
    (input: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (!headers.has("x-store-id")) headers.set("x-store-id", storeId);
      const request = fetch(input, { ...init, headers }).then((res) => {
        seen(res.headers?.get(SESSION_HEADER));
        return res;
      });
      const method = init?.method?.toUpperCase() ?? "GET";
      return method === "GET" || method === "HEAD" ? request : request.finally(wrote);
    },
    [storeId, wrote, seen],
  );
}
