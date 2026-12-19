/**
 * Sprint 15 phase 5 (phase 6: the owner's five): the five font pairings of the platform UI (marketing site, seller portal, admin console), the second axis
 * beside the accent. One list, used by the admin picker, the user menu, the public endpoint's whitelist, the CSS generator (scripts/build-fonts.mjs) and every
 * layout. Every pairing is one heading face with Plus Jakarta Sans for text and UI.
 *
 * NOT here: the seller STOREFRONT fonts. A store keeps its theme's own faces.
 *
 * All faces are self-hosted (fonts/<folder>/, each with its licence beside it, all SIL Open Font License 1.1, taken from the Fontsource packages) and served by
 * each app from /mz-fonts/v1/. A browser downloads a face only when the page uses it, so only the active pairing's files load.
 */

export const FONT_IDS = ['playfair', 'corben', 'rozha', 'cinzel', 'lora'] as const;
export type FontId = (typeof FONT_IDS)[number];

/** Used when nothing else is chosen, and whenever a lookup fails. */
export const DEFAULT_FONT_ID: FontId = 'playfair';

/**
 * Phase 6: pairings that no longer exist, and what a value stored before (the platform setting or a user's mz-font cookie) is read as. A pairing whose heading
 * face lives on maps to it; the others are simply unknown, which means the platform default. Read stored or sent ids through normalizeFontId, never by hand.
 */
export const LEGACY_FONT_IDS: Readonly<Record<string, FontId>> = { classic: 'playfair', editorial: 'lora' };

/** Where the apps serve the font files from. A changed file gets a new folder, so the files can be cached for a year. */
export const FONT_PUBLIC_PATH = '/mz-fonts/v1/';

export interface FontFile {
  /** The file name under fonts/<folder>/ and under /mz-fonts/v1/. */
  file: string;
  weight: string;
  subset: 'latin' | 'latin-ext' | 'arabic';
}

export interface FontFamily {
  /** The CSS family name, prefixed so a font installed on the visitor's machine is never mistaken for ours. */
  css: string;
  name: string;
  folder: string;
  files: readonly FontFile[];
  /**
   * A local font scaled to take the same room as the web font, so nothing moves when the web font arrives. `regular` and `strong` are size-adjust percentages
   * (width of the web face over the local face, measured in a browser: regular text against the local regular face, and headings in the weight the pairing
   * uses against the local bold face). `ascent`, `descent` and `lineGap` are the web font's own metrics in percent of the em; the generator divides them by the
   * size-adjust. null for the mono and Urdu faces.
   */
  fallback: { local: 'Arial' | 'Times New Roman'; regular: number; strong: number; ascent: number; descent: number; lineGap: number } | null;
}

const variable = (folder: string, weight: string): FontFile[] => [
  { file: `${folder}-latin-wght-normal.woff2`, weight, subset: 'latin' },
  { file: `${folder}-latin-ext-wght-normal.woff2`, weight, subset: 'latin-ext' },
];

const statics = (folder: string, weights: readonly string[]): FontFile[] =>
  weights.flatMap((weight) => [
    { file: `${folder}-latin-${weight}-normal.woff2`, weight, subset: 'latin' as const },
    { file: `${folder}-latin-ext-${weight}-normal.woff2`, weight, subset: 'latin-ext' as const },
  ]);

// Fallback numbers: Playfair and Lora as measured in phase 5 on the marketing site's text; the phase 6 faces measured the same way in Edge on 2026-12-10.
export const FONT_FAMILIES = {
  playfair: { css: 'MZ Playfair Display', name: 'Playfair Display', folder: 'playfair-display', files: variable('playfair-display', '400 900'), fallback: { local: 'Times New Roman', regular: 111.34, strong: 106.97, ascent: 108.2, descent: 25.1, lineGap: 0 } },
  corben: { css: 'MZ Corben', name: 'Corben', folder: 'corben', files: statics('corben', ['400', '700']), fallback: { local: 'Arial', regular: 104.31, strong: 135.22, ascent: 138, descent: 47, lineGap: 0 } },
  rozha: { css: 'MZ Rozha One', name: 'Rozha One', folder: 'rozha-one', files: statics('rozha-one', ['400']), fallback: { local: 'Times New Roman', regular: 116.35, strong: 116, ascent: 100, descent: 42, lineGap: 0 } },
  cinzel: { css: 'MZ Cinzel', name: 'Cinzel', folder: 'cinzel', files: variable('cinzel', '400 900'), fallback: { local: 'Times New Roman', regular: 137.47, strong: 131.74, ascent: 98, descent: 37, lineGap: 0 } },
  lora: { css: 'MZ Lora', name: 'Lora', folder: 'lora', files: variable('lora', '400 700'), fallback: { local: 'Times New Roman', regular: 115.52, strong: 110, ascent: 100.6, descent: 27.4, lineGap: 0 } },
  jakarta: { css: 'MZ Plus Jakarta Sans', name: 'Plus Jakarta Sans', folder: 'plus-jakarta-sans', files: variable('plus-jakarta-sans', '200 800'), fallback: { local: 'Arial', regular: 104.19, strong: 98.79, ascent: 104, descent: 22, lineGap: 0 } },
  mono: { css: 'MZ JetBrains Mono', name: 'JetBrains Mono', folder: 'jetbrains-mono', files: variable('jetbrains-mono', '100 800'), fallback: null },
  urdu: { css: 'MZ Noto Naskh Arabic', name: 'Noto Naskh Arabic', folder: 'noto-naskh-arabic', files: [{ file: 'noto-naskh-arabic-arabic-wght-normal.woff2', weight: '400 700', subset: 'arabic' }], fallback: null },
} as const satisfies Record<string, FontFamily>;

export type FontFamilyKey = keyof typeof FONT_FAMILIES;

/** The type scale of one pairing. Sizes may be fluid (clamp); weights and line heights suit the heading face. */
export interface TypeScale {
  display: string;
  h1: string;
  h2: string;
  h3: string;
  body: string;
  small: string;
  headingWeight: number;
  headingLeading: number;
  headingTracking: string;
  textLeading: number;
}

export interface FontPairing {
  id: FontId;
  label: string;
  description: string;
  heading: FontFamilyKey;
  text: FontFamilyKey;
  /**
   * Where the heading face is used. 'all': display, h1 and every title of 20 px and up. 'display': only display text and h1 (and .font-heading at 30 px and up);
   * smaller titles use the text face. For Cinzel (capitals style, short titles only) and Rozha One (one weight, a display face).
   */
  reach: 'all' | 'display';
  scale: TypeScale;
}

const TEXT_SIZES = { body: '1rem', small: '0.875rem', textLeading: 1.62 } as const;

export const FONT_PAIRINGS: readonly FontPairing[] = [
  {
    id: 'playfair',
    label: 'Playfair Display',
    description: 'Playfair Display headings with Plus Jakarta Sans text. High contrast and elegant. The default.',
    heading: 'playfair',
    text: 'jakarta',
    reach: 'all',
    scale: { display: 'clamp(2.375rem, 1.65rem + 3.2vw, 3.875rem)', h1: 'clamp(2rem, 1.6rem + 1.8vw, 3rem)', h2: 'clamp(1.625rem, 1.4rem + 1vw, 2.25rem)', h3: '1.3125rem', ...TEXT_SIZES, headingWeight: 700, headingLeading: 1.12, headingTracking: '-0.01em' },
  },
  {
    id: 'corben',
    label: 'Corben',
    description: 'Corben headings with Plus Jakarta Sans text. Round, friendly and wide.',
    heading: 'corben',
    text: 'jakarta',
    reach: 'all',
    // Corben is wide: every heading step is a little smaller so lines break where the other pairings break.
    scale: { display: 'clamp(2.0625rem, 1.45rem + 2.7vw, 3.375rem)', h1: 'clamp(1.8125rem, 1.45rem + 1.6vw, 2.625rem)', h2: 'clamp(1.4375rem, 1.25rem + 0.85vw, 2rem)', h3: '1.1875rem', ...TEXT_SIZES, headingWeight: 700, headingLeading: 1.16, headingTracking: '-0.015em' },
  },
  {
    id: 'rozha',
    label: 'Rozha One',
    description: 'Rozha One for large titles with Plus Jakarta Sans for everything else. Dramatic, for display only.',
    heading: 'rozha',
    text: 'jakarta',
    reach: 'display',
    // One weight (400): bold is never faked. Large sizes only; h2 and h3 are set in Plus Jakarta Sans.
    scale: { display: 'clamp(2.5rem, 1.7rem + 3.5vw, 4.125rem)', h1: 'clamp(2.125rem, 1.7rem + 1.9vw, 3.125rem)', h2: 'clamp(1.5rem, 1.3rem + 0.9vw, 2.125rem)', h3: '1.25rem', ...TEXT_SIZES, headingWeight: 400, headingLeading: 1.08, headingTracking: '0em' },
  },
  {
    id: 'cinzel',
    label: 'Cinzel',
    description: 'Cinzel capitals for short titles with Plus Jakarta Sans for everything else. Classical and formal.',
    heading: 'cinzel',
    text: 'jakarta',
    reach: 'display',
    // Capitals style: a little smaller and opened up, short titles only; h2 and h3 are set in Plus Jakarta Sans.
    scale: { display: 'clamp(2rem, 1.45rem + 2.4vw, 3.25rem)', h1: 'clamp(1.75rem, 1.4rem + 1.5vw, 2.5rem)', h2: 'clamp(1.5rem, 1.3rem + 0.9vw, 2.125rem)', h3: '1.25rem', ...TEXT_SIZES, headingWeight: 600, headingLeading: 1.18, headingTracking: '0.02em' },
  },
  {
    id: 'lora',
    label: 'Lora',
    description: 'Lora headings with Plus Jakarta Sans text. Bookish and calm.',
    heading: 'lora',
    text: 'jakarta',
    reach: 'all',
    scale: { display: 'clamp(2.25rem, 1.55rem + 3.1vw, 3.625rem)', h1: 'clamp(1.9375rem, 1.55rem + 1.7vw, 2.875rem)', h2: 'clamp(1.5625rem, 1.35rem + 0.95vw, 2.1875rem)', h3: '1.3125rem', ...TEXT_SIZES, headingWeight: 600, headingLeading: 1.16, headingTracking: '-0.01em' },
  },
];

/** The words every font card shows, so the five are compared on the same text. "Rs. 2,600" is a sample of a price format, not an offer. */
export const FONT_SAMPLE = {
  heading: 'Your store, your way',
  body: 'Orders, delivery and payments in one place. Clear words and numbers that line up.',
  price: 'Rs. 2,600',
  urdu: 'اپنی دکان آن لائن چلائیں',
} as const;

export function isFontId(value: unknown): value is FontId {
  return typeof value === 'string' && (FONT_IDS as readonly string[]).includes(value);
}

/** A stored or sent pairing id as it is shown today: a current id as it is, a removed one as its replacement when it has one, anything else null. */
export function normalizeFontId(value: unknown): FontId | null {
  if (isFontId(value)) return value;
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LEGACY_FONT_IDS, value) ? LEGACY_FONT_IDS[value]! : null;
}

export function fontPairing(id: FontId): FontPairing {
  return FONT_PAIRINGS.find((pairing) => pairing.id === id) ?? FONT_PAIRINGS[0]!;
}

/** The cookie a user's own choice is kept in: just the pairing id. */
export const FONT_COOKIE = 'mz-font';
const FONT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** A removed pairing reads as its replacement (or as no choice); anything else not on the whitelist is ignored, so a stale or forged cookie never reaches the markup. */
export function parseFontCookie(value: string | undefined | null): FontId | null {
  return normalizeFontId(value);
}

export function fontCookieAssignment(id: FontId, secure = false): string {
  return `${FONT_COOKIE}=${id}; Path=/; Max-Age=${FONT_COOKIE_MAX_AGE}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export function fontCookieRemoval(secure = false): string {
  return `${FONT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** Priority: the user's cookie, then the platform default (admin), then playfair. Removed pairings are read through normalizeFontId at every step. */
export function resolveFont(input: { cookie?: string | null; platform?: unknown }): FontId {
  return parseFontCookie(input.cookie ?? null) ?? normalizeFontId(input.platform) ?? DEFAULT_FONT_ID;
}

/** The files the first screen of a pairing needs (latin heading and text), as served paths: what a layout preloads. */
export function fontPreloads(id: FontId): string[] {
  const pairing = fontPairing(id);
  const first = (key: FontFamilyKey, weight: string): string => {
    const files: readonly FontFile[] = FONT_FAMILIES[key].files;
    const latin = files.filter((entry) => entry.subset === 'latin');
    return FONT_PUBLIC_PATH + (latin.find((entry) => entry.weight === weight) ?? latin[0]!).file;
  };
  // A family with one file per weight (Corben, Rozha One) preloads the weight its headings use.
  return [...new Set([first(pairing.heading, String(pairing.scale.headingWeight)), first(pairing.text, '400')])];
}
