/**
 * Sprint 15 phase 7: the platform's look (accent, font pairing and website theme) as the marketing site resolves it. Pure (no "server-only", no Next import), so a
 * test can run it. The same resilience as the Site content (lib/site-content-chain.ts), in four steps:
 *
 *   1. fresh       the public endpoint of the seller backend (read through Next's data cache: one minute, tag "platform-theme"; the admin console asks for the tag to
 *                  be dropped when the owner saves, so a change shows at once)
 *   2. Next cache  Next serves its last copy while the endpoint is slow or down (that is part of step 1's fetch)
 *   3. last good   the last good answer, persisted on disk (lib/platform-appearance-store.ts), when step 1 gives nothing usable
 *   4. bundled     claude, playfair and DUSK: the default of each axis, so the site always renders
 *
 * Nothing here throws. A value that is not on a whitelist reads as the default of ITS axis only (a bad font does not reset the website theme). Phase 7B: the
 * platform's name travels the same way (a name that is not valid reads as AoaKhareedLou and does not reset the look).
 */
import { PLATFORM_NAME_DEFAULT, normalizePlatformName } from "@markaz/contracts/brand";
import {
  DEFAULT_FONT_ID,
  DEFAULT_THEME_ID,
  DEFAULT_WEBSITE_THEME_ID,
  normalizeFontId,
  normalizeThemeId,
  normalizeWebsiteThemeId,
  type FontId,
  type ThemeId,
  type WebsiteThemeId,
} from "@markaz/design-tokens";

export interface PlatformAppearance {
  /** The accent (caffeine, candyland, claude). */
  theme: ThemeId;
  /** The font pairing. */
  font: FontId;
  /** The website theme (dusk, editorial, playful). */
  website: WebsiteThemeId;
  /** Sprint 15 phase 7B: the platform's name (AoaKhareedLou unless the owner set another; contracts/src/brand.ts). */
  name: string;
}

/** Step 4: what the site shows when nothing else is available. */
export const BUNDLED_APPEARANCE: Readonly<PlatformAppearance> = { theme: DEFAULT_THEME_ID, font: DEFAULT_FONT_ID, website: DEFAULT_WEBSITE_THEME_ID, name: PLATFORM_NAME_DEFAULT };

export type AppearanceSource = "live" | "last-good" | "bundled";

/** The appearance in an endpoint body ({ data: { theme, font, website } }), or null when the body is not that shape at all. */
export function readAppearanceBody(body: unknown): PlatformAppearance | null {
  if (typeof body !== "object" || body === null) return null;
  const data = (body as { data?: unknown }).data;
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  return {
    theme: normalizeThemeId(record.theme) ?? DEFAULT_THEME_ID,
    font: normalizeFontId(record.font) ?? DEFAULT_FONT_ID,
    website: normalizeWebsiteThemeId(record.website) ?? DEFAULT_WEBSITE_THEME_ID,
    name: normalizePlatformName(record.name) ?? PLATFORM_NAME_DEFAULT,
  };
}

export interface AppearanceDeps {
  /** The endpoint's JSON body, or null on any failure (down, slow, refused, not JSON). */
  fetchLive(): Promise<unknown | null>;
  /** The persisted last good answer (a PlatformAppearance), or null. */
  readLastGood(): Promise<unknown | null>;
  writeLastGood(appearance: PlatformAppearance): Promise<void>;
  /** Called once per resolution that did not come fresh, with the source and a short reason (the caller logs it, rate limited). */
  onFallback?(source: AppearanceSource, reason: string): void;
}

export async function resolveAppearance(deps: AppearanceDeps): Promise<{ appearance: PlatformAppearance; source: AppearanceSource }> {
  let live: PlatformAppearance | null = null;
  try {
    live = readAppearanceBody(await deps.fetchLive());
  } catch {
    live = null;
  }
  if (live !== null) {
    // The copy is a safety net: its write never delays or breaks the page.
    void deps.writeLastGood(live).catch(() => undefined);
    return { appearance: live, source: "live" };
  }
  try {
    const stored = await deps.readLastGood();
    // The persisted copy has the same shape as the endpoint's answer's data, wrapped the same way, so it goes through the same whitelist.
    const kept = readAppearanceBody({ data: stored });
    if (kept !== null && stored !== null && typeof stored === "object") {
      deps.onFallback?.("last-good", "the platform look did not answer");
      return { appearance: kept, source: "last-good" };
    }
  } catch {
    /* fall through to the bundled default */
  }
  deps.onFallback?.("bundled", "the platform look did not answer and there is no saved copy");
  return { appearance: { ...BUNDLED_APPEARANCE }, source: "bundled" };
}
