/**
 * The public address of a store: its own name in front of the platform's domain, as "View My Store" in the menu opens it.
 * The root may be written with or without its scheme ("localhost:3000" or "http://localhost:3000"): a scheme in front would otherwise end up in the middle of the address.
 */
export function storeUrl(slug: string): string {
  const configured = process.env.NEXT_PUBLIC_ROOT_DOMAIN_URL || "localhost:3000";
  const root = configured.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const protocol = root.includes("localhost") ? "http" : "https";
  return `${protocol}://${slug}.${root}`;
}
