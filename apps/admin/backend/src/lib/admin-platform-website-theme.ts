import { DEFAULT_WEBSITE_THEME_ID, WEBSITE_THEME_IDS, normalizeWebsiteThemeId, type WebsiteThemeId } from '@markaz/design-tokens';
import type { Doc } from '@/lib/admin-stores';

/**
 * Sprint 15 phase 7: the website theme of the marketing site (websiteTheme.theme in the platform settings document): dusk, editorial or playful, the ids in
 * @markaz/design-tokens. It is independent of the accent and the font, and does not touch the seller portal or the admin console.
 *
 * The id is checked against the whitelist before every write; a stored value that is not on it reads as the default (dusk).
 */

export const WEBSITE_THEME_FIELD = 'websiteTheme';

/** The stored object read safely: any shape, never throws. */
export function readStoredWebsiteTheme(raw: unknown): { theme: WebsiteThemeId; isDefault: boolean; updatedBy: string | null; updatedAt: string | null } {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Doc;
  const theme = normalizeWebsiteThemeId(stored.theme);
  return {
    theme: theme ?? DEFAULT_WEBSITE_THEME_ID,
    isDefault: theme === null,
    updatedBy: typeof stored.updatedBy === 'string' && /^[0-9a-fA-F]{24}$/.test(stored.updatedBy) ? stored.updatedBy : null,
    updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : null,
  };
}

/** What a save writes. */
export function nextWebsiteTheme(theme: WebsiteThemeId, adminId: string, now: Date): Doc {
  return { theme, updatedBy: adminId, updatedAt: now.toISOString() };
}

/** Puts the stored value back as it was (or removes it). */
export function websiteThemeRevert(previous: unknown): Doc {
  return previous === undefined || previous === null ? { $unset: { [WEBSITE_THEME_FIELD]: 1 } } : { $set: { [WEBSITE_THEME_FIELD]: previous } };
}

/**
 * The address of each theme's read-only preview on the marketing site (/theme-preview/<id>), or null for all of them when the site's address is not set or
 * not a web address. The preview changes nothing and is not indexed; the owner opens it from the console without saving.
 */
export function websiteThemePreviewLinks(base: string | undefined): Record<WebsiteThemeId, string> | null {
  if (base === undefined || base.trim() === '') return null;
  let origin: URL;
  try {
    origin = new URL(base.trim());
  } catch {
    return null;
  }
  if (origin.protocol !== 'https:' && origin.protocol !== 'http:') return null;
  const root = origin.origin + origin.pathname.replace(/\/+$/, '');
  return Object.fromEntries(WEBSITE_THEME_IDS.map((id) => [id, `${root}/theme-preview/${id}`])) as Record<WebsiteThemeId, string>;
}
