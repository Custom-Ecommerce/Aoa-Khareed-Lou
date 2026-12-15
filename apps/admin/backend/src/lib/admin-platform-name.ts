import { PLATFORM_NAME_DEFAULT, normalizePlatformName, parsePlatformName } from '@markaz/contracts/brand';
import { PLATFORM_APPEARANCE_TAG } from '@markaz/design-tokens';
import { revalidateStorefront } from '@/lib/admin-site-content';
import type { Doc } from '@/lib/admin-stores';
import { writeAuditLog } from '@/lib/workspace';

/**
 * Sprint 15 phase 7B: the platform's name (platformName.name in the platform settings document), default "AoaKhareedLou" (contracts/src/brand.ts). The marketing site,
 * the seller portal, the admin console and the e-mails read it; a stored value that is not valid reads as the default.
 *
 * The name is checked (trimmed, 2 to 40 characters, plain text, no HTML) before every write. Legal pages, stored e-mail templates and printed documents that
 * were already generated keep the name they were made with.
 */

export const PLATFORM_NAME_FIELD = 'platformName';
export const PLATFORM_NAME_NOT_RECORDED = 'The change could not be recorded and was not applied';
export const PLATFORM_NAME_NOT_UNDONE = 'The platform name could not be recorded, and the change could not be put back. Check the platform name before doing anything else.';

/** Test seams: the audit write, and the request that makes the marketing site drop its cache. */
export const platformNameSteps = { audit: writeAuditLog, revalidate: revalidateStorefront };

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

/** Checks the request body. A name that is not valid is a field error (422), never stored. */
export function parsePlatformNameUpdate(raw: unknown): { ok: true; name: string; reason: string | null } | { ok: false; issues: Array<{ path: string; message: string }> } {
  const body = (typeof raw === 'object' && raw !== null ? raw : {}) as Doc;
  const issues: Array<{ path: string; message: string }> = [];
  const parsed = parsePlatformName(body.name);
  if (!parsed.ok) issues.push({ path: 'name', message: parsed.message });
  let reason: string | null = null;
  if (body.reason !== undefined && body.reason !== null) {
    if (typeof body.reason !== 'string' || body.reason.length > 300) issues.push({ path: 'reason', message: 'The reason must be text of at most 300 characters' });
    else reason = body.reason.trim() === '' ? null : body.reason.trim();
  }
  if (issues.length > 0 || !parsed.ok) return { ok: false, issues };
  return { ok: true, name: parsed.name, reason };
}

/** What a save writes. */
export function nextPlatformName(name: string, adminId: string, now: Date): Doc {
  return { name, updatedBy: adminId, updatedAt: now.toISOString() };
}

/** Puts the stored value back as it was (or removes it). */
export function platformNameRevert(previous: unknown): Doc {
  return previous === undefined || previous === null ? { $unset: { [PLATFORM_NAME_FIELD]: 1 } } : { $set: { [PLATFORM_NAME_FIELD]: previous } };
}

/** The tag the marketing site drops when the name changes (the same appearance tag as the accent, the font and the website theme). */
export const PLATFORM_NAME_REVALIDATE_TAGS = [PLATFORM_APPEARANCE_TAG] as const;
