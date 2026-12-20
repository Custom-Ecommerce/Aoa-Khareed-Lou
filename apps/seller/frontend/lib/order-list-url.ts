// The address of the seller's order list. Every filter lives in the URL (status, q, from, to, channel, page), so the back button and a reload keep them.
// Pure, so the server page and the client list write the same address.
import type { DashboardOrderStatus } from "@markaz/contracts";
import { storeHref } from "@/lib/store-routes";

export const ORDER_PAGE_SIZE = 20;
export const ORDER_SEARCH_MAX = 40;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** Where an order was made: the web store or the counter. */
export const CHANNEL_LABEL: Record<string, string> = { online: "Online store", pos: "Counter (POS)" };

/** The tabs, in flow order. Returned is added only when the store has returned orders (EP-13). */
export const STATUS_TABS: readonly DashboardOrderStatus[] = ["pending", "confirmed", "processing", "dispatched", "delivered", "cancelled"];
const ALL_STATUSES: readonly string[] = [...STATUS_TABS, "returned"];

export type OrderSearchParams = Record<string, string | string[] | undefined>;

export interface OrderFilters {
  status: string;
  q: string;
  from: string;
  to: string;
  page: number;
  /** Sprint 5 EP-11.US01: "unconfirmed" shows only the orders waiting for the seller's phone confirmation. */
  confirmation: string;
  /** "online", "pos" or "" for both. */
  channel: string;
}

const single = (value: string | string[] | undefined): string => (typeof value === "string" ? value : "");

/** What the URL asks for, cleaned: an unknown status or a malformed date is simply ignored. */
export function readOrderFilters(search: OrderSearchParams): OrderFilters {
  const status = single(search.status);
  const from = single(search.from);
  const to = single(search.to);
  return {
    status: ALL_STATUSES.includes(status) ? status : "",
    q: single(search.q).trim().slice(0, ORDER_SEARCH_MAX),
    from: DAY_PATTERN.test(from) ? from : "",
    to: DAY_PATTERN.test(to) ? to : "",
    page: Math.max(1, Number.parseInt(single(search.page), 10) || 1),
    confirmation: single(search.confirmation) === "unconfirmed" ? "unconfirmed" : "",
    channel: single(search.channel) in CHANNEL_LABEL ? single(search.channel) : "",
  };
}

/** The query string for a set of filters, without empty values and without page=1. */
export function ordersQuery(filters: OrderFilters): string {
  const query = new URLSearchParams();
  if (filters.status) query.set("status", filters.status);
  if (filters.q) query.set("q", filters.q);
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  if (filters.confirmation) query.set("confirmation", filters.confirmation);
  if (filters.channel) query.set("channel", filters.channel);
  if (filters.page > 1) query.set("page", String(filters.page));
  return query.toString();
}

export function ordersHref(storeId: string, filters: OrderFilters): string {
  const query = ordersQuery(filters);
  return storeHref(storeId, query ? `/orders?${query}` : "/orders");
}

/** What the list reads: the page's filters and the page size. */
export function ordersApiUrl(filters: OrderFilters): string {
  const query = new URLSearchParams(ordersQuery(filters));
  query.set("limit", String(ORDER_PAGE_SIZE));
  return `/api/dashboard/orders?${query.toString()}`;
}
