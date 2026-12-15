import * as contractsNs from '@markaz/contracts';
import { unwrapCjs } from '@/lib/cjs';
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
} from '@markaz/design-tokens';
import { PLATFORM_SETTINGS_GLOBAL_TYPE, PlatformSettingsModel } from '@/lib/services';

const { PLATFORM_NAME_DEFAULT, normalizePlatformName, applyPlatformName } = unwrapCjs(contractsNs) as typeof contractsNs;

/**
 * Sprint 15a (phase 5: and the font pairing): the platform's default look (platform.theme and platformFont.font in the platform settings document, written by
 * the admin backend) as the seller portal, the admin console and the marketing site read it. Fail safe: anything that cannot be read, or is not one of the ids
 * in @markaz/design-tokens, is the default, never an error, so a page always renders. A removed id (amber-minimal; the phase 5 pairings) reads as its
 * replacement (normalizeThemeId / normalizeFontId).
 * Sprint 15 phase 7B: and the platform's name (platformName.name; the built-in AoaKhareedLou when missing or not valid).
 * Sprint 15 phase 7: and the website theme of the marketing site (websiteTheme.theme: dusk, editorial or playful; dusk when missing or not one of them).
 */

/** The database gives up after this long: a page never waits for a colour or a font. */
const READ_MAX_MS = 1000;

export async function platformAppearance(): Promise<{ theme: ThemeId; font: FontId; website: WebsiteThemeId; name: string }> {
  try {
    const row = (await PlatformSettingsModel.findOne({ globalType: PLATFORM_SETTINGS_GLOBAL_TYPE } as never)
      .select('platform platformFont websiteTheme platformName')
      .maxTimeMS(READ_MAX_MS)
      .lean()) as unknown as { platform?: { theme?: unknown }; platformFont?: { font?: unknown }; websiteTheme?: { theme?: unknown }; platformName?: { name?: unknown } } | null;
    const theme = row?.platform?.theme;
    const font = row?.platformFont?.font;
    const website = row?.websiteTheme?.theme;
    const name = normalizePlatformName(row?.platformName?.name) ?? PLATFORM_NAME_DEFAULT;
    return { theme: normalizeThemeId(theme) ?? DEFAULT_THEME_ID, font: normalizeFontId(font) ?? DEFAULT_FONT_ID, website: normalizeWebsiteThemeId(website) ?? DEFAULT_WEBSITE_THEME_ID, name };
  } catch (err) {
    console.error('[seller-backend] the platform theme could not be read', { message: err instanceof Error ? err.message : 'unknown' });
    return { theme: DEFAULT_THEME_ID, font: DEFAULT_FONT_ID, website: DEFAULT_WEBSITE_THEME_ID, name: PLATFORM_NAME_DEFAULT };
  }
}

/**
 * Sprint 15 phase 7B: the platform's name for e-mails and notices (a message is never delayed by it: one short read, kept for a minute, the built-in name when the
 * setting cannot be read). The seller backend's own glue calls this; the admin backend has its own copy of the same read.
 */
let messageName: { name: string; at: number } | null = null;
export async function platformNameForMessages(now: number = Date.now()): Promise<string> {
  if (messageName !== null && now - messageName.at < 60_000) return messageName.name;
  const { name } = await platformAppearance();
  messageName = { name, at: now };
  return name;
}
/**
 * The variables of a message with the platform's name put in: the built-in {{platformName}} and, when the message has an `appName` (the account e-mails say
 * "AoaKhareedLou" or "AoaKhareedLou admin"), the live name in its place. Never throws; a value the caller already set as platformName is kept.
 */
export async function varsWithPlatformName<T extends { appName?: string; platformName?: string }>(vars: T): Promise<T> {
  const name = await platformNameForMessages();
  return {
    ...vars,
    platformName: vars.platformName ?? name,
    ...(typeof vars.appName === 'string' ? { appName: applyPlatformName(vars.appName, name) } : {}),
  };
}
/** Test seam: forget the kept name. */
export function resetPlatformNameCache(): void {
  messageName = null;
}
