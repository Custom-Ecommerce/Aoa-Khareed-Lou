import "server-only";

import { createElement, type ComponentType } from "react";
import type { ThemeModule } from "@markaz/storefront-theme-kit";
import { DEFAULT_THEME_SLUG, resolveRenderTheme } from "@markaz/platform-kit/themes";
import { ThemeView, type ThemePart } from "@/components/theme-view";
import { resolveStore } from "@/lib/tenancy/resolve-store";

/** What the storefront uses of a theme. Every installed theme has every page, and builds its navigation from the catalogue. */
export interface StoreTheme {
  Layout: ThemeModule["Layout"];
  pages: Required<ThemeModule["pages"]>;
  wantsChrome: boolean;
}

/** One part of a theme, drawn through ThemeView so the page carries the scripts of this theme only (BUG-S16-080). */
function part<Props extends object>(slug: string, name: ThemePart): ComponentType<Props> {
  return function ThemePartEntry(partProps: Props) {
    return createElement(ThemeView, { slug, part: name, partProps });
  };
}

function storeTheme(slug: string): StoreTheme {
  return {
    Layout: part(slug, "Layout"),
    pages: {
      Home: part(slug, "Home"),
      Catalog: part(slug, "Catalog"),
      Product: part(slug, "Product"),
      Search: part(slug, "Search"),
      Cart: part(slug, "Cart"),
      Checkout: part(slug, "Checkout"),
      OrderConfirmation: part(slug, "OrderConfirmation"),
      OrderTracking: part(slug, "OrderTracking"),
      Content: part(slug, "Content"),
      NotFound: part(slug, "NotFound"),
      Unavailable: part(slug, "Unavailable"),
      Collections: part(slug, "Collections"),
      Collection: part(slug, "Collection"),
      Feedback: part(slug, "Feedback"),
      Favourites: part(slug, "Favourites"),
      Blog: part(slug, "Blog"),
      BlogPost: part(slug, "BlogPost"),
    },
    wantsChrome: true,
  };
}

/** Themes that have a package on disk (loaded in components/theme-view.tsx). A slug in the platform manifest without an entry here falls back to the default. */
const LOADERS: Record<string, StoreTheme> = {
  stiletto: storeTheme("stiletto"),
  milli: storeTheme("milli"),
  rang: storeTheme("rang"),
  noor: storeTheme("noor"),
};

export function isInstalledTheme(slug: string): boolean {
  return Object.prototype.hasOwnProperty.call(LOADERS, slug);
}

/** The theme for a slug. Unknown or not-installed slugs get the default theme. */
export async function getTheme(slug: string): Promise<StoreTheme> {
  return (isInstalledTheme(slug) ? LOADERS[slug] : LOADERS[DEFAULT_THEME_SLUG])!;
}

export interface EffectiveTheme {
  slug: string;
  source: "store" | "default";
  fallbackReason?: string;
  /** The theme the store chose but cannot render (a removed, coming soon or unknown slug), so a notice can say it is not available yet. */
  unavailableTheme: string | null;
}

/**
 * What a store actually renders with (Sprint 7, D-115): its chosen theme if it is available, visible to sellers and bundled here,
 * otherwise the fallback, Stiletto. The rule lives in the platform manifest (resolveRenderTheme, tested there); this file only
 * says which packages are bundled.
 */
export function resolveEffectiveTheme(activeTheme: string | null | undefined): EffectiveTheme {
  return resolveRenderTheme(activeTheme, isInstalledTheme);
}

/** The theme for a live store, read from the store the tenant layout already resolved (React's per-request cache). */
export async function getTenantTheme(tenantKey: string): Promise<StoreTheme> {
  const result = await resolveStore(tenantKey, "slug");
  const slug = result.outcome === "ok" ? resolveEffectiveTheme(result.store.theme.activeTheme).slug : DEFAULT_THEME_SLUG;
  return getTheme(slug);
}
