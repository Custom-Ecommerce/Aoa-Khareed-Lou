import { PLATFORM_APPEARANCE_TAG } from '@markaz/design-tokens';
import { AdminHttpError, errorResponse } from '@/lib/admin-auth';
import { SETTINGS_GLOBAL_TYPE } from '@/lib/admin-commission';
import { themeEditorName } from '@/lib/admin-platform-theme';
import {
  WEBSITE_THEME_FIELD,
  WEBSITE_THEME_NOT_RECORDED,
  WEBSITE_THEME_NOT_UNDONE,
  nextWebsiteTheme,
  parseWebsiteThemeUpdate,
  readStoredWebsiteTheme,
  websiteThemePreviewLinks,
  websiteThemeRevert,
  websiteThemeSteps,
} from '@/lib/admin-platform-website-theme';
import { authorizeAdmin, NO_STORE, requirePolicy } from '@/lib/admin-session';
import { NOT_SET_UP_MESSAGE } from '@/lib/admin-settings';
import type { Doc } from '@/lib/admin-stores';
import { adminCan, assertCan, PlatformSettingsModel } from '@/lib/workspace';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function findSettings(): Promise<Doc> {
  const found = (await PlatformSettingsModel.findOne({ globalType: SETTINGS_GLOBAL_TYPE } as never).select(WEBSITE_THEME_FIELD).lean()) as unknown as Doc | null;
  if (!found) throw new AdminHttpError(404, NOT_SET_UP_MESSAGE);
  return found;
}

async function view(raw: unknown, admin: { adminLevel: string }, extra: Record<string, unknown> = {}): Promise<Response> {
  const stored = readStoredWebsiteTheme(raw);
  return Response.json(
    {
      theme: stored.theme,
      isDefault: stored.isDefault,
      canEdit: adminCan(admin.adminLevel, 'settings.appearance.write'),
      updatedAt: stored.updatedAt,
      updatedBy: await themeEditorName(stored.updatedBy),
      previews: websiteThemePreviewLinks(process.env.STOREFRONT_URL),
      ...extra,
    },
    { status: 200, headers: NO_STORE },
  );
}

/** GET /api/admin/platform-website-theme (Sprint 15 phase 7). The marketing website's theme, who set it, and whether this admin may change it. */
export async function GET(request: Request): Promise<Response> {
  try {
    const admin = await authorizeAdmin(request, 'settings.read');
    requirePolicy(() => assertCan('admin', 'read', 'platformSettings'));
    const found = await findSettings();
    return await view(found[WEBSITE_THEME_FIELD], admin);
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * PUT /api/admin/platform-website-theme. Owner level only (settings.appearance.write, the same as the accent and the font). Body: { theme, reason? }. The theme
 * must be one of dusk, editorial, playful (422 otherwise). Audited (platform_website_theme.update) with the theme before and after; if the audit entry cannot
 * be written the change is put back and the call fails. After a saved change the marketing site is asked to drop its cached look so the pages change at once
 * (`revalidated` says whether it accepted; if not, the site picks the change up within its one-minute safety net).
 *
 *   200 the new view   400 JSON   403 not an owner   404 settings not set up   422 not a known theme
 */
export async function PUT(request: Request): Promise<Response> {
  try {
    const admin = await authorizeAdmin(request, 'settings.appearance.write');
    requirePolicy(() => assertCan('admin', 'update', 'platformSettings', [WEBSITE_THEME_FIELD]));

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new AdminHttpError(400, 'Body must be JSON');
    }
    const parsed = parseWebsiteThemeUpdate(raw);
    if (!parsed.ok) return Response.json({ error: 'Invalid request', issues: parsed.issues }, { status: 422, headers: NO_STORE });

    const found = await findSettings();
    const id = String(found._id);
    const previous = found[WEBSITE_THEME_FIELD];
    const before = readStoredWebsiteTheme(previous);
    if (before.theme === parsed.theme && !before.isDefault) return await view(previous, admin);

    const next = nextWebsiteTheme(parsed.theme, admin.userId, new Date());
    const applied = (await PlatformSettingsModel.findOneAndUpdate({ _id: id } as never, { $set: { [WEBSITE_THEME_FIELD]: next } } as never, { new: true })
      .select(WEBSITE_THEME_FIELD)
      .lean()) as unknown as Doc | null;
    if (!applied) throw new AdminHttpError(404, NOT_SET_UP_MESSAGE);

    try {
      await websiteThemeSteps.audit('platform_website_theme.update', 'platformSettings', id, admin.userId, { reason: parsed.reason, before: before.theme, after: parsed.theme });
    } catch (err) {
      const reverted = await PlatformSettingsModel.updateOne({ _id: id } as never, websiteThemeRevert(previous) as never).then(
        (r) => r.matchedCount === 1,
        () => false,
      );
      console.error('platform website theme update rolled back:', err instanceof Error ? err.message : 'unknown error');
      throw new AdminHttpError(500, reverted ? WEBSITE_THEME_NOT_RECORDED : WEBSITE_THEME_NOT_UNDONE);
    }

    const revalidated = await websiteThemeSteps.revalidate([PLATFORM_APPEARANCE_TAG]).catch(() => false);
    return await view(applied[WEBSITE_THEME_FIELD], admin, { revalidated });
  } catch (err) {
    return errorResponse(err);
  }
}
