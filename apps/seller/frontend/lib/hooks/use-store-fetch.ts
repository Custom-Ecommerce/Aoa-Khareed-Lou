"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { useAfterWrite } from "@markaz/web-query/react";
import { SESSION_HEADER } from "@markaz/web-query/session-check";
import { useActiveStoreId } from "@/lib/dashboard-context";
import { useSessionWatch } from "@/lib/hooks/use-session-watch";

/** BUG-S16-089: the page stays as it is, so nothing typed is lost; the seller signs in next to it and saves again. */
function offerSignIn(): void {
  toast.error("Sign in to save", {
    id: "session-ended",
    duration: Infinity,
    description: "What you typed here is kept. Sign in in the new tab, then come back and save again.",
    action: { label: "Sign in", onClick: () => window.open("/login?clear=1", "_blank", "noopener") },
  });
}

/**
 * `fetch` with the active store injected as `x-store-id` (Blueprint §6.4 step 2).
 *
 * For one-shot calls (mutations, uploads, downloads) that don't go through
 * `useStoreQuery`. Without the header the proxy can only resolve a store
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
      const method = init?.method?.toUpperCase() ?? "GET";
      const request = fetch(input, { ...init, headers }).then((res) => {
        seen(res.headers?.get(SESSION_HEADER));
        if (res.status === 401 && method !== "GET" && method !== "HEAD") offerSignIn();
        else if (res.ok) toast.dismiss("session-ended");
        return res;
      });
      return method === "GET" || method === "HEAD" ? request : request.finally(wrote);
    },
    [storeId, wrote, seen],
  );
}
