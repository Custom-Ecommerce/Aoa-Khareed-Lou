"use client";

import type { Order as PayloadOrderDoc } from "@markaz/contracts";
import type { ServerRead } from "@markaz/web-query/react";
import Link from "next/link";
import { CalendarDays, DollarSign, ShoppingCart } from "lucide-react";
import { OnboardingChecklist } from "@/components/dashboard/OnboardingChecklist";
import { PlanBanner } from "@/components/dashboard/PlanBanner";
import { FirstSteps } from "@/components/dashboard/home/FirstSteps";
import { NeedsAttention } from "@/components/dashboard/home/NeedsAttention";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable } from "@/components/dashboard/shared/DataTable";
import type { ColumnDef } from "@/components/dashboard/shared/DataTable";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { MetricTile } from "@/components/dashboard/shared/MetricTile";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { OrderStatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { formatDate, formatRs } from "@/lib/format";
import type { HomeData } from "@/lib/home-data";
import { attentionItems, firstSteps } from "@/lib/home-view";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { readPlanUsage } from "@/lib/plan-usage";
import { storeHref } from "@/lib/store-routes";

function buildRecentOrderColumns(storeId: string): ColumnDef<PayloadOrderDoc>[] {
  return [
  {
    header: "Order",
    render: (o) => (
      <Link
        href={storeHref(storeId, `/orders/${o.id}`)}
        className="flex min-h-11 flex-col justify-center underline-offset-4 hover:underline sm:min-h-0"
      >
        <span className="font-mono text-xs">{o.orderId}</span>
        {/* On a phone the customer sits under the number: six columns pushed the total off the screen. */}
        <span className="block max-w-[8rem] truncate text-xs text-muted-foreground sm:hidden">{o.customerName}</span>
      </Link>
    ),
  },
  { header: "Customer", accessorKey: "customerName", className: "hidden sm:table-cell" },
  { header: "City", accessorKey: "city", className: "hidden sm:table-cell" },
  {
    header: "Total",
    render: (o) => (
      <span className="tabular-nums">{typeof o.total === "number" ? formatRs(o.total) : "—"}</span>
    ),
    className: "text-right",
  },
  {
    header: "Status",
    render: (o) => <OrderStatusBadge status={o.status ?? "unknown"} />,
  },
  {
    header: "Date",
    render: (o) => (
      <span className="text-xs text-muted-foreground tabular-nums">
        {formatDate(o.createdAt)}
      </span>
    ),
    className: "hidden sm:table-cell",
  },
  ];
}

/** The shape of Home while its figures are read (also while a failed read is tried again). */
function HomeSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Loading your store…</span>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:gap-6">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="col-span-2 h-28 rounded-2xl sm:col-span-1" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}

export interface HomeViewProps {
  storeId: string;
  storeName: string;
  url: string;
  role: string | undefined;
  live: boolean;
  activeTheme: string | null | undefined;
  seesOrders: boolean;
  /** S8-B4: money summaries are the owner's (earnings). */
  seesMoney: boolean;
  /** What the server read for this document (S12-B7), or null when it did not (moving between pages, or the read failed). */
  seed?: ServerRead<HomeData> | null;
}

/** What needs attention, today's and this month's figures, the recent orders and the plan. A dashboard, not a list: not re-read on tab focus. */
export function HomeView({ storeId, storeName, url, role, live, activeTheme, seesOrders, seesMoney, seed }: HomeViewProps) {
  const query = useStoreQuery<HomeData>("overview", `/api/dashboard/home?live=${live ? 1 : 0}`, { seed });
  const data = query.data;

  if (data === null) {
    if (query.loading) return <HomeSkeleton />;
    return (
      <div className="flex flex-col items-center gap-3">
        <ErrorState message="Could not load your store's figures." className="w-full" />
        <Button variant="clay-soft" className="min-h-11" onClick={() => void query.refetch()}>Try again</Button>
      </div>
    );
  }

  const { today, monthStart, readiness } = data;
  const monthName = new Date(`${today}T00:00:00Z`).toLocaleString("en-GB", { month: "long", timeZone: "UTC" });
  const plan = readPlanUsage(data.plan);
  const items = attentionItems(
    role,
    {
      unconfirmed: data.all?.unconfirmedCount ?? null,
      pending: data.all?.counts.pending ?? null,
      confirmed: data.all?.counts.confirmed ?? null,
      processing: data.all?.counts.processing ?? null,
      lowStock: data.lowStock,
      unreadMessages: data.unreadMessages,
      openCarts: data.openCarts,
    },
    plan,
  );
  const figure = (value: number | undefined): string => (value === undefined ? "Not available" : value.toLocaleString("en-US"));

  return (
    <>
      {/* ── What needs the seller, first. A new store that is not live yet has its setup card instead of an empty list. ── */}
      {items.length > 0 || readiness === null ? <NeedsAttention storeId={storeId} items={items} /> : null}
      {live ? null : <OnboardingChecklist initial={readiness} />}

      {/* ── Today and this month ──────────────────────────────────────── */}
      {/*
        Sprint 15 phase 1: no trend chips. A comparison with an earlier period needs that period's figures, which this page does not fetch, so nothing is shown.
      */}
      {seesOrders ? (
        <section aria-label="Today and this month" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:gap-6">
          <MetricTile
            label="Orders today"
            value={figure(data.todays?.counts.all)}
            icon={ShoppingCart}
            href={storeHref(storeId, `/orders?from=${today}&to=${today}`)}
          />
          <MetricTile
            label={`Orders in ${monthName}`}
            value={figure(data.months?.counts.all)}
            icon={CalendarDays}
            href={storeHref(storeId, `/orders?from=${monthStart}&to=${today}`)}
          />
          {/* S8-B4: money summaries are the owner's (earnings); the other roles do not see the tile. */}
          {seesMoney ? (
            <MetricTile
              label={`Delivered sales in ${monthName}`}
              value={data.sales === null ? "Not available" : formatRs(data.sales)}
              icon={DollarSign}
              coinVariant="brand"
              href={storeHref(storeId, "/earnings")}
              className="col-span-2 sm:col-span-1"
            />
          ) : null}
        </section>
      ) : null}

      {/* ── Recent orders, or the first steps of a store that has none ── */}
      {seesOrders ? (
        <SectionCard
          title="Recent orders"
          headerAction={
            <Link
              href={storeHref(storeId, "/orders")}
              className="inline-flex min-h-11 min-w-11 items-center justify-end text-xs font-medium text-primary-ink underline-offset-4 hover:underline"
            >
              View all
            </Link>
          }
          noPadding
        >
          {data.recent === null ? (
            <div className="px-5 py-5">
              <ErrorState message="Could not load your recent orders. Reload the page to try again." />
            </div>
          ) : data.recent.length === 0 ? (
            <FirstSteps
              storeId={storeId}
              steps={firstSteps({ role, productCount: data.products, activeTheme: activeTheme, live })}
              url={url}
              storeName={storeName}
            />
          ) : (
            <DataTable
              data={data.recent}
              columns={buildRecentOrderColumns(storeId)}
              keyExtractor={(o) => o.id}
              className="rounded-none border-0 shadow-none"
            />
          )}
        </SectionCard>
      ) : null}

      {/* ── Sprint 6 EP-14: the plan and what is used of it ─────────────── */}
      <PlanBanner compact initial={plan} />
    </>
  );
}
