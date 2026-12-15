/**
 * Sprint 15 phase 7B part C: the product pictures of the website (portal screens, the film's poster, its step pictures and the film itself) exist in every look a
 * visitor can have: three accents x light and dark = six files each, taken from the real seller portal in that look. Which one is SHOWN is chosen by CSS from
 * <html data-theme> and the `dark` class (kit.css, `.cx-look`), so it works on the static page and with the pre-paint theme script, with no flash and no script of
 * its own; the five pictures that do not match are display: none and lazy, so the browser never downloads them. Seller storefront pictures are not part of this.
 */
export const LOOK_ACCENTS = ["claude", "caffeine", "candyland"] as const;
export const LOOK_MODES = ["light", "dark"] as const;
export type LookAccent = (typeof LOOK_ACCENTS)[number];
export type LookMode = (typeof LOOK_MODES)[number];
export type Look = `${LookAccent}-${LookMode}`;

export const LOOKS: readonly Look[] = LOOK_ACCENTS.flatMap((accent) => LOOK_MODES.map((mode) => `${accent}-${mode}` as Look));

/** "/website/shots/portal-home" + "claude-dark" + "webp" -> "/website/shots/portal-home-claude-dark.webp". */
export const lookFile = (base: string, look: Look, extension: string): string => `${base}-${look}.${extension}`;

/** The look the page is in right now, read from <html> (client only). An unknown accent is claude, as in the stylesheet. */
export function currentLook(root: HTMLElement = document.documentElement): Look {
  const accent = root.getAttribute("data-theme");
  const known = (LOOK_ACCENTS as readonly string[]).includes(accent ?? "") ? (accent as LookAccent) : "claude";
  return `${known}-${root.classList.contains("dark") ? "dark" : "light"}`;
}
