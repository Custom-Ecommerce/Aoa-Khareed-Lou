// The contrast and token checks for the platform accents x light/dark (6 token sets: caffeine, candyland, claude), run on the tokens that REALLY render
// (upstream + overrides + derived aliases, resolved the way the browser does). Anything missing or unreadable is a failure, never a pass.
import { THEME_IDS, REQUIRED_COLOR_TOKENS, REQUIRED_OTHER_TOKENS, loadTheme, withDerived } from './load-themes.mjs';
import { WEBSITE_SURFACES } from './website-surfaces.mjs';
import { resolveColor, contrast, deltaE } from './color.mjs';

const TEXT = 4.5;
const UI = 3;
/** Decorative lines (card and table borders, the sidebar edge): visible, but not a heavy frame. */
const BORDER_MIN = 1.5;
const BORDER_MAX = 6;
const DISTINCT_MIN = 0.08;

const STATUS = ['destructive', 'success', 'warning', 'info'];

/** Dark mode fills a form field with this much of --input over the surface below it, and a select with FIELD_HOVER while the mouse is on it (dark:bg-input/<n>). */
export const FIELD_FILL = 15;
export const FIELD_HOVER = 20;

/** [foreground token, background token, minimum ratio, label] */
export const MIN_PAIRS = [
  ['foreground', 'background', TEXT],
  ['foreground', 'card', TEXT],
  ['card-foreground', 'card', TEXT],
  ['popover-foreground', 'popover', TEXT],
  ['primary-foreground', 'primary', TEXT],
  ['primary-ink', 'background', TEXT],
  ['primary-ink', 'card', TEXT],
  ['primary-ink', 'muted', TEXT],
  // A badge or chip written bg-primary/10..20 text-primary-ink: the ink on a 20% tint of the primary, over the card and over the page.
  ['primary-ink', 'tint-primary', TEXT],
  ['primary-ink', 'tint-page-primary', TEXT],
  ['secondary-foreground', 'secondary', TEXT],
  ['accent-foreground', 'accent', TEXT],
  ['muted-foreground', 'background', TEXT],
  ['muted-foreground', 'card', TEXT],
  ['muted-foreground', 'muted', TEXT],
  // BUG-S16-095: a placeholder in a dark form field, over a card, the page and a dialog.
  ...['card', 'background', 'popover'].map((k) => ['muted-foreground', 'field-on-' + k, TEXT]),
  ...STATUS.flatMap((k) => [
    [k + '-foreground', k, TEXT],
    [k, 'background', TEXT],
    [k, 'card', TEXT],
    // Components write bg-<status>/10..20 text-<status> (a delta chip, a ghost "Cancel order" button): the colour on a 20% tint of itself, over the card and over the page.
    [k, 'tint-' + k, TEXT],
    [k, 'tint-page-' + k, TEXT],
  ]),
  ['status-success', 'status-success-soft', TEXT],
  ['status-warning', 'status-warning-soft', TEXT],
  ['status-danger', 'status-danger-soft', TEXT],
  ['status-neutral', 'status-neutral-soft', TEXT],
  // The information toast (base.css); the success, warning and error toasts are the status pairs above.
  ['info-subtle-foreground', 'info-subtle', TEXT],
  ['sidebar-foreground', 'sidebar', TEXT],
  ['sidebar-primary-foreground', 'sidebar-primary', TEXT],
  ['sidebar-accent-foreground', 'sidebar-accent', TEXT],
  ['input', 'background', UI],
  ['input', 'card', UI],
  ['ring', 'background', UI],
  ['ring', 'card', UI],
  ['focus-ring', 'background', UI],
  ['focus-ring', 'card', UI],
  ['sidebar-ring', 'sidebar', UI],
];

/** [token, background token] pairs whose ratio must be inside [BORDER_MIN, BORDER_MAX]. */
export const BAND_PAIRS = [
  ['border', 'background'],
  ['border', 'card'],
  ['sidebar-border', 'sidebar'],
];

/** The tokens of one theme and mode, exactly as they render. */
export function tokensFor(id, mode, root) {
  const theme = loadTheme(id, root);
  return withDerived(theme[mode], root);
}

/**
 * @returns {{ rows: Array<{theme,mode,fg,bg,ratio,min,max,ok,kind}>, failures: string[], checked: number }}
 */
export function runChecks({ root } = {}) {
  const rows = [];
  const failures = [];
  for (const id of THEME_IDS) {
    for (const mode of ['light', 'dark']) {
      const tokens = tokensFor(id, mode, root);
      for (const k of ['primary', ...STATUS]) {
        tokens['tint-' + k] = `color-mix(in oklab, var(--${k}) 20%, var(--card))`;
        tokens['tint-page-' + k] = `color-mix(in oklab, var(--${k}) 20%, var(--background))`;
      }
      for (const k of ['card', 'background', 'popover']) tokens['field-on-' + k] = mode === 'dark' ? `color-mix(in oklab, var(--input) ${FIELD_HOVER}%, var(--${k}))` : `var(--${k})`;
      const look = (name) => tokens[name];
      const tag = `${id} ${mode}`;

      for (const name of [...REQUIRED_COLOR_TOKENS, ...REQUIRED_OTHER_TOKENS]) {
        if (tokens[name] === undefined) failures.push(`${tag}: missing token --${name}`);
      }
      const color = (name) => {
        try {
          return resolveColor(tokens[name] ?? (() => { throw new Error('missing token --' + name); })(), look);
        } catch (err) {
          failures.push(`${tag}: --${name}: ${err.message}`);
          return null;
        }
      };

      for (const [fg, bg, min] of MIN_PAIRS) {
        const a = color(fg);
        const b = color(bg);
        if (!a || !b) continue;
        const ratio = contrast(a, b);
        const ok = ratio >= min;
        rows.push({ theme: id, mode, fg, bg, ratio, min, ok, kind: 'min' });
        if (!ok) failures.push(`${tag}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
      }
      for (const [fg, bg] of BAND_PAIRS) {
        const a = color(fg);
        const b = color(bg);
        if (!a || !b) continue;
        const ratio = contrast(a, b);
        const ok = ratio >= BORDER_MIN && ratio <= BORDER_MAX;
        rows.push({ theme: id, mode, fg, bg, ratio, min: BORDER_MIN, max: BORDER_MAX, ok, kind: 'band' });
        if (!ok) failures.push(`${tag}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, must be between ${BORDER_MIN}:1 and ${BORDER_MAX}:1`);
      }
      // Status colours must not be mistaken for the primary or for each other (and are never the only signal: every status has an icon and text).
      const fills = ['primary', ...STATUS].map((k) => [k, color(k)]);
      for (let i = 0; i < fills.length; i++) {
        for (let j = i + 1; j < fills.length; j++) {
          const [ka, ca] = fills[i];
          const [kb, cb] = fills[j];
          if (!ca || !cb) continue;
          const d = deltaE(ca, cb);
          const ok = d >= DISTINCT_MIN;
          rows.push({ theme: id, mode, fg: ka, bg: kb, ratio: d, min: DISTINCT_MIN, ok, kind: 'distinct' });
          if (!ok) failures.push(`${tag}: ${ka} and ${kb} look alike (distance ${d.toFixed(3)}, needs ${DISTINCT_MIN})`);
        }
      }
    }
  }
  const expected = THEME_IDS.length * 2 * (MIN_PAIRS.length + BAND_PAIRS.length + 10);
  if (rows.length !== expected && failures.length === 0) failures.push(`internal: ran ${rows.length} checks, expected ${expected}`);
  return { rows, failures, checked: rows.length };
}

/** The website theme ids, in the order of WEBSITE_SURFACES (dusk, editorial, playful). */
export const WEBSITE_THEME_NAMES = Object.keys(WEBSITE_SURFACES);

/**
 * Sprint 15 phase 7: every website theme x every accent x light and dark (3 x 3 x 2 = 18 combinations). For each surface of the theme (scripts/website-surfaces.mjs)
 * the text on it must reach 4.5:1 (a gradient: at every stop). Anything unreadable is a failure.
 * @returns {{ rows: Array<{site,theme,mode,surface,fg,ratio,min,ok}>, failures: string[], checked: number, combinations: number }}
 */
export function runWebsiteChecks({ root, surfaces = WEBSITE_SURFACES } = {}) {
  const rows = [];
  const failures = [];
  let combinations = 0;
  for (const site of Object.keys(surfaces)) {
    for (const id of THEME_IDS) {
      for (const mode of ['light', 'dark']) {
        combinations++;
        const tokens = tokensFor(id, mode, root);
        const look = (name) => tokens[name];
        const tag = `${site} ${id} ${mode}`;
        const read = (expr, what) => {
          try {
            return resolveColor(/^[a-z-]+$/.test(expr) ? `var(--${expr})` : expr, look);
          } catch (err) {
            failures.push(`${tag}: ${what}: ${err.message}`);
            return null;
          }
        };
        for (const surface of surfaces[site]) {
          if (surface.only !== undefined && !surface.only.includes(id)) continue;
          const pick = (value) => (Array.isArray(value) || typeof value === 'string' ? value : value[mode]);
          const stops = [].concat(pick(surface.bg));
          for (const fg of pick(surface.text)) {
            const a = read(fg, `${surface.name} text`);
            if (!a) continue;
            for (const stop of stops) {
              const b = read(stop, `${surface.name} background`);
              if (!b) continue;
              const ratio = contrast(a, b);
              const ok = ratio >= TEXT;
              rows.push({ site, theme: id, mode, surface: surface.name, fg, ratio, min: TEXT, ok });
              if (!ok) failures.push(`${tag}: ${surface.name}: ${fg.length > 40 ? 'faded text' : fg} on ${stop.length > 50 ? 'a gradient stop' : stop} is ${ratio.toFixed(2)}:1, needs ${TEXT}:1`);
            }
          }
        }
      }
    }
  }
  return { rows, failures, checked: rows.length, combinations };
}
