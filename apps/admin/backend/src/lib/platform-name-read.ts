import mongoose from 'mongoose';
import { PLATFORM_NAME_DEFAULT, applyPlatformName, normalizePlatformName } from '@markaz/contracts/brand';
import { SETTINGS_GLOBAL_TYPE } from '@/lib/admin-commission';
import { PlatformSettingsModel } from '@/lib/workspace';

/**
 * Sprint 15 phase 7B: the platform's name for the e-mails and notices this backend sends (a message is never delayed or failed by it: one short read with a time
 * limit, kept for a minute, the built-in name when the setting is missing, not valid, cannot be read, or the database is not open). The seller backend has the
 * same read in lib/storefront/platform-theme.ts.
 */
const READ_MAX_MS = 1000;
const KEEP_MS = 60_000;

let kept: { name: string; at: number } | null = null;

export async function platformNameForMessages(now: number = Date.now()): Promise<string> {
  if (kept !== null && now - kept.at < KEEP_MS) return kept.name;
  // An open connection that really has a database handle (a unit test that only fakes readyState has none).
  if (mongoose.connection.readyState !== 1 || (mongoose.connection as unknown as { db?: unknown }).db === undefined) return PLATFORM_NAME_DEFAULT;
  let name = PLATFORM_NAME_DEFAULT;
  try {
    const row = (await PlatformSettingsModel.findOne({ globalType: SETTINGS_GLOBAL_TYPE } as never).select('platformName').maxTimeMS(READ_MAX_MS).lean()) as unknown as { platformName?: { name?: unknown } } | null;
    name = normalizePlatformName(row?.platformName?.name) ?? PLATFORM_NAME_DEFAULT;
  } catch {
    // the built-in name; not kept, so the next message tries again
    return PLATFORM_NAME_DEFAULT;
  }
  kept = { name, at: now };
  return name;
}

/** Test seam, and what a saved change calls: forget the kept name. */
export function resetPlatformNameCache(): void {
  kept = null;
}

/** The variables of a message with the platform's name put in (the built-in {{platformName}}, and `appName` such as "AoaKhareedLou admin" rewritten). Never throws. */
export async function varsWithPlatformName<T extends { appName?: string; platformName?: string }>(vars: T): Promise<T> {
  const name = await platformNameForMessages();
  return { ...vars, platformName: vars.platformName ?? name, ...(typeof vars.appName === 'string' ? { appName: applyPlatformName(vars.appName, name) } : {}) };
}
