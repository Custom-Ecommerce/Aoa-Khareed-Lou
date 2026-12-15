import type { Metadata } from "next";
import React from "react";
import { WEBSITE_THEMES, WEBSITE_THEME_IDS, normalizeWebsiteThemeId } from "@markaz/design-tokens";

/**
 * Sprint 15 phase 7: the owner's preview of a website theme, /theme-preview/dusk, /editorial and /playful ("Preview" in the admin console, Settings, Website
 * theme). Read-only: it shows the published content of the site in that theme and saves nothing. Nothing links here (not the header, not the footer, not the
 * sitemap) and robots.txt disallows it; the pages are marked noindex and carry no referrer. Static like the live pages (no headers(), no cookies()), so it works
 * for any visitor URL and costs nothing per request.
 */
export const revalidate = 60;
// Only the three themes exist; anything else is a plain 404 (never rendered on demand).
export const dynamicParams = false;
export function generateStaticParams(): Array<{ theme: string }> {
  return WEBSITE_THEME_IDS.map((theme) => ({ theme }));
}

export async function generateMetadata({ params }: { params: Promise<{ theme: string }> }): Promise<Metadata> {
  const id = normalizeWebsiteThemeId((await params).theme);
  const label = WEBSITE_THEMES.find((entry) => entry.id === id)?.label ?? "Website theme";
  return {
    title: `Preview: ${label}`,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    referrer: "no-referrer",
  };
}

export default function ThemePreviewLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
