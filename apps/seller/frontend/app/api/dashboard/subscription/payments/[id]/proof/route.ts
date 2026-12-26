import type { NextRequest } from "next/server";
import { apiError, proxyGet } from "@/lib/proxy";

/** GET /api/dashboard/subscription/payments/:id/proof (Sprint 17, D-144, decision 15): the screenshot the signed-in seller sent. The backend checks whose it is. */
export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-fA-F]{24}$/.test(id)) return apiError(404, "NOT_FOUND", "Payment not found");
  const res = await proxyGet(req, "/api/subscription/payments/" + id + "/proof", { auth: "token", logScope: "[api/dashboard/subscription]" });
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Content-Type-Options", "nosniff");
  return res;
}
