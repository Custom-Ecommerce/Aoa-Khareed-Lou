import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { platformHomeUrl } from "@/lib/platform-home";

/** The share card made from the logo mark (apps/storefront/public/brand/og-image.png, 1200 x 630). */
export const BRAND_SHARE_IMAGE_PATH = "/brand/og-image.png";

/** Canonical origin for marketing URLs. Used by metadataBase, sitemap and robots. It is ROOT_DOMAIN (on this machine http://localhost:3000), never a built-in address. */
export const SITE_URL = new URL(platformHomeUrl());

export interface PageMetaInput {
  /** Page title. The root title template adds "| <platform name>" automatically. Without one (the home page) the site's default title is used. */
  title?: string;
  /** The home page's title when the admin has set a tagline; used as it is, without the template. */
  absoluteTitle?: string;
  /** 120 to 160 characters, plain words, written for shop owners. Sprint 15 phase 3: it comes from the site content; when it is empty the page inherits the site's default description. */
  description?: string;
  /** Route path such as "/features". Used for the canonical URL. */
  path: string;
  /** Sprint 15 phase 4: the picture on a shared link, only a real one (the hero picture or the logo, see lib/site-view.ts shareImage). */
  image?: { url: string; alt: string } | null;
  /** Sprint 15 phase 7B: the platform's name as the owner saved it (loadPlatformAppearance().name); the built-in name when a caller does not pass one. */
  brand?: string;
}

/**
 * One helper for every marketing page so titles, descriptions, canonical URLs
 * and Open Graph tags follow the same rules. Pages must not hand-write these.
 */
export function buildPageMetadata({ title, absoluteTitle, description, path, image, brand = BRAND.name }: PageMetaInput): Metadata {
  const described = description !== undefined && description.trim() !== "" ? description.trim() : undefined;
  const shownTitle = absoluteTitle ?? (title === undefined ? `${brand}: Sell online in Pakistan` : `${title} | ${brand}`);
  // Sprint 15 phase 7B: a page without a picture of its own shares the brand card (the logo mark, large; brand/ README). Never a made-up screenshot.
  const picture = image ?? { url: BRAND_SHARE_IMAGE_PATH, alt: `${brand} logo mark` };
  return {
    ...(absoluteTitle !== undefined ? { title: { absolute: absoluteTitle } } : title === undefined ? {} : { title }),
    ...(described === undefined ? {} : { description: described }),
    alternates: { canonical: path },
    openGraph: {
      title: shownTitle,
      ...(described === undefined ? {} : { description: described }),
      url: path,
      siteName: brand,
      type: "website",
      locale: "en_PK",
      images: [{ url: picture.url, alt: picture.alt, width: picture.url === BRAND_SHARE_IMAGE_PATH ? 1200 : undefined, height: picture.url === BRAND_SHARE_IMAGE_PATH ? 630 : undefined }],
    },
    twitter: {
      card: "summary_large_image",
      title: shownTitle,
      ...(described === undefined ? {} : { description: described }),
      images: [{ url: picture.url, alt: picture.alt }],
    },
  };
}
