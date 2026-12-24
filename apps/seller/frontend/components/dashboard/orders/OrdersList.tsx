"use client";

import type { DashboardOrderListItem, DashboardOrderListResponse } from "@markaz/contracts";
import type { ServerRead } from "@markaz/web-query/react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { isPastLastPage } from "@/lib/page-range";
import { storeHref } from "@/lib/store-routes";
import { formatDate, formatRs as money } from "@/lib/format";
import { STATUS_TABS, ordersApiUrl, ordersHref, ordersQuery, type OrderFilters } from "@/lib/order-list-url";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable } from "@/components/dashboard/shared/DataTable";
import type { ColumnDef } from "@/components/dashboard/shared/DataTable";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { PastLastPage } from "@/components/dashboard/shared/PastLastPage";
import { ConfirmationBadge, RiskFlagChips } from "@/components/dashboard/orders/ConfirmationBits";
import { OrderCheckbox, OrderSelectionBar, OrderSelectionProvider, SelectPageCheckbox } from "@/components/dashboard/orders/OrderSelection";
import {
  ORDER_STATUS_LABEL,
  OrderStatusBadge,
  PAYMENT_METHOD_LABEL,
  PaymentStatusBadge,
} from "@/components/dashboard/shared/StatusBadge";

function PaymentCell({ order }: { order: DashboardOrderListItem }) {
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="text-xs text-muted-foreground">{order.paymentMethod ? PAYMENT_METHOD_LABEL[order.paymentMethod] : "—"}</span>
      <PaymentStatusBadge status={order.paymentStatus} />
    </span>
  );
}

function buildOrderColumns(storeId: string, pageIds: readonly string[]): ColumnDef<DashboardOrderListItem>[] {
  return [
    {
      header: <SelectPageCheckbox ids={pageIds} />,
      render: (o) => <OrderCheckbox id={o.id} label={`Select order ${o.orderId}`} />,
      className: "w-11 px-0",
    },
    {
      header: "Order",
      render: (o) => (
        <Link
          href={storeHref(storeId, `/orders/${o.id}`)}
          className="font-mono text-xs text-foreground underline-offset-4 hover:underline"
        >
          {o.orderId}
        </Link>
      ),
    },
    {
      header: "Status",
      render: (o) => (
        <span className="flex flex-col items-start gap-1">
          <OrderStatusBadge status={o.status} />
          <ConfirmationBadge status={o.confirmationStatus} />
        </span>
      ),
    },
    { header: "Payment", render: (o) => <PaymentCell order={o} /> },
    { header: "Flags", render: (o) => <RiskFlagChips flags={o.riskFlags} />, className: "hidden lg:table-cell" },
    { header: "Customer", render: (o) => o.customerName ?? "—" },
    { header: "City", render: (o) => o.city ?? "—", className: "hidden md:table-cell" },
    {
      header: "Total",
      render: (o) => <span className="tabular-nums font-medium">{money(o.total)}</span>,
      className: "text-right",
    },
    {
      header: "Date",
      render: (o) => <span className="text-xs text-muted-foreground tabular-nums">{formatDate(o.createdAt)}</span>,
    },
  ];
}

const FIELD = "h-11 md:h-8";

/** Phone layout: one card per order, nothing wider than the screen. */
function OrderCard({ storeId, order }: { storeId: string; order: DashboardOrderListItem }) {
  return (
    <li className="flex items-start">
      <OrderCheckbox id={order.id} label={`Select order ${order.orderId}`} />
      <Link
        href={storeHref(storeId, `/orders/${order.id}`)}
        className="flex min-w-0 flex-1 flex-col gap-2 rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/40"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-sm font-medium">{order.orderId}</span>
          <OrderStatusBadge status={order.status} className="shrink-0" />
        </span>
        <span className="min-w-0 break-words text-sm">
          {order.customerName ?? "—"}
          {order.city ? <span className="text-muted-foreground"> · {order.city}</span> : null}
        </span>
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {order.paymentMethod ? PAYMENT_METHOD_LABEL[order.paymentMethod] : "—"}
          <PaymentStatusBadge status={order.paymentStatus} />
        </span>
        <ConfirmationBadge status={order.confirmationStatus} />
        <RiskFlagChips flags={order.riskFlags} />
        <span className="flex items-center justify-between gap-2 text-sm">
          <span className="tabular-nums font-medium">{money(order.total)}</span>
          <span className="text-xs text-muted-foreground tabular-nums">{formatDate(order.createdAt)}</span>
        </span>
      </Link>
    </li>
  );
}

function StatusTabs({ storeId, filters, list }: { storeId: string; filters: OrderFilters; list: DashboardOrderListResponse }) {
  const tabs: Array<{ value: string; label: string; count: number }> = [
    { value: "", label: "All", count: list.counts.all },
    ...STATUS_TABS.map((status) => ({ value: status, label: ORDER_STATUS_LABEL[status], count: list.counts[status] })),
  ];
  if (list.counts.returned > 0 || filters.status === "returned") {
    tabs.push({ value: "returned", label: ORDER_STATUS_LABEL.returned, count: list.counts.returned });
  }
  return (
    <nav aria-label="Order status" className="flex flex-wrap items-center gap-2">
      {tabs.map((tab) => {
        const active = filters.status === tab.value && filters.confirmation === "";
        return (
          <Link
            key={tab.value || "all"}
            href={ordersHref(storeId, { ...filters, status: tab.value, confirmation: "", page: 1 })}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground md:min-h-8"
                : "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted md:min-h-8"
            }
          >
            {tab.label}
            <span className="tabular-nums">{tab.count}</span>
          </Link>
        );
      })}
      {/* Sprint 5 EP-11.US01: the orders waiting for a confirmation call, whatever their status. Kept out of the status counts. */}
      {(list.unconfirmedCount ?? 0) > 0 || filters.confirmation === "unconfirmed" ? (
        <Link
          href={ordersHref(storeId, { ...filters, status: "", confirmation: filters.confirmation === "unconfirmed" ? "" : "unconfirmed", page: 1 })}
          aria-current={filters.confirmation === "unconfirmed" ? "page" : undefined}
          className={
            filters.confirmation === "unconfirmed"
              ? "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-warning px-3 py-1 text-xs font-medium text-warning-foreground md:min-h-8"
              : "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-warning/60 bg-warning/10 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-warning/20 md:min-h-8"
          }
        >
          Needs confirmation
          <span className="tabular-nums">{list.unconfirmedCount ?? 0}</span>
        </Link>
      ) : null}
    </nav>
  );
}

function OrdersLoading() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading orders">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-20 rounded-full" />
        ))}
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-2xl" />
      ))}
    </div>
  );
}

/**
 * Tabs, list and pager (S12-B3: read through the cache layer). Key it on the filters, so a change starts from the loading state. A plain list: it is read
 * again when the tab gets the focus, and a re-read that fails leaves what is on screen.
 */
export function OrdersList({ storeId, filters, seed }: { storeId: string; filters: OrderFilters; seed?: ServerRead<DashboardOrderListResponse> | null }) {
  const query = useStoreQuery<DashboardOrderListResponse>("orders", ordersApiUrl(filters), { refreshOnFocus: true, seed });
  const list = query.data?.counts ? query.data : null;

  // The skeleton also stays up while a failed read is tried again.
  if (list === null) {
    if (query.loading) return <OrdersLoading />;
    return (
      <div className="flex flex-col items-center gap-3">
        <ErrorState message="Could not load your orders." className="w-full" />
        <Button variant="clay-soft" className={FIELD} onClick={() => void query.refetch()}>Try again</Button>
      </div>
    );
  }

  const searching = filters.q !== "" || filters.from !== "" || filters.to !== "" || filters.channel !== "";
  const pastEnd = isPastLastPage(filters.page, list.totalPages);
  const noOrdersAtAll = list.counts.all === 0 && !searching;
  const pageHref = (page: number): string => ordersHref(storeId, { ...filters, page });

  return (
    <div className="flex flex-col gap-4">
      <StatusTabs storeId={storeId} filters={filters} list={list} />

      {noOrdersAtAll ? (
        <EmptyState
          headingLevel={2}
          title="No orders yet"
          description="Your orders will appear here once customers start buying."
          icon={<ShoppingCart className="size-7" strokeWidth={1.5} />}
        />
      ) : pastEnd ? (
        <PastLastPage page={filters.page} totalPages={list.totalPages} lastPageHref={pageHref(list.totalPages)} />
      ) : list.docs.length === 0 ? (
        <EmptyState
          headingLevel={2}
          title="No matching orders"
          description="No order matches these filters. Remove one above, or clear them all."
          action={<Button variant="clay-soft" className={FIELD} render={<Link href={storeHref(storeId, "/orders")} />}>Clear filters</Button>}
        />
      ) : (
        // Keyed on the filters and page, so changing either starts with nothing selected.
        <OrderSelectionProvider key={ordersQuery(filters)} storeId={storeId}>
          <div className="sm:hidden">
            <SelectPageCheckbox ids={list.docs.map((order) => order.id)} showText />
          </div>
          <ul className="flex flex-col gap-3 sm:hidden">
            {list.docs.map((order) => (
              <OrderCard key={order.id} storeId={storeId} order={order} />
            ))}
          </ul>
          <div className="hidden sm:block">
            <DataTable data={list.docs} columns={buildOrderColumns(storeId, list.docs.map((order) => order.id))} keyExtractor={(o) => o.id} />
          </div>
          <OrderSelectionBar />
        </OrderSelectionProvider>
      )}

      {list.totalPages > 1 && !pastEnd ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {list.page} of {list.totalPages}
          </span>
          <div className="flex gap-2">
            {list.hasPrevPage ? <Button variant="clay-soft" className={FIELD} render={<Link href={pageHref(list.page - 1)} />}>Previous</Button> : null}
            {list.hasNextPage ? <Button variant="clay-soft" className={FIELD} render={<Link href={pageHref(list.page + 1)} />}>Next</Button> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
