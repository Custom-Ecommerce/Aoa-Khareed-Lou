import { DEFAULT_FONT_ID, isFontId, normalizeFontId, type FontId } from '@markaz/design-tokens';
import type { Doc } from '@/lib/admin-stores';

/**
 * Sprint 15 phase 5: the platform font pairing (platformFont.font in the platform settings document). Which of the five pairings in @markaz/design-tokens the
 * seller portal, the admin console and the marketing site use by default. A user's own choice (cookie mz-font) still wins in the browser.
 *
 * The id is checked against the whitelist before every write; a stored value that is not on it reads as the default.
 */

export const FONT_FIELD = 'platformFont';

/** The stored object read safely: any shape, never throws. */
export function readStoredFont(raw: unknown): { font: FontId; isDefault: boolean; legacy: string | null; updatedBy: string | null; updatedAt: string | null } {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Doc;
  // A pairing removed in phase 6 reads as its replacement (classic: playfair, editorial: lora) or as the default.
  const font = normalizeFontId(stored.font);
  return {
    font: font ?? DEFAULT_FONT_ID,
    isDefault: font === null,
    /** The removed id that is stored (classic, editorial) when the shown pairing comes from it, so saving the replacement still writes and migrates it. */
    legacy: font !== null && !isFontId(stored.font) ? String(stored.font) : null,
    updatedBy: typeof stored.updatedBy === 'string' && /^[0-9a-fA-F]{24}$/.test(stored.updatedBy) ? stored.updatedBy : null,
    updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : null,
  };
}

/** What a save writes. */
export function nextFont(font: FontId, adminId: string, now: Date): Doc {
  return { font, updatedBy: adminId, updatedAt: now.toISOString() };
}

/** Puts the stored value back as it was (or removes it). */
export function fontRevert(previous: unknown): Doc {
  return previous === undefined || previous === null ? { $unset: { [FONT_FIELD]: 1 } } : { $set: { [FONT_FIELD]: previous } };
}
