import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isObjectId, proxyPicture } from "@/lib/proxy";

export const dynamic = "force-dynamic";

/** GET /api/subscription-payments/:id/proof (Sprint 17, D-144, decision 15): the picture the seller sent as proof. The backend checks the operator's level. */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return proxyPicture(request, "/api/admin/subscription-payments/" + id + "/proof");
}
