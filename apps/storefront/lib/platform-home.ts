/**
 * BUG-S16-011: the platform's home page as a full address. The store-unavailable pages are also shown on a store's own host, where "/" is the store itself and
 * leads straight back to the same page.
 */
export function platformHomeUrl(rootDomain: string | undefined = process.env.ROOT_DOMAIN): string {
  const host = (rootDomain?.trim() || "localhost:3000").replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  return (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http://" : "https://") + host + "/";
}
