import { THEME_SWATCHES } from './swatches.generated';

/** The second axis: the font pairing (src/fonts.ts). An accent never dictates a font. */
export * from './fonts';
/** Motion of the platform UI (src/motion.ts, themes/motion.css). */
export * from './motion';
/** The three website themes of the marketing site (src/website-themes.ts): a third, independent choice. */
export * from './website-themes';

/**
 * The platform ACCENTS (colour schemes): what the seller portal, the admin console and the marketing site can look like. One list, used by the admin picker,
 * the public endpoint, the contracts whitelist and every app's layout. Each accent is a complete palette; two are never mixed.
 *
 * Naming: the UI says "Accent". The code keeps the older word "theme" in its names (ThemeId, THEME_IDS, <html data-theme>, the cookie mz-theme, the admin
 * capability and the platform setting field `platform.theme`), so stored values, cookies and permissions keep working. "Theme" in the UI means a seller
 * STOREFRONT theme only (Stiletto, Milli, Rang, Noor). Those are NOT here; their ids never collide with these (a store's <html data-theme> is its own slug).
 */
export const THEME_IDS = ['caffeine', 'candyland', 'claude'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Used on :root when nothing else is chosen, and whenever a lookup fails. */
export const DEFAULT_THEME_ID: ThemeId = 'claude';

/**
 * Sprint 15 phase 6: accents that no longer exist, and what a value stored before is read as. amber-minimal (the yellow one) was removed; a platform setting
 * or a user's cookie that still names it shows claude, with no error and no flash. Read stored or sent ids through normalizeThemeId, never by hand.
 */
export const LEGACY_THEME_IDS: Readonly<Record<string, ThemeId>> = { 'amber-minimal': 'claude' };

export type ColorMode = 'light' | 'dark' | 'system';
export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'];

export interface ThemeInfo {
  id: ThemeId;
  label: string;
  description: string;
  /** Five swatches per mode: background, foreground, primary, secondary, accent (read from the real theme files by scripts/build.mjs). */
  preview: { light: readonly string[]; dark: readonly string[] };
}

/** In the order the pickers show them. claude, the default, is last only because the list is alphabetical; pickers mark it "Default". */
export const THEMES: readonly ThemeInfo[] = [
  { id: 'caffeine', label: 'Caffeine', description: 'Warm coffee browns on soft neutrals.', preview: THEME_SWATCHES.caffeine },
  { id: 'candyland', label: 'Candyland', description: 'Playful pastels: pink, sky blue and lilac.', preview: THEME_SWATCHES.candyland },
  { id: 'claude', label: 'Claude', description: 'Paper-warm greys with a terracotta accent. The default.', preview: THEME_SWATCHES.claude },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/** A stored or sent accent id as it is shown today: a current id as it is, a removed one as its replacement, anything else null. */
export function normalizeThemeId(value: unknown): ThemeId | null {
  if (isThemeId(value)) return value;
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LEGACY_THEME_IDS, value) ? LEGACY_THEME_IDS[value]! : null;
}

export function isColorMode(value: unknown): value is ColorMode {
  return typeof value === 'string' && (COLOR_MODES as readonly string[]).includes(value);
}

/** The cookie a user's own choice is kept in: "<accent>.<mode>", for example "caffeine.dark". Either part may be missing. The name predates "accent". */
export const THEME_COOKIE = 'mz-theme';
/** One year. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export interface ThemeChoice {
  theme: ThemeId | null;
  mode: ColorMode | null;
}

/**
 * Reads the cookie value. A removed accent reads as its replacement (normalizeThemeId); anything else that is not on the whitelist is ignored, so a stale or
 * forged cookie never reaches the markup.
 */
export function parseThemeCookie(value: string | undefined | null): ThemeChoice {
  if (typeof value !== 'string' || value.length > 40) return { theme: null, mode: null };
  const [themePart, modePart, ...rest] = decodeURIComponent(value).split('.');
  if (rest.length > 0) return { theme: null, mode: null };
  return { theme: normalizeThemeId(themePart), mode: isColorMode(modePart) ? modePart : null };
}

export function formatThemeCookie(choice: { theme?: ThemeId | null; mode?: ColorMode | null }): string {
  return `${choice.theme ?? ''}.${choice.mode ?? ''}`;
}

/** The string a browser assigns to document.cookie to keep the user's choice (no HttpOnly: the menu writes it, the server reads it on the next page). */
export function themeCookieAssignment(choice: { theme?: ThemeId | null; mode?: ColorMode | null }, secure = false): string {
  return `${THEME_COOKIE}=${encodeURIComponent(formatThemeCookie(choice))}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** The string a browser assigns to document.cookie to REMOVE the user's own choice ("Use platform default"): the same name and path, expired. */
export function themeCookieRemoval(secure = false): string {
  return `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** Priority: the user's cookie, then the platform default (admin), then claude. Removed accents are read as their replacement at every step. */
export function resolveTheme(input: { cookie?: string | null; platform?: unknown }): ThemeId {
  const own = parseThemeCookie(input.cookie ?? null).theme;
  if (own !== null) return own;
  return normalizeThemeId(input.platform) ?? DEFAULT_THEME_ID;
}

/**
 * What <html> gets on the server so the first paint is already right. The `dark` class is written only for an explicit "dark" (for "system" the
 * next-themes script decides before paint, from the device).
 */
export function themeHtmlAttributes(input: { cookie?: string | null; platform?: unknown }): { 'data-theme': ThemeId; darkClass: boolean } {
  const choice = parseThemeCookie(input.cookie ?? null);
  return { 'data-theme': resolveTheme(input), darkClass: choice.mode === 'dark' };
}
