import Link from "next/link";
import { X } from "lucide-react";
import type { DashboardOrderListResponse } from "@markaz/contracts";
import { resolveStorePage } from "@/lib/resolve-store-page";
import { seedFromApi } from "@/lib/server-seed";
import { storeHref } from "@/lib/store-routes";
import { formatDate } from "@/lib/format";
import { CHANNEL_LABEL, ORDER_SEARCH_MAX, ordersApiUrl, ordersHref, ordersQuery, readOrderFilters, type OrderFilters, type OrderSearchParams } from "@/lib/order-list-url";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { OrdersList } from "@/components/dashboard/orders/OrdersList";
import { SalesExportButton } from "@/components/dashboard/SalesExportButton";
import { ORDER_STATUS_LABEL } from "@/components/dashboard/shared/StatusBadge";

// EP-02 OB-1b: the seller order list. Every filter lives in the URL (status, q, from, to, channel, page), so the back button and a reload keep them.
// The page (server) reads the address and draws the search form; the list itself is read through the cache layer (S12-B3).

const FIELD = "h-11 md:h-8";

/** Sprint 15 phase 5 (C3): every filter in force, each removable on its own. The status is not repeated here when its tab already shows it. */
function ActiveFilters({ storeId, filters }: { storeId: string; filters: OrderFilters }) {
  const chips: Array<{ key: string; label: string; without: Partial<OrderFilters> }> = [];
  if (filters.q) chips.push({ key: "q", label: `Search: ${filters.q}`, without: { q: "" } });
  if (filters.from) chips.push({ key: "from", label: `From ${formatDate(filters.from)}`, without: { from: "" } });
  if (filters.to) chips.push({ key: "to", label: `To ${formatDate(filters.to)}`, without: { to: "" } });
  if (filters.channel) chips.push({ key: "channel", label: CHANNEL_LABEL[filters.channel], without: { channel: "" } });
  if (filters.status) chips.push({ key: "status", label: ORDER_STATUS_LABEL[filters.status], without: { status: "" } });
  if (filters.confirmation) chips.push({ key: "confirmation", label: "Needs confirmation", without: { confirmation: "" } });
  if (chips.length === 0) return null;
  return (
    <ul aria-label="Active filters" className="flex flex-wrap items-center gap-2 text-xs">
      {chips.map((chip) => (
        <li key={chip.key} data-filter={chip.key}>
          <Link
            href={ordersHref(storeId, { ...filters, ...chip.without, page: 1 })}
            aria-label={`Remove filter: ${chip.label}`}
            className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-border bg-muted px-3 font-medium break-all transition-colors hover:bg-muted/60 md:min-h-7"
          >
            {chip.label}
            <X className="size-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
      <li>
        <Link href={storeHref(storeId, "/orders")} className="inline-flex min-h-11 items-center px-2 font-medium text-primary-ink underline-offset-4 hover:underline md:min-h-7">
          Clear all
        </Link>
      </li>
    </ul>
  );
}

export default async function DashboardOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<OrderSearchParams>;
}) {
  const { storeId } = await params;
  const resolved = await resolveStorePage(storeId);
  if (!resolved.ok) return resolved.view;
    const filters = readOrderFilters(await searchParams);
  // The list is read here for the document itself (lib/server-seed.ts); moving between pages is answered by the cache.
  const seed = await seedFromApi<DashboardOrderListResponse>(resolved.ctx.token, storeId, ordersApiUrl(filters));

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Orders">
        {/* S8-B7: the report takes the status and the dates of this list; a search and the confirmation tab are not part of it. */}
        <SalesExportButton filters={{ status: filters.status, from: filters.from, to: filters.to }} note="Uses the status and dates above, not the search or the channel." />
      </PageHeader>

      {/* A plain GET form: Enter or the button submits, and the filters land in the URL. The tab is kept, the page resets. */}
      {/* On a phone: the search across the screen, the two dates side by side, then the channel and the button.
          Keyed on the filters: removing a chip is an in-app navigation, and the fields must show what is in force, not what was typed before. */}
      <form key={`form:${ordersQuery(filters)}`} className="grid grid-cols-2 items-end gap-2 md:flex md:flex-wrap" role="search">
        {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
        {filters.confirmation ? <input type="hidden" name="confirmation" value={filters.confirmation} /> : null}
        <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs text-muted-foreground md:w-64">
          Search
          <Input
            name="q"
            defaultValue={filters.q}
            maxLength={ORDER_SEARCH_MAX}
            placeholder="Order number, phone or name"
            aria-label="Search orders by order number, phone or customer name"
            className={FIELD}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
          From
          <Input type="date" name="from" defaultValue={filters.from} max={filters.to || undefined} className={`${FIELD} md:w-40`} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
          To
          <Input type="date" name="to" defaultValue={filters.to} min={filters.from || undefined} className={`${FIELD} md:w-40`} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
          Channel
          <select name="channel" defaultValue={filters.channel} className={`${FIELD} w-full rounded-lg border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:w-40`}>
            <option value="">All channels</option>
            {Object.entries(CHANNEL_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="clay-soft" className={FIELD}>Search</Button>
      </form>

      <ActiveFilters storeId={storeId} filters={filters} />

      <OrdersList key={ordersQuery(filters)} storeId={storeId} filters={filters} seed={seed} />
    </div>
  );
}
