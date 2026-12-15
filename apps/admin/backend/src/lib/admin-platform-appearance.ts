import { parsePlatformName } from '@markaz/contracts/brand';
import { FONT_IDS, THEME_IDS, WEBSITE_THEME_IDS, isFontId, isThemeId, isWebsiteThemeId, type FontId, type ThemeId, type WebsiteThemeId } from '@markaz/design-tokens';
import { revalidateStorefront } from '@/lib/admin-site-content';
import { FONT_FIELD, fontRevert, nextFont, readStoredFont } from '@/lib/admin-platform-font';
import { PLATFORM_NAME_FIELD, nextPlatformName, platformNameRevert, readStoredPlatformName } from '@/lib/admin-platform-name';
import { THEME_FIELD, nextTheme, readStoredTheme, themeRevert } from '@/lib/admin-platform-theme';
import { WEBSITE_THEME_FIELD, nextWebsiteTheme, readStoredWebsiteTheme, websiteThemeRevert } from '@/lib/admin-platform-website-theme';
import type { Doc } from '@/lib/admin-stores';
import { writeAuditLog } from '@/lib/workspace';

/**
 * Sprint 15 phase 7B follow-up: the whole Appearance page in one save. One request carries only the fields that changed (websiteTheme, accent, font,
 * platformName); every field is checked first (any bad field: 422 and nothing is written), the changes go into the platform settings document in ONE update, ONE
 * audit entry lists every changed field with its old and new value, the stored values are put back if that entry cannot be written, and the marketing site is asked
 * to refresh once. The per-field rules are the ones of the four single-field routes this replaces (admin-platform-theme, -font, -website-theme, -name).
 */

export const APPEARANCE_FIELDS = ['websiteTheme', 'accent', 'font', 'platformName'] as const;
export type AppearanceField = (typeof APPEARANCE_FIELDS)[number];

/** The stored field of each choice in the platform settings document. */
export const APPEARANCE_STORED_FIELD: Record<AppearanceField, string> = {
  websiteTheme: WEBSITE_THEME_FIELD,
  accent: THEME_FIELD,
  font: FONT_FIELD,
  platformName: PLATFORM_NAME_FIELD,
};

/** The audit action each field had as a single-field save, kept inside the one entry so the history stays readable and searchable. */
export const APPEARANCE_FIELD_ACTION: Record<AppearanceField, string> = {
  websiteTheme: 'platform_website_theme.update',
  accent: 'platform_theme.update',
  font: 'platform_font.update',
  platformName: 'platform_name.update',
};

export const APPEARANCE_AUDIT_ACTION = 'platform_appearance.update';
export const APPEARANCE_NOT_RECORDED = 'The changes could not be recorded and were not applied';
export const APPEARANCE_NOT_UNDONE = 'The changes could not be recorded, and they could not be put back. Check the appearance settings before doing anything else.';
export const APPEARANCE_NOTHING_TO_SAVE = 'Nothing to save: send at least one of websiteTheme, accent, font or platformName';

/** Test seams: the audit write, and the request that makes the marketing site drop its cache. */
export const appearanceSteps = { audit: writeAuditLog, revalidate: revalidateStorefront };

export interface AppearanceChanges {
  websiteTheme?: WebsiteThemeId;
  accent?: ThemeId;
  font?: FontId;
  platformName?: string;
}

export type AppearanceParse = { ok: true; changes: AppearanceChanges; reason: string | null } | { ok: false; issues: Array<{ path: string; message: string }> };

/**
 * Checks the whole body before anything is read or written. Only the four fields and `reason` are accepted; an unknown key, a value off the whitelist
 * or a name that is not valid is a field error. A field sent as undefined is the same as not sent; null is never valid.
 */
export function parseAppearanceUpdate(raw: unknown): AppearanceParse {
  const body = (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {}) as Doc;
  const issues: Array<{ path: string; message: string }> = [];
  const changes: AppearanceChanges = {};
  const known = new Set<string>([...APPEARANCE_FIELDS, 'reason']);
  for (const key of Object.keys(body)) {
    if (!known.has(key)) issues.push({ path: key, message: 'Unknown field. Send only: ' + APPEARANCE_FIELDS.join(', ') });
  }
  if (body.websiteTheme !== undefined) {
    if (isWebsiteThemeId(body.websiteTheme)) changes.websiteTheme = body.websiteTheme;
    else issues.push({ path: 'websiteTheme', message: 'Choose one of: ' + WEBSITE_THEME_IDS.join(', ') });
  }
  if (body.accent !== undefined) {
    if (isThemeId(body.accent)) changes.accent = body.accent;
    else issues.push({ path: 'accent', message: 'Choose one of: ' + THEME_IDS.join(', ') });
  }
  if (body.font !== undefined) {
    if (isFontId(body.font)) changes.font = body.font;
    else issues.push({ path: 'font', message: 'Choose one of: ' + FONT_IDS.join(', ') });
  }
  if (body.platformName !== undefined) {
    const parsed = parsePlatformName(body.platformName);
    if (parsed.ok) changes.platformName = parsed.name;
    else issues.push({ path: 'platformName', message: parsed.message });
  }
  let reason: string | null = null;
  if (body.reason !== undefined && body.reason !== null) {
    if (typeof body.reason !== 'string' || body.reason.length > 300) issues.push({ path: 'reason', message: 'The reason must be text of at most 300 characters' });
    else reason = body.reason.trim() === '' ? null : body.reason.trim();
  }
  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, changes, reason };
}

export interface AppearanceChange {
  field: AppearanceField;
  /** What the audit entry records: the stored id (a removed id such as amber-minimal is logged as it really was) or the name. */
  before: string;
  after: string;
}

/**
 * Which of the requested fields really change something. A field equal to what is stored is left out; so is a field equal to the shown value of an unset setting
 * only when something is stored (an unset setting is written, so it becomes a real choice). A removed accent or font that is stored (amber-minimal, classic) counts as
 * a change when its replacement is sent, so saving migrates it, and the entry names the old id.
 */
export function appearanceChangesAgainst(settings: Doc, wanted: AppearanceChanges): AppearanceChange[] {
  const changes: AppearanceChange[] = [];
  if (wanted.websiteTheme !== undefined) {
    const before = readStoredWebsiteTheme(settings[WEBSITE_THEME_FIELD]);
    if (!(before.theme === wanted.websiteTheme && !before.isDefault)) changes.push({ field: 'websiteTheme', before: before.theme, after: wanted.websiteTheme });
  }
  if (wanted.accent !== undefined) {
    const before = readStoredTheme(settings[THEME_FIELD]);
    if (!(before.theme === wanted.accent && !before.isDefault && before.legacy === null)) changes.push({ field: 'accent', before: before.legacy ?? before.theme, after: wanted.accent });
  }
  if (wanted.font !== undefined) {
    const before = readStoredFont(settings[FONT_FIELD]);
    if (!(before.font === wanted.font && !before.isDefault && before.legacy === null)) changes.push({ field: 'font', before: before.legacy ?? before.font, after: wanted.font });
  }
  if (wanted.platformName !== undefined) {
    const before = readStoredPlatformName(settings[PLATFORM_NAME_FIELD]);
    if (!(before.name === wanted.platformName && !before.isDefault)) changes.push({ field: 'platformName', before: before.name, after: wanted.platformName });
  }
  return changes;
}

/** The one `$set` that writes every changed field. */
export function appearanceWrite(changes: readonly AppearanceChange[], adminId: string, now: Date): Doc {
  const set: Doc = {};
  for (const change of changes) {
    const stored = APPEARANCE_STORED_FIELD[change.field];
    set[stored] =
      change.field === 'websiteTheme'
        ? nextWebsiteTheme(change.after as WebsiteThemeId, adminId, now)
        : change.field === 'accent'
          ? nextTheme(change.after as ThemeId, adminId, now)
          : change.field === 'font'
            ? nextFont(change.after as FontId, adminId, now)
            : nextPlatformName(change.after, adminId, now);
  }
  return { $set: set };
}

/** The one update that puts every changed field back as it was (or removes it when it was not stored). */
export function appearanceRevert(changes: readonly AppearanceChange[], previous: Doc): Doc {
  const set: Doc = {};
  const unset: Doc = {};
  for (const change of changes) {
    const stored = APPEARANCE_STORED_FIELD[change.field];
    const revert =
      change.field === 'websiteTheme'
        ? websiteThemeRevert(previous[stored])
        : change.field === 'accent'
          ? themeRevert(previous[stored])
          : change.field === 'font'
            ? fontRevert(previous[stored])
            : platformNameRevert(previous[stored]);
    if ('$unset' in revert) unset[stored] = 1;
    else set[stored] = previous[stored];
  }
  const update: Doc = {};
  if (Object.keys(set).length > 0) update.$set = set;
  if (Object.keys(unset).length > 0) update.$unset = unset;
  return update;
}

const APPEARANCE_FIELD_LABEL: Record<AppearanceField, string> = { websiteTheme: 'Website theme', accent: 'Accent', font: 'Font pairing', platformName: 'Platform name' };

/**
 * The details of the one audit entry: the reason, the changed fields, and for each its old and new value with the action name it had as a single save. `note` is the same
 * in one readable line, because that is what the console's audit list shows ("Website theme: dusk to editorial; Accent: claude to caffeine").
 */
export function appearanceAuditDetails(changes: readonly AppearanceChange[], reason: string | null): Doc {
  return {
    reason,
    note: changes.map((c) => `${APPEARANCE_FIELD_LABEL[c.field]}: ${c.before} to ${c.after}`).join('; '),
    changed: changes.map((c) => c.field),
    changes: Object.fromEntries(changes.map((c) => [c.field, { action: APPEARANCE_FIELD_ACTION[c.field], before: c.before, after: c.after }])),
  };
}
