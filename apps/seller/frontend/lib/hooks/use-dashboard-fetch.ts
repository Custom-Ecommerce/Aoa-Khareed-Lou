"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { QueryKind } from "@markaz/web-query";
import { useQueryClient, useScopedQuery, type ServerRead } from "@markaz/web-query/react";
import { SESSION_HEADER } from "@markaz/web-query/session-check";

import { useActiveStoreId } from "@/lib/dashboard-context";
import { DashboardApiError, ERROR_CODES, type ErrorCode } from "@/lib/error-codes";
import { useSessionWatch } from "@/lib/hooks/use-session-watch";
import { loginClearHref } from "@/lib/return-path";

/**
 * Where each §6.8 code sends the user. `/stores` is the workspace portal and
 * `/` the resolver (Phase 6B). A redirect to the page we are already on is
 * suppressed (see `maybeRedirect`) and the error is shown inline instead.
 */
export const DASHBOARD_ROUTES = {
  stores: "/stores",
  root: "/",
} as const;

interface FetchResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  /** The §6.8 code (or upstream code) of the last failure; `null` when none. */
  errorCode: ErrorCode | string | null;
  /** True for BACKEND_OFFLINE — show an offline state with `refetch` as the retry. */
  offline: boolean;
  /** The HTTP status of the last failure (0: the portal could not be reached); `null` when none. */
  errorStatus: number | null;
  /** True while a read is under way, also a re-read of what is already on screen. */
  fetching: boolean;
  refetch: () => Promise<void>;
}

export interface StoreQueryOptions<T = unknown> {
  /** Read again when the tab gets the focus. For plain lists only: never for a screen with a form, editor or typed input. */
  refreshOnFocus?: boolean;
  /** For a side panel the page works without: a refused read is not a reason to leave the page. An expired session still is. */
  quiet?: boolean;
  /** What the server already read for this very request (lib/server-seed.ts): the first render shows it instead of starting empty. */
  seed?: ServerRead<T> | null;
}

const DEFAULT_ERROR = "An error occurred";

/** Default messages for codes where a hard-coded fallback is better than a bare status. */
function messageFor(status: number, code: string | null, serverMessage?: string): string {
  if (serverMessage) return serverMessage;
  switch (code) {
    case ERROR_CODES.BACKEND_OFFLINE: return "Could not reach the backend. Please try again.";
    case ERROR_CODES.STORE_FORBIDDEN: return "You do not have access to this store.";
    case ERROR_CODES.UNAUTHENTICATED: return "Your session has expired. Please sign in again.";
    default: return `Request failed with status ${status}`;
  }
}

/** Reads `{ error, code, details }` from a failed response into a typed error. */
async function toApiError(res: Response): Promise<DashboardApiError> {
  let serverMessage: string | undefined;
  let code: string | null = null;
  let details: unknown;
  try {
    const body: unknown = await res.json();
    if (typeof body === "object" && body !== null) {
      const rec = body as Record<string, unknown>;
      if (typeof rec.error === "string") serverMessage = rec.error;
      else if (typeof rec.message === "string") serverMessage = rec.message;
      if (typeof rec.code === "string") code = rec.code;
      details = rec.details;
    }
  } catch {
    /* non-JSON error body */
  }
  // Infer when the body carried no code (e.g. an HTML 502 from a proxy in front).
  if (!code) {
    if (res.status === 401) code = ERROR_CODES.UNAUTHENTICATED;
    else if (res.status === 502 || res.status === 503 || res.status === 504) code = ERROR_CODES.BACKEND_OFFLINE;
  }
  return new DashboardApiError(messageFor(res.status, code, serverMessage), res.status, code, details);
}

/** One `GET` of the dashboard API for the active store. Every failure is a `DashboardApiError`, except an abort. */
async function readDashboard<T>(url: string, storeId: string, signal: AbortSignal, seen: (header: string | null | undefined) => void): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { "x-store-id": storeId }, signal });
  } catch (err) {
    if (signal.aborted) throw err;
    // fetch() itself rejected → the browser could not reach the Next server.
    // The browser's own words ("Failed to fetch") mean nothing to a seller.
    throw new DashboardApiError("Could not reach the server. Please try again.", 0, ERROR_CODES.BACKEND_OFFLINE, undefined);
  }
  seen(res.headers?.get(SESSION_HEADER));
  if (!res.ok) throw await toApiError(res);
  const json: unknown = await res.json();
  if (json && typeof json === "object" && "error" in json && json.error) {
    const body = json as { error: unknown; code?: unknown; details?: unknown };
    throw new DashboardApiError(String(body.error), 200, typeof body.code === "string" ? body.code : null, body.details);
  }
  return json as T;
}

/**
 * `GET url` against the dashboard API with the active store injected, cached for as long as `kind` allows
 * (packages/web-query/src/stale.ts).
 *
 * - Sends `x-store-id` (from `DashboardContext`) on every request.
 * - The cache belongs to one user and store (`QueryProvider` in the store layout), so a switch can never show another store's data.
 * - Maps the §6.8 error codes:
 *     UNAUTHENTICATED (401)                  → cache cleared, full navigation to /login?clear=1
 *     STORE_FORBIDDEN (403)                  → /stores
 *     STORE_CONTEXT_REQUIRED (400)           → "/" resolver
 *     STORE_PENDING | SUSPENDED | ARCHIVED   → `errorCode` set (banner state), server message shown
 *     BACKEND_OFFLINE (502)                  → `offline: true`, retry via `refetch`
 *     STORE_MISMATCH (400)                   → logged as a bug, message shown
 *     anything else                          → the server's own message
 */
export function useStoreQuery<T>(kind: QueryKind, url: string, options: StoreQueryOptions<T> = {}): FetchResult<T> {
  const router = useRouter();
  const storeId = useActiveStoreId();
  const queryClient = useQueryClient();
  const seen = useSessionWatch();
  const query = useScopedQuery<T>(kind, [url], (signal) => readDashboard<T>(url, storeId, signal, seen), {
    enabled: url !== "",
    refreshOnFocus: options.refreshOnFocus,
    seed: options.seed,
  });

  const failure = query.error instanceof DashboardApiError ? query.error : null;
  const error = query.error ? (query.error instanceof Error && query.error.message) || DEFAULT_ERROR : null;
  const errorCode = failure?.code ?? null;

  useEffect(() => {
    if (!errorCode || (options.quiet && errorCode !== ERROR_CODES.UNAUTHENTICATED)) return;
    const redirect = (target: string, hard = false) => {
      // Never redirect to the page we're already on (defensive: avoids a loop).
      if (window.location.pathname === target.split("?")[0]) return;
      if (hard) window.location.assign(target);
      else router.push(target);
    };
    switch (errorCode) {
      case ERROR_CODES.UNAUTHENTICATED:
        queryClient.clear();
        // Hard navigation: `?clear=1` makes the middleware drop the stale cookie.
        redirect(loginClearHref(window.location.pathname + window.location.search), true);
        break;
      case ERROR_CODES.STORE_FORBIDDEN:
        redirect(DASHBOARD_ROUTES.stores);
        break;
      case ERROR_CODES.STORE_CONTEXT_REQUIRED:
        redirect(DASHBOARD_ROUTES.root);
        break;
      case ERROR_CODES.STORE_MISMATCH:
        console.error("[useStoreQuery] STORE_MISMATCH — client/store context out of sync", { url, storeId });
        break;
      default:
        // STORE_PENDING / STORE_SUSPENDED / STORE_ARCHIVED, BACKEND_OFFLINE and
        // everything else surface through `errorCode` + the server's message.
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorCode, query.errorUpdatedAt]);

  return {
    data: query.data,
    // As before: true only while there is nothing for this URL to show, not during a re-read of what is on screen.
    loading: url === "" || (query.missing && query.fetching),
    error,
    errorCode,
    errorStatus: failure?.status ?? null,
    fetching: query.fetching,
    offline: errorCode === ERROR_CODES.BACKEND_OFFLINE,
    refetch: query.refetch,
  };
}
