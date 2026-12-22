import { NextRequest, NextResponse } from "next/server";
import { storeRoleOf } from "@/lib/dashboard-auth";
import { readHome } from "@/lib/home-data";
import { resolveDashboardAuth, stampSession } from "@/lib/proxy";

/**
 * GET /api/dashboard/home?live=0|1: everything the seller's Home shows for the active store, in one request. The store is the verified one of the
 * session and the role decides what is read; `live` only says whether there is a setup card to read (the backend authorises every read).
 */
export async function GET(req: NextRequest) {
  const { auth, errorResponse } = await resolveDashboardAuth(req, "dashboard", { storeScope: "required" });
  if (errorResponse) return stampSession(errorResponse, req, auth);
  const storeId = auth.storeId as string;
  const role = (auth.user && storeRoleOf(auth.user, storeId)) || "none";
  const data = await readHome(auth.token as string, storeId, role, req.nextUrl.searchParams.get("live") !== "0");
  return stampSession(NextResponse.json(data, { headers: { "cache-control": "private, no-store" } }), req, auth);
}
