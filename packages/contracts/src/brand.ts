/**
 * Sprint 15 phase 7B: the ONE source of the platform's name.
 *
 * The built-in default is "AoaKhareedLou" (one word, capital A, K and L). The owner can change the name in the admin console (Settings, Appearance, Platform name,
 * stored as platformName.name in the platform settings document); every place that shows the platform's name to a person (the marketing site's header, footer, titles
 * and share cards, the seller portal and the admin console, the e-mails) reads it through this module, and falls back to the default when the setting is missing,
 * invalid or cannot be read. Texts that were already generated or stored (legal pages, saved e-mail templates, printed documents) keep the name they were made with.
 *
 * Internal names are NOT the brand and are never taken from here: the npm scope @markaz/*, package and folder names, the cookie names (mz-*), database and
 * collection names, environment variable names, internal route names and the repository name. check:brand (scripts/check-brand.mjs) lists them as "kept on purpose".
 */

export const PLATFORM_NAME_DEFAULT = 'AoaKhareedLou';
/** For tight places (an app icon label, a tab): the same as the name until the owner decides on a shorter form. */
export const PLATFORM_SHORT_NAME_DEFAULT = 'AoaKhareedLou';
export const PLATFORM_NAME_MIN_LENGTH = 2;
export const PLATFORM_NAME_MAX_LENGTH = 40;

export type PlatformNameResult = { ok: true; name: string } | { ok: false; message: string };

const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

/**
 * Checks a name an admin typed. Trimmed, inner runs of spaces collapsed to one, 2 to 40 characters, plain text only: no HTML (no < or >), no template markers
 * ({{ }}), no control characters, and at least one letter or digit.
 */
export function parsePlatformName(raw: unknown): PlatformNameResult {
  if (typeof raw !== 'string') return { ok: false, message: 'The platform name must be text' };
  const name = raw.trim().replace(/\s+/g, ' ');
  const length = Array.from(name).length;
  if (length < PLATFORM_NAME_MIN_LENGTH || length > PLATFORM_NAME_MAX_LENGTH) {
    return { ok: false, message: `The platform name must be ${PLATFORM_NAME_MIN_LENGTH} to ${PLATFORM_NAME_MAX_LENGTH} characters` };
  }
  if (/[<>]/.test(name)) return { ok: false, message: 'The platform name cannot contain < or >' };
  if (name.includes('{{') || name.includes('}}')) return { ok: false, message: 'The platform name cannot contain {{ or }}' };
  if (CONTROL.test(name)) return { ok: false, message: 'The platform name cannot contain control characters' };
  if (!/[\p{L}\p{N}]/u.test(name)) return { ok: false, message: 'The platform name needs at least one letter or digit' };
  return { ok: true, name };
}

/** A stored or received value read safely: the valid name, or null (never throws). */
export function normalizePlatformName(raw: unknown): string | null {
  const parsed = parsePlatformName(raw);
  return parsed.ok ? parsed.name : null;
}

/** The name to show: the valid value, else the built-in default. */
export function platformNameOrDefault(raw: unknown): string {
  return normalizePlatformName(raw) ?? PLATFORM_NAME_DEFAULT;
}

/**
 * Puts the live name where a built-in text carries the default (the glue of the e-mails and notices passes strings such as "AoaKhareedLou admin"). Only the whole
 * default word is replaced.
 */
export function applyPlatformName(text: string, name: string): string {
  const live = platformNameOrDefault(name);
  return live === PLATFORM_NAME_DEFAULT ? text : text.split(PLATFORM_NAME_DEFAULT).join(live);
}

/**
 * The logo mark (the letter A built as a shop doorway, with a hang-tag hole), one path in a 64 x 64 box, fill-rule evenodd. The one source for every screen that draws it
 * (the marketing site, the seller portal, the admin console); brand/build-brand.mjs writes the SVG files from the same path and a test keeps the two equal.
 */
export const LOGO_MARK_PATH =
  'M28 10H36Q38.5 10 39.4 12.3L57.6 52.6Q59 56 55 56H43V43A11 11 0 0 0 21 43V56H9Q5 56 6.4 52.6L24.6 12.3Q25.5 10 28 10ZM32 18a4 4 0 1 0 0 8a4 4 0 1 0 0-8Z';
/** Where the mark sits on its rounded tile (scaled to 75 % and centred). */
export const LOGO_TILE_TRANSFORM = 'translate(8 7.25) scale(0.75)';
