import { PLATFORM_NAME_DEFAULT } from '@markaz/contracts/brand';
import { PLATFORM_APPEARANCE_TAG } from '@markaz/design-tokens';
import { AdminHttpError, errorResponse } from '@/lib/admin-auth';
import { SETTINGS_GLOBAL_TYPE } from '@/lib/admin-commission';
import {
  APPEARANCE_AUDIT_ACTION,
  APPEARANCE_FIELDS,
  APPEARANCE_NOTHING_TO_SAVE,
  APPEARANCE_NOT_RECORDED,
  APPEARANCE_NOT_UNDONE,
  APPEARANCE_STORED_FIELD,
  appearanceAuditDetails,
  appearanceChangesAgainst,
  appearanceRevert,
  appearanceSteps,
  appearanceWrite,
  parseAppearanceUpdate,
} from '@/lib/admin-platform-appearance';
import { FONT_FIELD, readStoredFont } from '@/lib/admin-platform-font';
import { PLATFORM_NAME_FIELD, readStoredPlatformName } from '@/lib/admin-platform-name';
import { THEME_FIELD, readStoredTheme, themeEditorName } from '@/lib/admin-platform-theme';
import { WEBSITE_THEME_FIELD, readStoredWebsiteTheme, websiteThemePreviewLinks } from '@/lib/admin-platform-website-theme';
import { resetPlatformNameCache } from '@/lib/platform-name-read';
import { authorizeAdmin, NO_STORE, requirePolicy } from '@/lib/admin-session';
import { NOT_SET_UP_MESSAGE } from '@/lib/admin-settings';
import type { Doc } from '@/lib/admin-stores';
import { adminCan, assertCan, PlatformSettingsModel } from '@/lib/workspace';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STORED_FIELDS = APPEARANCE_FIELDS.map((field) => APPEARANCE_STORED_FIELD[field]);

async function findSettings(): Promise<Doc> {
  const found = (await PlatformSettingsModel.findOne({ globalType: SETTINGS_GLOBAL_TYPE } as never).select(STORED_FIELDS.join(' ')).lean()) as unknown as Doc | null;
  if (!found) throw new AdminHttpError(404, NOT_SET_UP_MESSAGE);
  return found;
}

/** The four settings as the Appearance page shows them, who last changed each, and whether this admin may change them. */
async function view(settings: Doc, admin: { adminLevel: string }, extra: Record<string, unknown> = {}): Promise<Response> {
  const website = readStoredWebsiteTheme(settings[WEBSITE_THEME_FIELD]);
  const accent = readStoredTheme(settings[THEME_FIELD]);
  const font = readStoredFont(settings[FONT_FIELD]);
  const name = readStoredPlatformName(settings[PLATFORM_NAME_FIELD]);
  const editors = [...new Set([website.updatedBy, accent.updatedBy, font.updatedBy, name.updatedBy].filter((id): id is string => id !== null))];
  const names = new Map(await Promise.all(editors.map(async (id) => [id, await themeEditorName(id)] as const)));
  const by = (id: string | null): string | null => (id === null ? null : (names.get(id) ?? null));
  return Response.json(
    {
      canEdit: adminCan(admin.adminLevel, 'settings.appearance.write'),
      websiteTheme: { value: website.theme, isDefault: website.isDefault, updatedAt: website.updatedAt, updatedBy: by(website.updatedBy) },
      accent: { value: accent.theme, isDefault: accent.isDefault, updatedAt: accent.updatedAt, updatedBy: by(accent.updatedBy) },
      font: { value: font.font, isDefault: font.isDefault, updatedAt: font.updatedAt, updatedBy: by(font.updatedBy) },
      platformName: { value: name.name, defaultName: PLATFORM_NAME_DEFAULT, isDefault: name.isDefault, updatedAt: name.updatedAt, updatedBy: by(name.updatedBy) },
      previews: websiteThemePreviewLinks(process.env.STOREFRONT_URL),
      ...extra,
    },
    { status: 200, headers: NO_STORE },
  );
}

/** GET /api/admin/platform-appearance. The website theme, accent, font pairing and platform name in one answer, with who changed each and whether this admin may change them. */
export async function GET(request: Request): Promise<Response> {
  try {
    const admin = await authorizeAdmin(request, 'settings.read');
    requirePolicy(() => assertCan('admin', 'read', 'platformSettings'));
    return await view(await findSettings(), admin);
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * PUT /api/admin/platform-appearance. The whole Appearance page in one save. Owner level only (settings.appearance.write, as the four single-field routes
 * it replaces). Body: { websiteTheme?, accent?, font?, platformName?, reason? }, only the fields that changed.
 *
 * All-or-nothing: every field is checked first (a bad one is 422 and nothing is saved), the changed fields are written in ONE update of the settings document, ONE
 * audit entry (platform_appearance.update) lists each with its old and new value and the action name it had as a single save, and if that entry cannot be written
 * every field is put back and the call fails. After a saved change the marketing site is asked ONCE to drop its cached look (`revalidated` says whether it
 * accepted; if not, the site picks the change up within its one-minute safety net). A field equal to what is stored is not a change; when nothing changes the call
 * answers 200 with `changed: []` and writes nothing.
 *
 *   200 the new view and `changed`   400 not JSON, or no field sent   403 not an owner   404 settings not set up   422 a field is not valid
 */
export async function PUT(request: Request): Promise<Response> {
  try {
    const admin = await authorizeAdmin(request, 'settings.appearance.write');

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new AdminHttpError(400, 'Body must be JSON');
    }
    const parsed = parseAppearanceUpdate(raw);
    if (!parsed.ok) return Response.json({ error: 'Invalid request', issues: parsed.issues }, { status: 422, headers: NO_STORE });
    const sent = APPEARANCE_FIELDS.filter((field) => parsed.changes[field] !== undefined);
    if (sent.length === 0) throw new AdminHttpError(400, APPEARANCE_NOTHING_TO_SAVE);
    requirePolicy(() => assertCan('admin', 'update', 'platformSettings', sent.map((field) => APPEARANCE_STORED_FIELD[field])));

    const found = await findSettings();
    const id = String(found._id);
    const changes = appearanceChangesAgainst(found, parsed.changes);
    if (changes.length === 0) return await view(found, admin, { changed: [] });

    const applied = (await PlatformSettingsModel.findOneAndUpdate({ _id: id } as never, appearanceWrite(changes, admin.userId, new Date()) as never, { new: true })
      .select(STORED_FIELDS.join(' '))
      .lean()) as unknown as Doc | null;
    if (!applied) throw new AdminHttpError(404, NOT_SET_UP_MESSAGE);

    try {
      await appearanceSteps.audit(APPEARANCE_AUDIT_ACTION, 'platformSettings', id, admin.userId, appearanceAuditDetails(changes, parsed.reason));
    } catch (err) {
      const reverted = await PlatformSettingsModel.updateOne({ _id: id } as never, appearanceRevert(changes, found) as never).then(
        (r) => r.matchedCount === 1,
        () => false,
      );
      console.error('platform appearance update rolled back:', err instanceof Error ? err.message : 'unknown error');
      throw new AdminHttpError(500, reverted ? APPEARANCE_NOT_RECORDED : APPEARANCE_NOT_UNDONE);
    }

    if (changes.some((c) => c.field === 'platformName')) resetPlatformNameCache();
    const revalidated = await appearanceSteps.revalidate([PLATFORM_APPEARANCE_TAG]).catch(() => false);
    return await view(applied, admin, { changed: changes.map((c) => c.field), revalidated });
  } catch (err) {
    return errorResponse(err);
  }
}
