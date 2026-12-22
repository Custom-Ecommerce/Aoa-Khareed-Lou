/**
 * Sprint 15 phase 8: the address of the product list. The URL is the only place its filters live (search, status, sort, low stock, page), so the back button
 * and a reload keep them. Pure, so the server page and the client search box write the same address.
 */
export const PRODUCT_STATUSES = ["all", "published", "draft", "trash"] as const;
export const PRODUCT_SORTS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "title", label: "Title A to Z" },
  { value: "price", label: "Price, low to high" },
];
export const PRODUCT_SORT_LABEL: Record<string, string> = Object.fromEntries(PRODUCT_SORTS.map((sort) => [sort.value, sort.label]));
export const PRODUCT_SEARCH_MAX = 80;

export interface ProductFilters {
  q: string;
  status: string;
  sort: string;
  /** "low" or "". */
  stock: string;
  page: number;
}

type Raw = Record<string, string | string[] | undefined>;
const single = (value: string | string[] | undefined): string => (typeof value === "string" ? value : "");

/** What the URL asks for, cleaned: an unknown status or sort is ignored, a search is trimmed and cut, a page is at least 1. */
export function readProductFilters(search: Raw): ProductFilters {
  const status = single(search.status);
  const sort = single(search.sort);
  return {
    q: single(search.q).trim().slice(0, PRODUCT_SEARCH_MAX),
    status: (PRODUCT_STATUSES as readonly string[]).includes(status) ? status : "all",
    sort: sort in PRODUCT_SORT_LABEL ? sort : "newest",
    stock: single(search.stock) === "low" ? "low" : "",
    page: Math.max(1, Number.parseInt(single(search.page), 10) || 1),
  };
}

/** The query string for a set of filters, without defaults and without page 1, so a clean list has a clean address. */
export function productsQuery(filters: { q: string; status: string; sort: string; stock: string; page?: number }): string {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.status && filters.status !== "all") query.set("status", filters.status);
  if (filters.sort && filters.sort !== "newest") query.set("sort", filters.sort);
  if (filters.stock) query.set("stock", filters.stock);
  if (filters.page && filters.page > 1) query.set("page", String(filters.page));
  return query.toString();
}

export const PRODUCT_PAGE_SIZE = 20;

/** What the list reads: the page's filters and the page size. The client list and the server's first read use the same address, so they share one cache entry. */
export function productsApiUrl(filters: ProductFilters): string {
  const query = new URLSearchParams({ q: filters.q, status: filters.status, sort: filters.sort, page: String(filters.page), limit: String(PRODUCT_PAGE_SIZE) });
  if (filters.stock) query.set("stock", filters.stock);
  return `/api/dashboard/products?${query.toString()}`;
}
