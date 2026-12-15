import { PLATFORM_NAME_DEFAULT, normalizePlatformName } from '@markaz/contracts/brand';
import type { Doc } from '@/lib/admin-stores';

/**
 * Sprint 15 phase 7B: the platform's name (platformName.name in the platform settings document), default "AoaKhareedLou" (contracts/src/brand.ts). The marketing site,
 * the seller portal, the admin console and the e-mails read it; a stored value that is not valid reads as the default.
 *
 * The name is checked (trimmed, 2 to 40 characters, plain text, no HTML) before every write. Legal pages, stored e-mail templates and printed documents that
 * were already generated keep the name they were made with.
 */

export const PLATFORM_NAME_FIELD = 'platformName';

/** The stored object read safely: any shape, never throws. */
export function readStoredPlatformName(raw: unknown): { name: string; isDefault: boolean; updatedBy: string | null; updatedAt: string | null } {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Doc;
  const name = normalizePlatformName(stored.name);
  return {
    name: name ?? PLATFORM_NAME_DEFAULT,
    isDefault: name === null,
    updatedBy: typeof stored.updatedBy === 'string' && /^[0-9a-fA-F]{24}$/.test(stored.updatedBy) ? stored.updatedBy : null,
    updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : null,
  };
}

/** What a save writes. */
export function nextPlatformName(name: string, adminId: string, now: Date): Doc {
  return { name, updatedBy: adminId, updatedAt: now.toISOString() };
}

/** Puts the stored value back as it was (or removes it). */
export function platformNameRevert(previous: unknown): Doc {
  return previous === undefined || previous === null ? { $unset: { [PLATFORM_NAME_FIELD]: 1 } } : { $set: { [PLATFORM_NAME_FIELD]: previous } };
}
