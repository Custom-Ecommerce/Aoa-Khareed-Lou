"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ThemeModule } from "@markaz/storefront-theme-kit";
import { DEFAULT_THEME_SLUG } from "@markaz/platform-kit/themes";

/*
 * BUG-S16-080: a shopper loads the scripts of the store's own theme only. When server code imports a theme, Next puts the client components of every theme it
 * could reach on every store page, so a Milli store also sent Stiletto, Rang and Noor (about 200 kB). From a client component each theme is a chunk of its
 * own, and only the one that is drawn is loaded. The server still draws the whole page: dynamic() has no `loading`, so there is no placeholder.
 */

/** The parts of a theme the storefront draws. Every installed theme has all of them (checked in theme-registration.check.ts). */
export const THEME_PARTS = [
  "Layout",
  "Home",
  "Catalog",
  "Product",
  "Search",
  "Cart",
  "Checkout",
  "OrderConfirmation",
  "OrderTracking",
  "Content",
  "NotFound",
  "Unavailable",
  "Collections",
  "Collection",
  "Feedback",
  "Favourites",
  "Blog",
  "BlogPost",
] as const;

export type ThemePart = (typeof THEME_PARTS)[number];
type ViewProps = { part: ThemePart; partProps: object };

function viewOf(theme: ThemeModule): ComponentType<ViewProps> {
  return function ThemePartView({ part, partProps }: ViewProps) {
    // The registry (lib/themes.ts) pairs each part with its own props; here they are only passed on.
    const Part = (part === "Layout" ? theme.Layout : theme.pages[part]) as ComponentType<object> | undefined;
    return Part ? <Part {...partProps} /> : null;
  };
}

const VIEWS: Record<string, ComponentType<ViewProps>> = {
  stiletto: dynamic(() => import("@markaz/theme-stiletto").then((m) => viewOf(m.default))),
  milli: dynamic(() => import("@markaz/theme-milli").then((m) => viewOf(m.default))),
  rang: dynamic(() => import("@markaz/theme-rang").then((m) => viewOf(m.default))),
  noor: dynamic(() => import("@markaz/theme-noor").then((m) => viewOf(m.default))),
};

export function ThemeView({ slug, part, partProps }: ViewProps & { slug: string }) {
  const View = VIEWS[slug] ?? VIEWS[DEFAULT_THEME_SLUG]!;
  return <View part={part} partProps={partProps} />;
}
