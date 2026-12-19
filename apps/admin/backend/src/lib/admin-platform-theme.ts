import { DEFAULT_THEME_ID, isThemeId, normalizeThemeId, type ThemeId } from '@markaz/design-tokens';
import type { Doc } from '@/lib/admin-stores';
import { User } from '@/lib/workspace';

/**
 * Sprint 15a: the platform theme (platform.theme in the platform settings document). Which of the four themes in @markaz/design-tokens the seller portal,
 * the admin console and the marketing site use by default. A user's own choice (cookie) still wins in the browser.
 *
 * The id is checked against the whitelist before every write; a stored value that is not on it reads as its replacement when it has one (amber-minimal: claude, see LEGACY_THEME_IDS), else as the default.
 */

export const THEME_FIELD = 'platform';
export interface ThemeView {
  theme: ThemeId;
  /** True when nobody has saved a theme yet (the default applies). */
  isDefault: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** The stored object read safely: any shape, never throws. */
export function readStoredTheme(raw: unknown): { theme: ThemeId; isDefault: boolean; legacy: string | null; updatedBy: string | null; updatedAt: string | null } {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Doc;
  // A removed accent (amber-minimal) reads as its replacement (claude), so the console shows what visitors really see.
  const theme = normalizeThemeId(stored.theme);
  return {
    theme: theme ?? DEFAULT_THEME_ID,
    isDefault: theme === null,
    /** The removed id that is stored (amber-minimal) when the shown accent comes from it, so saving the replacement still writes and migrates it. */
    legacy: theme !== null && !isThemeId(stored.theme) ? String(stored.theme) : null,
    updatedBy: typeof stored.updatedBy === 'string' && /^[0-9a-fA-F]{24}$/.test(stored.updatedBy) ? stored.updatedBy : null,
    updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : null,
  };
}

/** What a save writes. */
export function nextTheme(theme: ThemeId, adminId: string, now: Date): Doc {
  return { theme, updatedBy: adminId, updatedAt: now.toISOString() };
}

/** Puts the stored value back as it was (or removes it). */
export function themeRevert(previous: unknown): Doc {
  return previous === undefined || previous === null ? { $unset: { [THEME_FIELD]: 1 } } : { $set: { [THEME_FIELD]: previous } };
}

/** The admin's name (or email) for "last changed by"; null when it cannot be read. Never throws. */
export async function themeEditorName(adminId: string | null): Promise<string | null> {
  if (adminId === null) return null;
  try {
    const row = (await User.findById(adminId).select('name email').lean()) as unknown as { name?: unknown; email?: unknown } | null;
    if (typeof row?.name === 'string' && row.name !== '') return row.name;
    return typeof row?.email === 'string' ? row.email : null;
  } catch {
    return null;
  }
}
