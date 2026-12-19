/**
 * Sprint 15 phase 7: the WEBSITE THEMES, the three compositions and styles of the AoaKhareedLou marketing website. The owner picks one in the admin console
 * (Settings, "Website theme"); it is a third, independent choice next to the accent (caffeine, candyland, claude: src/index.ts) and the font pairing
 * (src/fonts.ts). So the marketing site is: website theme x accent x light/dark x font.
 *
 * What a website theme changes: the composition of the home page, the type scale, surfaces and shapes, the objects and the motion personality. What it never
 * changes: the facts (Site content, the live plans, the payment wording): all three read the same sources.
 *
 * Naming: the UI says "Website theme". It is NOT a seller storefront theme (Stiletto, Milli, Rang, Noor) and not an accent. The seller portal and the admin
 * console are not affected by it. The marketing site carries it as <html data-site>.
 *
 * Read stored or sent ids through normalizeWebsiteThemeId; write only ids that pass isWebsiteThemeId.
 */
export const WEBSITE_THEME_IDS = ['dusk', 'editorial', 'playful'] as const;
export type WebsiteThemeId = (typeof WEBSITE_THEME_IDS)[number];

/** The recommended theme: used when nobody has chosen one, and whenever the setting cannot be read, so the site always renders. */
export const DEFAULT_WEBSITE_THEME_ID: WebsiteThemeId = 'dusk';

export interface WebsiteThemeInfo {
  id: WebsiteThemeId;
  label: string;
  /** One sentence for the admin's picker. */
  description: string;
  /** The preview picture in the claude accent, shown in the admin console (apps/admin/frontend/public/website-themes/<id>-claude-<mode>.webp); the other accents: websiteThemePreview(). */
  preview: Readonly<{ light: string; dark: string }>;
}

/** In the order the picker shows them; dusk, the default, first. */
export const WEBSITE_THEMES: readonly WebsiteThemeInfo[] = [
  {
    id: 'dusk',
    label: 'Dusk',
    description: 'A warm evening sky that deepens into night, with one 3D parcel box. Atmospheric and welcoming. The default.',
    preview: { light: '/website-themes/dusk-claude-light.webp', dark: '/website-themes/dusk-claude-dark.webp' },
  },
  {
    id: 'editorial',
    label: 'Editorial',
    description: 'Paper, very large serif headlines and numbered chapters, with a slightly tilted product. Calm and typographic.',
    preview: { light: '/website-themes/editorial-claude-light.webp', dark: '/website-themes/editorial-claude-dark.webp' },
  },
  {
    id: 'playful',
    label: 'Playful 3D',
    description: 'Bold colour blocks, chunky cards and toy-like 3D objects that react to the pointer and to scrolling. Energetic.',
    preview: { light: '/website-themes/playful-claude-light.webp', dark: '/website-themes/playful-claude-dark.webp' },
  },
];

/**
 * Phase 7B part C: the preview picture of a website theme in one look (an accent and light or dark): a real picture of the theme's home page in that look.
 * 3 themes x 3 accents x 2 modes = 18 files in apps/admin/frontend/public/website-themes/.
 */
export function websiteThemePreview(id: WebsiteThemeId, accent: string, mode: 'light' | 'dark'): string {
  return `/website-themes/${id}-${accent}-${mode}.webp`;
}

export function isWebsiteThemeId(value: unknown): value is WebsiteThemeId {
  return typeof value === 'string' && (WEBSITE_THEME_IDS as readonly string[]).includes(value);
}

/** An id that can be shown, or null when the value is not one (missing, unknown, wrong type): callers then use DEFAULT_WEBSITE_THEME_ID. Never throws. */
export function normalizeWebsiteThemeId(value: unknown): WebsiteThemeId | null {
  return isWebsiteThemeId(value) ? value : null;
}

/**
 * The cache tag of the platform's look (accent, font and website theme) on the marketing site. The storefront reads the public endpoint under this tag; the admin
 * backend asks the storefront to drop it when the owner saves the website theme, so the pages change at once and not only after the one-minute safety net.
 */
export const PLATFORM_APPEARANCE_TAG = 'platform-theme';
