import { PLATFORM_NAME_DEFAULT } from '@markaz/contracts/brand';
import { AdminHttpError, errorResponse } from '@/lib/admin-auth';
import { SETTINGS_GLOBAL_TYPE } from '@/lib/admin-commission';
import { themeEditorName } from '@/lib/admin-platform-theme';
import {
  PLATFORM_NAME_FIELD,
  PLATFORM_NAME_NOT_RECORDED,
  PLATFORM_NAME_NOT_UNDONE,
  PLATFORM_NAME_REVALIDATE_TAGS,
  nextPlatformName,
  parsePlatformNameUpdate,
  platformNameRevert,
  platformNameSteps,
  readStoredPlatformName,
} from '@/lib/admin-platform-name';
import { resetPlatformNameCache } from '@/lib/platform-name-read';
import { authorizeAdmin, NO_STORE, requirePolicy } from '@/lib/admin-session';
import { NOT_SET_UP_MESSAGE } from '@/lib/admin-settings';
import type { Doc } from '@/lib/admin-stores';
import { adminCan, assertCan, PlatformSettingsModel } from '@/lib/workspace';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function findSettings(): Promise<Doc> {
  const found = (await PlatformSettingsModel.findOne({ globalType: SETTINGS_GLOBAL_TYPE } as never).select(PLATFORM_NAME_FIELD).lean()) as unknown as Doc | null;
  if (!found) throw new AdminHttpError(404, NOT_SET_UP_MESSAGE);
  return found;
}

async function view(raw: unknown, admin: { adminLevel: string }, extra: Record<string, unknown> = {}): Promise<Response> {
  const stored = readStoredPlatformName(raw);
  return Response.json(
    {
      name: stored.name,
      defaultName: PLATFORM_NAME_DEFAULT,
      isDefault: stored.isDefault,
      canEdit: adminCan(admin.adminLevel, 'settings.appearance.write'),
      updatedAt: stored.updatedAt,
      updatedBy: await themeEditorName(stored.updatedBy),
      ...extra,
    },
    { status: 200, headers: NO_STORE },
  );
}

/** GET /api/admin/platform-name (Sprint 15 phase 7B). The platform's name, who set it, and whether this admin may change it. */
export async function GET(request: Request): Promise<Response> {
  try {
    const admin = await authorizeAdmin(request, 'settings.read');
    requirePolicy(() => assertCan('admin', 'read', 'platformSettings'));
    const found = await findSettings();
    return await view(found[PLATFORM_NAME_FIELD], admin);
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * PUT /api/admin/platform-name. Owner level only (settings.appearance.write, the same as the accent, the font and the website theme). Body: { name, reason? }.
 * The name is trimmed and must be 2 to 40 characters of plain text (422 otherwise; no HTML). Audited (platform_name.update) with the name before and after; if the
 * audit entry cannot be written the change is put back and the call fails. After a saved change the marketing site is asked to drop its cached look so the pages
 * change at once (`revalidated` says whether it accepted; if not, the site picks the change up within its one-minute safety net).
 *
 *   200 the new view   400 JSON   403 not an owner   404 settings not set up   422 not a valid name
 */
export async function PUT(request: Request): Promise<Response> {
  try {
    const admin = await authorizeAdmin(request, 'settings.appearance.write');
    requirePolicy(() => assertCan('admin', 'update', 'platformSettings', [PLATFORM_NAME_FIELD]));

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new AdminHttpError(400, 'Body must be JSON');
    }
    const parsed = parsePlatformNameUpdate(raw);
    if (!parsed.ok) return Response.json({ error: 'Invalid request', issues: parsed.issues }, { status: 422, headers: NO_STORE });

    const found = await findSettings();
    const id = String(found._id);
    const previous = found[PLATFORM_NAME_FIELD];
    const before = readStoredPlatformName(previous);
    if (before.name === parsed.name && !before.isDefault) return await view(previous, admin);

    const next = nextPlatformName(parsed.name, admin.userId, new Date());
    const applied = (await PlatformSettingsModel.findOneAndUpdate({ _id: id } as never, { $set: { [PLATFORM_NAME_FIELD]: next } } as never, { new: true })
      .select(PLATFORM_NAME_FIELD)
      .lean()) as unknown as Doc | null;
    if (!applied) throw new AdminHttpError(404, NOT_SET_UP_MESSAGE);

    try {
      await platformNameSteps.audit('platform_name.update', 'platformSettings', id, admin.userId, { reason: parsed.reason, before: before.name, after: parsed.name });
    } catch (err) {
      const reverted = await PlatformSettingsModel.updateOne({ _id: id } as never, platformNameRevert(previous) as never).then(
        (r) => r.matchedCount === 1,
        () => false,
      );
      console.error('platform name update rolled back:', err instanceof Error ? err.message : 'unknown error');
      throw new AdminHttpError(500, reverted ? PLATFORM_NAME_NOT_RECORDED : PLATFORM_NAME_NOT_UNDONE);
    }

    resetPlatformNameCache();
    const revalidated = await platformNameSteps.revalidate([...PLATFORM_NAME_REVALIDATE_TAGS]).catch(() => false);
    return await view(applied[PLATFORM_NAME_FIELD], admin, { revalidated });
  } catch (err) {
    return errorResponse(err);
  }
}
