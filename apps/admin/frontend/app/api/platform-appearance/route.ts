import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { parsePlatformName } from "@markaz/contracts/brand";
import { FONT_IDS, THEME_IDS, WEBSITE_THEME_IDS, isFontId, isThemeId, isWebsiteThemeId } from "@markaz/design-tokens";
import { proxyToBackend } from "@/lib/proxy";
import { PLATFORM_THEME_TAG } from "@/lib/platform-theme-tag";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const FIELDS = ["websiteTheme", "accent", "font", "platformName"] as const;

/** GET /api/platform-appearance. The website theme, accent, font pairing and platform name for the Appearance page, in one answer (needs a session). */
export async function GET(request: NextRequest): Promise<Response> {
  return proxyToBackend(request, "/api/admin/platform-appearance");
}

/**
 * PUT /api/platform-appearance. Saves the whole Appearance page in one request: only the fields that changed ({ websiteTheme?, accent?, font?, platformName? }).
 * Owner level only (the backend decides). Every field is checked here and again by the backend, which saves all of them or none. A saved change drops this
 * console's cached copy of the platform look at once; the other apps pick it up within a minute.
 */
export async function PUT(request: NextRequest): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400, headers: NO_STORE });
  }
  const body = (typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const issues: Array<{ path: string; message: string }> = [];
  const clean: Record<string, string> = {};
  let reason: string | null = null;
  for (const key of Object.keys(body)) {
    if (key !== "reason" && !(FIELDS as readonly string[]).includes(key)) issues.push({ path: key, message: "Unknown field. Send only: " + FIELDS.join(", ") });
  }
  if (body.websiteTheme !== undefined) {
    if (isWebsiteThemeId(body.websiteTheme)) clean.websiteTheme = body.websiteTheme;
    else issues.push({ path: "websiteTheme", message: "Choose one of: " + WEBSITE_THEME_IDS.join(", ") });
  }
  if (body.accent !== undefined) {
    if (isThemeId(body.accent)) clean.accent = body.accent;
    else issues.push({ path: "accent", message: "Choose one of: " + THEME_IDS.join(", ") });
  }
  if (body.font !== undefined) {
    if (isFontId(body.font)) clean.font = body.font;
    else issues.push({ path: "font", message: "Choose one of: " + FONT_IDS.join(", ") });
  }
  if (body.platformName !== undefined) {
    const parsed = parsePlatformName(body.platformName);
    if (parsed.ok) clean.platformName = parsed.name;
    else issues.push({ path: "platformName", message: parsed.message });
  }
  if (body.reason !== undefined && body.reason !== null) {
    if (typeof body.reason !== "string" || body.reason.length > 300) issues.push({ path: "reason", message: "The reason must be text of at most 300 characters" });
    else if (body.reason.trim() !== "") reason = body.reason.trim();
  }
  if (issues.length > 0) return NextResponse.json({ error: "Invalid request", issues }, { status: 422, headers: NO_STORE });
  if (Object.keys(clean).length === 0) {
    return NextResponse.json({ error: "Nothing to save: send at least one of " + FIELDS.join(", ") }, { status: 400, headers: NO_STORE });
  }
  const response = await proxyToBackend(request, "/api/admin/platform-appearance", { method: "PUT", body: JSON.stringify(reason === null ? clean : { ...clean, reason }) });
  if (response.ok) {
    try {
      revalidateTag(PLATFORM_THEME_TAG);
    } catch {
      /* the console's own cached copy then refreshes within its minute; the save itself stands */
    }
  }
  return response;
}
