/**
 * Sprint 15 phase 10: the font pairings a seller may choose for THEIR STOREFRONT (heading font + text font), within their theme. Separate from the platform UI
 * pairings of phase 5 (@markaz/design-tokens fonts.ts), which never reach a store.
 *
 * Where things live (docs/themes/THEME_STANDARD.md section 7):
 *   - which pairings a theme offers: THEME_FONT_PAIRINGS here, mirrored by `fontPairings` in the theme manifest (platform-kit); a check keeps the two equal;
 *   - what a pairing is (two faces, a mood, words for the card): STORE_FONT_PAIRINGS here;
 *   - how a theme takes it: the theme's own two font variables (THEME_FONT_SLOTS), which its tokens.css already reads into --font-heading and --font-sans.
 *
 * `default` is always offered and means the theme's own faces (loaded by the storefront through next/font, unchanged): a store that never chose looks exactly as
 * before. Every other face is self-hosted (packages/contracts/store-fonts/<folder>/, SIL Open Font License 1.1, licence beside the files, latin and latin-ext),
 * served from /store-fonts/v1/, `font-display: swap`, with a local fallback face scaled to the web face's width and line box (no layout shift). The stylesheet of
 * a store declares the faces of its ACTIVE pairing only and preloads nothing, so a shopper's browser requests that pairing's files and no others.
 *
 * Pure: no I/O. Nothing a seller sends reaches CSS: a pairing is chosen by id from these fixed tables.
 */

/** Where the storefront, the Theme Lab and the seller portal serve the files. A changed file gets a new folder, so they can be cached for a year. */
export const STORE_FONT_PUBLIC_PATH = '/store-fonts/v1/';

export interface StoreFontFile {
  file: string;
  weight: string;
  subset: 'latin' | 'latin-ext';
}

export interface StoreFontFamily {
  /** The CSS family name, prefixed so a font installed on the shopper's device is never mistaken for ours. */
  css: string;
  name: string;
  /** Folder under packages/contracts/store-fonts/ (and the file prefix). */
  folder: string;
  generic: 'sans-serif' | 'serif';
  files: readonly StoreFontFile[];
  /**
   * The local face that stands in while the web face loads, scaled to take the same room. `regular` (400), `medium` (500), `semibold` (600) and `strong` (700): size-adjust in percent (width of the web face
   * over the local face, measured in Edge on storefront words; 400 and 500 against the local regular, 600 and 700 against the local bold). `ascent`, `descent`, `lineGap`:
   * the web face's own line metrics in percent of the em (OS/2 typo metrics when the font says to use them, else hhea).
   */
  fallback: { local: 'Arial' | 'Times New Roman'; regular: number; medium: number; semibold: number; strong: number; ascent: number; descent: number; lineGap: number };
}

const variable = (folder: string, weight: string): StoreFontFile[] => [
  { file: `${folder}-latin-wght-normal.woff2`, weight, subset: 'latin' },
  { file: `${folder}-latin-ext-wght-normal.woff2`, weight, subset: 'latin-ext' },
];
const regular400 = (folder: string): StoreFontFile[] => [
  { file: `${folder}-latin-400-normal.woff2`, weight: '400', subset: 'latin' },
  { file: `${folder}-latin-ext-400-normal.woff2`, weight: '400', subset: 'latin-ext' },
];

// Fontsource 5.3.x (Inter 5.3.2). Widths measured on 2026-12-18 in headless Edge (sprint 15 phase 10 report).
export const STORE_FONT_FAMILIES = {
  inter: { css: 'MZS Inter', name: 'Inter', folder: 'inter', generic: 'sans-serif', files: variable('inter', '100 900'), fallback: { local: 'Arial', regular: 106.47, medium: 107.55, semibold: 101.2, strong: 101.45, ascent: 96.88, descent: 24.12, lineGap: 0 } },
  oswald: { css: 'MZS Oswald', name: 'Oswald', folder: 'oswald', generic: 'sans-serif', files: variable('oswald', '200 700'), fallback: { local: 'Arial', regular: 81.26, medium: 85.81, semibold: 82.55, strong: 84.94, ascent: 119.3, descent: 28.9, lineGap: 0 } },
  dmSerif: { css: 'MZS DM Serif Display', name: 'DM Serif Display', folder: 'dm-serif-display', generic: 'serif', files: regular400('dm-serif-display'), fallback: { local: 'Times New Roman', regular: 109.1, medium: 108.99, semibold: 102.72, strong: 102.46, ascent: 103.6, descent: 33.5, lineGap: 0 } },
  dmSans: { css: 'MZS DM Sans', name: 'DM Sans', folder: 'dm-sans', generic: 'sans-serif', files: variable('dm-sans', '100 1000'), fallback: { local: 'Arial', regular: 103.64, medium: 105.22, semibold: 100.22, strong: 101.62, ascent: 99.2, descent: 31, lineGap: 0 } },
  cormorant: { css: 'MZS Cormorant Garamond', name: 'Cormorant Garamond', folder: 'cormorant-garamond', generic: 'serif', files: variable('cormorant-garamond', '300 700'), fallback: { local: 'Times New Roman', regular: 96.52, medium: 96.38, semibold: 91.17, strong: 91.94, ascent: 92.4, descent: 28.7, lineGap: 0 } },
  jost: { css: 'MZS Jost', name: 'Jost', folder: 'jost', generic: 'sans-serif', files: variable('jost', '100 900'), fallback: { local: 'Arial', regular: 96.06, medium: 99.18, semibold: 95.11, strong: 97.58, ascent: 107, descent: 37.5, lineGap: 0 } },
  lora: { css: 'MZS Lora', name: 'Lora', folder: 'lora', generic: 'serif', files: variable('lora', '400 700'), fallback: { local: 'Times New Roman', regular: 114.75, medium: 115.27, semibold: 109.65, strong: 111.35, ascent: 100.6, descent: 27.4, lineGap: 0 } },
  karla: { css: 'MZS Karla', name: 'Karla', folder: 'karla', generic: 'sans-serif', files: variable('karla', '200 800'), fallback: { local: 'Arial', regular: 101.57, medium: 102.96, semibold: 97.27, strong: 98.29, ascent: 91.7, descent: 25.2, lineGap: 0 } },
  nunito: { css: 'MZS Nunito', name: 'Nunito', folder: 'nunito', generic: 'sans-serif', files: variable('nunito', '200 1000'), fallback: { local: 'Arial', regular: 100.94, medium: 101.45, semibold: 95.32, strong: 96.99, ascent: 101.1, descent: 35.3, lineGap: 0 } },
  spaceGrotesk: { css: 'MZS Space Grotesk', name: 'Space Grotesk', folder: 'space-grotesk', generic: 'sans-serif', files: variable('space-grotesk', '300 700'), fallback: { local: 'Arial', regular: 108.18, medium: 107.8, semibold: 100.47, strong: 100.07, ascent: 98.4, descent: 29.2, lineGap: 0 } },
  archivo: { css: 'MZS Archivo', name: 'Archivo', folder: 'archivo', generic: 'sans-serif', files: variable('archivo', '100 900'), fallback: { local: 'Arial', regular: 98.27, medium: 100.53, semibold: 95.46, strong: 98.23, ascent: 87.8, descent: 21, lineGap: 0 } },
} as const satisfies Record<string, StoreFontFamily>;

export type StoreFontFamilyKey = keyof typeof STORE_FONT_FAMILIES;

/** Every pairing id. `default` is each theme's own pair. Ids name the faces, so a pairing two themes share survives a theme switch. */
export const STORE_FONT_PAIRING_IDS = ['default', 'oswald-inter', 'dmserif-dmsans', 'cormorant-jost', 'jost-inter', 'lora-karla', 'nunito', 'spacegrotesk-inter', 'archivo'] as const;
export type StoreFontPairingId = (typeof STORE_FONT_PAIRING_IDS)[number];

export const STORE_FONT_MOODS = ['bold', 'modern', 'classic', 'editorial', 'friendly', 'playful', 'luxury'] as const;
export type StoreFontMood = (typeof STORE_FONT_MOODS)[number];

export interface StoreFontPairingDef {
  heading: StoreFontFamilyKey;
  text: StoreFontFamilyKey;
  mood: StoreFontMood;
  /** What the store feels like with it, in one short sentence (shown on the seller's card). */
  description: string;
}

export const STORE_FONT_PAIRINGS: Readonly<Record<Exclude<StoreFontPairingId, 'default'>, StoreFontPairingDef>> = Object.freeze({
  'oswald-inter': { heading: 'oswald', text: 'inter', mood: 'modern', description: 'Tall, condensed headings with clear, even text. Sporty and modern.' },
  'dmserif-dmsans': { heading: 'dmSerif', text: 'dmSans', mood: 'editorial', description: 'A high-contrast serif for titles, like a fashion magazine, with a soft sans for text.' },
  'cormorant-jost': { heading: 'cormorant', text: 'jost', mood: 'luxury', description: 'A fine, elegant serif with a light geometric sans. Quiet and luxurious.' },
  'jost-inter': { heading: 'jost', text: 'inter', mood: 'modern', description: 'Geometric headings and very readable text. Clean and modern.' },
  'lora-karla': { heading: 'lora', text: 'karla', mood: 'classic', description: 'A warm book serif with a friendly sans. Classic and calm.' },
  nunito: { heading: 'nunito', text: 'nunito', mood: 'friendly', description: 'Rounded letters throughout. Soft, friendly and easy to read.' },
  'spacegrotesk-inter': { heading: 'spaceGrotesk', text: 'inter', mood: 'modern', description: 'A crisp, slightly technical grotesk with plain text. Modern, good for gadgets.' },
  archivo: { heading: 'archivo', text: 'archivo', mood: 'bold', description: 'One strong grotesk, heavy for titles and plain for text. Loud and confident.' },
});

export interface ThemeFontSetup {
  /** The theme's own pair, as the seller's card names it. Loaded by the storefront through next/font (apps/storefront/lib/theme-fonts*.ts). */
  own: { heading: string; text: string; mood: StoreFontMood; description: string };
  /** The theme's two font variables, read by its tokens.css (heading into --font-heading, text into --font-sans). A pairing sets these and nothing else. */
  slots: { heading: string; text: string };
  /** The pairings it offers, `default` first. Mirrored by `fontPairings` in the theme manifest. */
  offers: readonly StoreFontPairingId[];
  /** A heading face drawn larger or smaller than 100% in this theme (size-adjust), where it would otherwise not fit the theme's layout. */
  headingScale?: Readonly<Partial<Record<StoreFontPairingId, number>>>;
}

export const THEME_FONT_PAIRINGS: Readonly<Record<string, ThemeFontSetup>> = Object.freeze({
  stiletto: {
    own: { heading: 'Bebas Neue', text: 'Space Mono', mood: 'bold', description: "Stiletto's own: tall poster capitals with a typewriter text. Raw and street." },
    slots: { heading: '--custom-heading', text: '--custom-sans' },
    offers: ['default', 'oswald-inter', 'dmserif-dmsans', 'cormorant-jost'],
  },
  milli: {
    own: { heading: 'Marcellus', text: 'Manrope', mood: 'classic', description: "Milli's own: engraved-style capitals with a quiet sans. Calm and classic." },
    slots: { heading: '--font-milli-display', text: '--font-milli-body' },
    offers: ['default', 'jost-inter', 'lora-karla', 'nunito', 'cormorant-jost'],
  },
  rang: {
    own: { heading: 'Bricolage Grotesque', text: 'Figtree', mood: 'playful', description: "Rang's own: a lively grotesk with a round, open text. Bright and playful." },
    slots: { heading: '--font-rang-display', text: '--font-rang-body' },
    offers: ['default', 'nunito', 'spacegrotesk-inter', 'archivo'],
  },
  noor: {
    own: { heading: 'Bodoni Moda', text: 'Hanken Grotesk', mood: 'luxury', description: "Noor's own: a sharp, high-contrast serif with a refined sans. Luxurious." },
    slots: { heading: '--font-noor-display', text: '--font-noor-body' },
    offers: ['default', 'cormorant-jost', 'dmserif-dmsans', 'jost-inter'],
  },
});

const ONLY_DEFAULT: readonly StoreFontPairingId[] = ['default'];

export const isStoreFontPairingId = (value: unknown): value is StoreFontPairingId => typeof value === 'string' && (STORE_FONT_PAIRING_IDS as readonly string[]).includes(value);

const setupOf = (slug: string | null | undefined): ThemeFontSetup | undefined =>
  typeof slug === 'string' && Object.prototype.hasOwnProperty.call(THEME_FONT_PAIRINGS, slug) ? THEME_FONT_PAIRINGS[slug] : undefined;

/** The pairings a theme offers, `default` first. A theme without a setup offers only its own fonts. */
export function themeFontPairingIds(slug: string | null | undefined): readonly StoreFontPairingId[] {
  return setupOf(slug)?.offers ?? ONLY_DEFAULT;
}

/** Whether a theme offers a pairing (the write whitelist). */
export function isFontPairingOffered(slug: string | null | undefined, value: unknown): value is StoreFontPairingId {
  return isStoreFontPairingId(value) && themeFontPairingIds(slug).includes(value);
}

/** The pairing a store draws with: its choice when the theme offers it, else `default` (an unknown, forged or other theme's value reads as the theme's own). */
export function resolveFontPairing(slug: string | null | undefined, value: unknown): StoreFontPairingId {
  return isFontPairingOffered(slug, value) ? value : 'default';
}

/** A saved choice the theme does not offer (after a theme switch), or null: the portal shows a notice for it, as it does for a removed theme. */
export function unofferedFontPairing(slug: string | null | undefined, value: unknown): StoreFontPairingId | null {
  return isStoreFontPairingId(value) && value !== 'default' && !isFontPairingOffered(slug, value) ? value : null;
}

const MOOD_LABELS: Record<StoreFontMood, string> = { bold: 'Bold', modern: 'Modern', classic: 'Classic', editorial: 'Editorial', friendly: 'Friendly', playful: 'Playful', luxury: 'Luxury' };

export interface StoreFontPairingOption {
  id: StoreFontPairingId;
  /** "Oswald and Inter". */
  label: string;
  mood: string;
  description: string;
  headingName: string;
  textName: string;
  /** For a sample: the self-hosted faces' CSS stacks, or null for `default` (the theme's own faces, which a host loads its own way). */
  headingStack: string | null;
  textStack: string | null;
}

/** A pairing's faces in words ("Oswald and Inter"); `default` is the theme's own fonts. */
export function fontPairingLabel(id: StoreFontPairingId): string {
  if (id === 'default') return "the theme's own fonts";
  const def = STORE_FONT_PAIRINGS[id];
  const heading = STORE_FONT_FAMILIES[def.heading].name;
  const text = STORE_FONT_FAMILIES[def.text].name;
  return heading === text ? heading : heading + ' and ' + text;
}

/** What a seller's card shows for each pairing a theme offers, `default` first. */
export function fontPairingOptions(slug: string | null | undefined): StoreFontPairingOption[] {
  const setup = setupOf(slug);
  return themeFontPairingIds(slug).map((id) => {
    if (id === 'default') {
      const own = setup?.own ?? { heading: 'Theme font', text: 'Theme font', mood: 'classic' as StoreFontMood, description: "The theme's own fonts." };
      return { id, label: own.heading === own.text ? own.heading : own.heading + ' and ' + own.text, mood: MOOD_LABELS[own.mood], description: own.description, headingName: own.heading, textName: own.text, headingStack: null, textStack: null };
    }
    const def = STORE_FONT_PAIRINGS[id];
    const heading = STORE_FONT_FAMILIES[def.heading];
    const text = STORE_FONT_FAMILIES[def.text];
    return {
      id,
      label: heading.name === text.name ? heading.name : heading.name + ' and ' + text.name,
      mood: MOOD_LABELS[def.mood],
      description: def.description,
      headingName: heading.name,
      textName: text.name,
      headingStack: stackOf(def.heading, 100) + ', ' + heading.generic,
      textStack: stackOf(def.text, 100) + ', ' + text.generic,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------- the stylesheet

const RANGES = {
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext':
    'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF',
} as const;
/** The fallback face covers latin only, so Urdu letters pass it and reach the theme's Urdu face (Arial has Arabic letters on Windows). */
const FALLBACK_RANGE = RANGES.latin + ', ' + RANGES['latin-ext'];

const LOCAL = {
  Arial: { regular: ['Arial', 'ArialMT'], bold: ['Arial Bold', 'Arial-BoldMT'] },
  'Times New Roman': { regular: ['Times New Roman', 'TimesNewRomanPSMT'], bold: ['Times New Roman Bold', 'TimesNewRomanPS-BoldMT'] },
} as const;

const nameOf = (key: StoreFontFamilyKey, scale: number): string => STORE_FONT_FAMILIES[key].css + (scale === 100 ? '' : ' ' + scale);
const stackOf = (key: StoreFontFamilyKey, scale: number): string => `"${nameOf(key, scale)}", "${nameOf(key, scale)} Fallback"`;
const round2 = (value: number): number => Math.round(value * 100) / 100;

/** The @font-face rules of one face at one scale: the web files (one per subset) and two local stand-ins (regular and bold), each with its own width. */
export function storeFontFaceCss(key: StoreFontFamilyKey, scale = 100): string {
  const family = STORE_FONT_FAMILIES[key];
  const name = nameOf(key, scale);
  const adjust = scale === 100 ? '' : ` size-adjust: ${scale}%;`;
  const web = family.files.map(
    (entry) =>
      `@font-face { font-family: "${name}"; font-style: normal; font-display: swap; font-weight: ${entry.weight}; src: url("${STORE_FONT_PUBLIC_PATH}${entry.file}") format("woff2"); unicode-range: ${RANGES[entry.subset]};${adjust} }`,
  );
  const f = family.fallback;
  const local = (weight: string, names: readonly string[], width: number): string => {
    const size = round2((width * scale) / 100);
    const percent = (value: number): string => `${round2((value * 100) / width)}%`;
    return `@font-face { font-family: "${name} Fallback"; font-style: normal; font-weight: ${weight}; src: ${names.map((n) => `local("${n}")`).join(', ')}; size-adjust: ${size}%; ascent-override: ${percent(f.ascent)}; descent-override: ${percent(f.descent)}; line-gap-override: ${percent(f.lineGap)}; unicode-range: ${FALLBACK_RANGE}; }`;
  };
  return [...web, local('100 400', LOCAL[f.local].regular, f.regular), local('500', LOCAL[f.local].regular, f.medium), local('600', LOCAL[f.local].bold, f.semibold), local('700 1000', LOCAL[f.local].bold, f.strong)].join('\n');
}

const CSS_SLUG = /^[a-z0-9-]{2,40}$/;

/** The files a store's pairing makes the browser request (latin and latin-ext of both faces; a browser fetches a subset only when the page uses it). */
export function storeFontPairingFiles(slug: string | null | undefined, config: { fontPairing?: unknown; fontFamily?: unknown }): string[] {
  const id = drawnPairing(slug, config);
  if (id === 'default') return [];
  const def = STORE_FONT_PAIRINGS[id];
  const keys = def.heading === def.text ? [def.heading] : [def.heading, def.text];
  return keys.flatMap((key) => STORE_FONT_FAMILIES[key].files.map((entry) => STORE_FONT_PUBLIC_PATH + entry.file));
}

/** The pairing a store draws: `default` when the seller picked a device font (fontFamily other than `theme` keeps its old meaning and wins), else resolveFontPairing. */
function drawnPairing(slug: string | null | undefined, config: { fontPairing?: unknown; fontFamily?: unknown }): StoreFontPairingId {
  const deviceFont = config.fontFamily !== undefined && config.fontFamily !== null && config.fontFamily !== 'theme';
  return deviceFont ? 'default' : resolveFontPairing(slug, config.fontPairing);
}

/**
 * The stylesheet of a store's pairing: the @font-face rules of its two faces (nothing else, so no other pairing's file is ever requested) and one rule that points
 * the theme's two font variables at them, scoped to html[data-theme="<slug>"] (it outranks the theme's own next/font class). Empty for `default`, for a pairing
 * the theme does not offer, and when a device font is chosen: the theme's own fonts stay exactly as they are. No colour, no < or >.
 */
export function storeFontPairingCss(slug: string | null | undefined, config: { fontPairing?: unknown; fontFamily?: unknown }): string {
  const setup = setupOf(slug);
  if (!setup || typeof slug !== 'string' || !CSS_SLUG.test(slug)) return '';
  const id = drawnPairing(slug, config);
  if (id === 'default') return '';
  const def = STORE_FONT_PAIRINGS[id];
  const headingScale = setup.headingScale?.[id] ?? 100;
  const faces = def.heading === def.text && headingScale === 100 ? [storeFontFaceCss(def.heading)] : [storeFontFaceCss(def.heading, headingScale), storeFontFaceCss(def.text)];
  const rule = `html[data-theme="${slug}"]{${setup.slots.heading}:${stackOf(def.heading, headingScale)};${setup.slots.text}:${stackOf(def.text, 100)}}`;
  return faces.join('\n') + '\n' + rule;
}

/**
 * For a page that shows every pairing of a theme side by side (the seller's Fonts cards, the Theme Lab's list): the faces of all of them. Never used on a store.
 */
export function storeFontSampleCss(slug: string | null | undefined): string {
  const keys = new Set<StoreFontFamilyKey>();
  for (const id of themeFontPairingIds(slug)) {
    if (id === 'default') continue;
    keys.add(STORE_FONT_PAIRINGS[id].heading);
    keys.add(STORE_FONT_PAIRINGS[id].text);
  }
  return [...keys].map((key) => storeFontFaceCss(key)).join('\n');
}
