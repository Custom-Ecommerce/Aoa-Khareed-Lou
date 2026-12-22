import "server-only";
// S12-B7: the first read of a page, made on the server for the document the browser asked for, so the page arrives with its figures and lists
// instead of drawing an empty shape and asking for them. It is handed to the same cache entry the page reads through (a `seed`, see use-dashboard-fetch.ts).
//
// Only for the document itself. When the browser moves to a page inside the portal (an RSC request) nothing is read here: the page asks the cache,
// which is what saves the backend its repeated reads. A read that fails is null, and the page then reads for itself exactly as before.
import { headers } from "next/headers";
import type { ServerRead } from "@markaz/web-query/react";
import { readHome, type HomeData } from "@/lib/home-data";

const PAYLOAD_API_URL = (process.env.SELLER_BACKEND_API_URL || "http://localhost:4001").replace(/\/$/, "");

/**
 * True for the request that asks for the document: the browser says so itself (`Sec-Fetch-Dest: document`), which it does for an address typed, a link
 * to another site, a reload or a new tab. A move between pages of the portal is a fetch (`empty`), and so is anything that does not say what it is for
 * (a script, a crawler): those get no seed, and the page reads for itself through the cache.
 */
export async function isDocumentRequest(): Promise<boolean> {
  const sent = await headers();
  return sent.get("sec-fetch-dest") === "document" && !sent.get("next-router-state-tree");
}

/** One authenticated read of the backend at the address the portal's own API route would use (`/api/dashboard/x` is `/api/x`). Null when it cannot be had. */
export async function seedFromApi<T>(token: string, storeId: string, apiUrl: string): Promise<ServerRead<T> | null> {
  if (!(await isDocumentRequest())) return null;
  try {
    const res = await fetch(`${PAYLOAD_API_URL}${apiUrl.replace("/api/dashboard/", "/api/")}`, {
      headers: { Authorization: `JWT ${token}`, "x-store-id": storeId },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return { data: (await res.json()) as T, readAt: Date.now() };
  } catch {
    return null;
  }
}

/** Everything Home shows, as /api/dashboard/home would answer it. */
export async function seedHome(token: string, storeId: string, role: string, live: boolean): Promise<ServerRead<HomeData> | null> {
  if (!(await isDocumentRequest())) return null;
  try {
    return { data: await readHome(token, storeId, role, live), readAt: Date.now() };
  } catch {
    return null;
  }
}
