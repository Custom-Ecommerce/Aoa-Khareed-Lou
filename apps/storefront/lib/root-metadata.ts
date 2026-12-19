import type { Metadata, Viewport } from "next";
import { BRAND } from "@/lib/brand";
import { SITE_URL } from "@/lib/seo";

/**
 * Sprint 15 phase 3: the metadata every page inherits. It used to live in app/layout.tsx; the marketing site and the sellers' stores now each have their own root
 * layout (the marketing pages are static and must not read the request, a store's markup must stay exactly as it was), and both take it from here.
 */
/** The metadata for a platform name (the marketing layout passes the owner's saved name; a store and the system pages use the built-in one below). */
export function buildRootMetadata(name: string): Metadata {
  return {
  metadataBase: SITE_URL,
  // S11-B9d1: the platform's icon is named here (a file in public/) and not by the app-folder convention, so a store's own icon can replace it.
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
  },
  title: {
    default: `${name}: Sell online in Pakistan`,
    template: `%s | ${name}`,
  },
  description: `${name} helps Pakistani sellers open an online store with Cash on Delivery, prices in rupees and storefronts built for phones.`,
  };
}

export const rootMetadata: Metadata = buildRootMetadata(BRAND.name);

export const rootViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  width: "device-width",
  initialScale: 1,
};
