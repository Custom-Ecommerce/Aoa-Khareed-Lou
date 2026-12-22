/**
 * S12-B6 (D12): how long a CDN or a crawler's proxy may keep a store's sitemap.xml and robots.txt. Both list what the store sells, so they follow the catalog closely:
 * a copy is fresh for 60 seconds and may be served for 30 more while a new one is fetched. Store PAGES are different: they read the shopper's cookies and headers
 * (preview, colour mode, banner closed) and differ per host, so they stay `private, no-store` and nothing in front of the storefront may cache them. Any CDN rule for the
 * two feeds must vary by Host (a store's own domain is another store), or it would serve one store's sitemap to another.
 */
export const FEED_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=30";
