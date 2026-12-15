import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { parsePlatformName } from "@markaz/contracts/brand";
import { proxyToBackend } from "@/lib/proxy";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/platform-name. The platform's name as the Appearance page shows it (needs a session). */
export async function GET(request: NextRequest): Promise<Response> {
  return proxyToBackend(request, "/api/admin/platform-name");
}

/**
 * PUT /api/platform-name. Saves the platform's name (owner level only; the backend decides). The name is checked here (trimmed, plain text, 2 to 40 characters) and
 * again by the backend, which also asks the marketing site to refresh its pages.
 */
export async function PUT(request: NextRequest): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400, headers: NO_STORE });
  }
  const parsed = parsePlatformName((raw as { name?: unknown } | null)?.name);
  if (!parsed.ok) {
    return NextResponse.json({ error: "Invalid request", issues: [{ path: "name", message: parsed.message }] }, { status: 422, headers: NO_STORE });
  }
  return proxyToBackend(request, "/api/admin/platform-name", { method: "PUT", body: JSON.stringify({ name: parsed.name }) });
}
