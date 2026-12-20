import { NextRequest } from "next/server";
import { proxyGet } from "@/lib/proxy";

/** GET /api/dashboard/orders?status&q&from&to&channel&confirmation&page&limit: the active store's order list, with the counts per status. */
export async function GET(req: NextRequest) {
  return proxyGet(req, "/api/orders", { auth: "dashboard", logScope: "[api/dashboard/orders]" });
}
