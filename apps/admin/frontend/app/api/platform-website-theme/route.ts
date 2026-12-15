import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { WEBSITE_THEME_IDS, isWebsiteThemeId } from "@markaz/design-tokens";
import { proxyToBackend } from "@/lib/proxy";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/platform-website-theme. The marketing website's theme as the Appearance page shows it, with the Preview addresses (needs a session). */
export async function GET(request: NextRequest): Promise<Response> {
  return proxyToBackend(request, "/api/admin/platform-website-theme");
}

/**
 * PUT /api/platform-website-theme. Saves the website theme (owner level only; the backend decides). The id is checked against the whitelist here and again by
 * the backend, which also asks the marketing site to refresh its pages. Nothing of the marketing site is cached by this console, so there is nothing to drop here.
 */
export async function PUT(request: NextRequest): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400, headers: NO_STORE });
  }
  const theme = (raw as { theme?: unknown } | null)?.theme;
  if (!isWebsiteThemeId(theme)) {
    return NextResponse.json({ error: "Invalid request", issues: [{ path: "theme", message: "Choose one of: " + WEBSITE_THEME_IDS.join(", ") }] }, { status: 422, headers: NO_STORE });
  }
  return proxyToBackend(request, "/api/admin/platform-website-theme", { method: "PUT", body: JSON.stringify({ theme }) });
}
