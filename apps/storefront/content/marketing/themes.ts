import { listGalleryThemes, type ThemeManifestEntry } from "@markaz/platform-kit/themes";

export interface ThemeItem {
  id: string;
  name: string;
  /** What the platform's theme list says about the theme. */
  description: string;
  /** What it suits, from the same list ("Jewellery", "Bridal"). Empty when the list says nothing. */
  suits: readonly string[];
  /** S11-B1 (owner decision 2026-11-28): every theme is on every plan, so every theme is free to use. */
  tier: "free";
  /** The picture the admin uploaded for this theme on the Themes showcase (with its alt text), or null: the pages then show the shipped one (themePicture). */
  image: { url: string; alt: string } | null;
}

type ThemeEntry = Pick<ThemeManifestEntry, "slug" | "label" | "bestFor">;

/** Builds the marketing view of one manifest entry. Copy is limited to what the manifest states. A theme that is not finished is not built here: see galleryThemes. */
export function toThemeItem(entry: ThemeEntry, image: { url: string; alt: string } | null = null): ThemeItem {
  return {
    id: entry.slug,
    name: entry.label,
    description: entry.bestFor?.summary ?? "Included on every plan, the Free plan too.",
    suits: entry.bestFor?.niches ?? [],
    tier: "free",
    image,
  };
}

/** The size of the shipped pictures. The pages give every picture this width and height, so its place is kept before it has loaded. */
export const THEME_PICTURE_SIZE = { width: 1280, height: 800 } as const;

/**
 * S17-B8 (D-144, decision 4): the picture a theme has until the admin uploads one. Each is a screenshot of an example store's home page on the production build
 * (1280 x 800, light, the theme's default accent; no people), in public/themes/. How to take a new one: public/themes/SOURCES.md.
 */
const SHIPPED_PICTURES: Readonly<Record<string, { url: string; alt: string }>> = {
  stiletto: { url: "/themes/stiletto-home.webp", alt: "Home page of an example watch store in the Stiletto theme: a large dark photo of a watch with a bold title and two buttons" },
  milli: { url: "/themes/milli-home.webp", alt: "Home page of an example sock store in the Milli theme: a white header above a wide photo of folded socks with a centred title" },
  rang: { url: "/themes/rang-home.webp", alt: "Home page of an example make-up store in the Rang theme: a bright pink title box and three products over a photo of make-up" },
  noor: { url: "/themes/noor-home.webp", alt: "Home page of an example attar store in the Noor theme: a full-screen photo of glass bottles with an elegant title" },
};

/** The picture a page shows for a theme: the uploaded one wins, else the shipped one. Null only for a theme that has neither (it is then shown by name and description). */
export function themePicture(theme: Pick<ThemeItem, "id" | "image">): { url: string; alt: string } | null {
  return theme.image ?? SHIPPED_PICTURES[theme.id] ?? null;
}

/**
 * The themes the marketing site can show: the platform manifest's gallery entries that are finished. Sprint 15 phase 1: a theme that is not finished (status
 * "coming_soon") is not listed at all. Sprint 15 phase 3: WHICH of them are shown, in which order and with which picture is the "Themes showcase" section of the
 * site content (lib/site-view.ts themesModel); this is only the list of themes that exist.
 */
export function galleryThemes(): ThemeManifestEntry[] {
  return listGalleryThemes().filter((entry) => entry.status !== "coming_soon");
}
