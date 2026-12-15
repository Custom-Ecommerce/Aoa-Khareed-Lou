import { DEFAULT_WEBSITE_THEME_ID, WEBSITE_THEME_IDS, isWebsiteThemeId, normalizeWebsiteThemeId, type WebsiteThemeId } from '@markaz/design-tokens';
import { revalidateStorefront } from '@/lib/admin-site-content';
import type { Doc } from '@/lib/admin-stores';
import { writeAuditLog } from '@/lib/workspace';

/**
 * Sprint 15 phase 7: the website theme of the marketing site (websiteTheme.theme in the platform settings document): dusk, editorial or playful, the ids in
 * @markaz/design-tokens. It is independent of the accent and the font, and does not touch the seller portal or the admin console.
 *
 * The id is checked against the whitelist before every write; a stored value that is not on it reads as the default (dusk).
 */

export const WEBSITE_THEME_FIELD = 'websiteTheme';
export const WEBSITE_THEME_NOT_RECORDED = 'The change could not be recorded and was not applied';
export const WEBSITE_THEME_NOT_UNDONE = 'The website theme could not be recorded, and the change could not be put back. Check the website theme before doing anything else.';

/** Test seams: the audit write, and the request that makes the marketing site drop its cache. */
export const websiteThemeSteps = { audit: writeAuditLog, revalidate: revalidateStorefront };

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

/** Checks the request body. A theme that is not one of the three is a field error (422), never stored. */
export function parseWebsiteThemeUpdate(raw: unknown): { ok: true; theme: WebsiteThemeId; reason: string | null } | { ok: false; issues: Array<{ path: string; message: string }> } {
  const body = (typeof raw === 'object' && raw !== null ? raw : {}) as Doc;
  const issues: Array<{ path: string; message: string }> = [];
  if (!isWebsiteThemeId(body.theme)) issues.push({ path: 'theme', message: 'Choose one of: ' + WEBSITE_THEME_IDS.join(', ') });
  let reason: string | null = null;
  if (body.reason !== undefined && body.reason !== null) {
    if (typeof body.reason !== 'string' || body.reason.length > 300) issues.push({ path: 'reason', message: 'The reason must be text of at most 300 characters' });
    else reason = body.reason.trim() === '' ? null : body.reason.trim();
  }
  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, theme: body.theme as WebsiteThemeId, reason };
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
