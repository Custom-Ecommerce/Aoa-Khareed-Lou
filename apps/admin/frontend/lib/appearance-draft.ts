import { parsePlatformName } from "@markaz/contracts/brand";
import { THEMES, WEBSITE_THEMES, fontPairing, type FontId, type ThemeId, type WebsiteThemeId } from "@markaz/design-tokens";
import type { AdminPlatformAppearance, AppearanceChanges, AppearanceField } from "@/lib/api/client";

/**
 * The Appearance page keeps one DRAFT of its four choices. The cards only edit the draft; nothing is applied to the console and nothing is saved until the one
 * "Save appearance" button sends the fields that differ from what is saved, in one request.
 */
export interface AppearanceDraft {
  websiteTheme: WebsiteThemeId;
  accent: ThemeId;
  font: FontId;
  /** The text as typed; it is trimmed and checked (parsePlatformName) when compared and when sent. */
  platformName: string;
}

export interface AppearanceRow {
  field: AppearanceField;
  label: string;
  from: string;
  to: string;
}

export const APPEARANCE_FIELD_LABEL: Record<AppearanceField, string> = {
  websiteTheme: "Website theme",
  accent: "Accent",
  font: "Font pairing",
  platformName: "Platform name",
};

/** The draft that equals what is saved. */
export function draftOf(saved: AdminPlatformAppearance): AppearanceDraft {
  return { websiteTheme: saved.websiteTheme.value, accent: saved.accent.value, font: saved.font.value, platformName: saved.platformName.value };
}

export interface AppearanceDiff {
  /** What one save sends: only the fields that differ. */
  changes: AppearanceChanges;
  /** The same, for the "unsaved changes" summary, in page order. */
  rows: AppearanceRow[];
  /** The platform name is typed text: why it cannot be saved, or null. A name equal to the saved one is never an error. */
  nameError: string | null;
}

/** The fields of `draft` that differ from `saved`. A name that is only spaced differently from the saved one is not a change. */
export function appearanceDiff(saved: AdminPlatformAppearance, draft: AppearanceDraft): AppearanceDiff {
  const changes: AppearanceChanges = {};
  const rows: AppearanceRow[] = [];
  const labelOf = (list: ReadonlyArray<{ id: string; label: string }>, id: string): string => list.find((item) => item.id === id)?.label ?? id;
  if (draft.websiteTheme !== saved.websiteTheme.value) {
    changes.websiteTheme = draft.websiteTheme;
    rows.push({ field: "websiteTheme", label: APPEARANCE_FIELD_LABEL.websiteTheme, from: labelOf(WEBSITE_THEMES, saved.websiteTheme.value), to: labelOf(WEBSITE_THEMES, draft.websiteTheme) });
  }
  if (draft.accent !== saved.accent.value) {
    changes.accent = draft.accent;
    rows.push({ field: "accent", label: APPEARANCE_FIELD_LABEL.accent, from: labelOf(THEMES, saved.accent.value), to: labelOf(THEMES, draft.accent) });
  }
  if (draft.font !== saved.font.value) {
    changes.font = draft.font;
    rows.push({ field: "font", label: APPEARANCE_FIELD_LABEL.font, from: fontPairing(saved.font.value).label, to: fontPairing(draft.font).label });
  }
  let nameError: string | null = null;
  const parsed = parsePlatformName(draft.platformName);
  if (parsed.ok) {
    if (parsed.name !== saved.platformName.value) {
      changes.platformName = parsed.name;
      rows.push({ field: "platformName", label: APPEARANCE_FIELD_LABEL.platformName, from: saved.platformName.value, to: parsed.name });
    }
  } else if (draft.platformName !== saved.platformName.value) {
    nameError = parsed.message;
  }
  return { changes, rows, nameError };
}

/** "Website theme: Dusk to Editorial; Accent: Claude to Caffeine", the text of the summary and of the screen reader's status line. */
export function summarizeRows(rows: readonly AppearanceRow[]): string {
  return rows.map((row) => `${row.label}: ${row.from} to ${row.to}`).join("; ");
}

/** "Last changed 15 Dec 2026, 6:10 pm by Name." for a saved setting, or `unsaved` (what applies instead) when nobody has saved it. */
export function lastChangedText(setting: { isDefault: boolean; updatedAt: string | null; updatedBy: string | null }, unsaved: string): string {
  if (setting.isDefault) return unsaved;
  if (setting.updatedAt === null) return "";
  const when = new Date(setting.updatedAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
  return `Last changed ${when}${setting.updatedBy !== null ? " by " + setting.updatedBy : ""}.`;
}
