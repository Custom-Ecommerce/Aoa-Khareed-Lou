"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, Loader2, Users } from "lucide-react";
import type { CustomerList, CustomerRow } from "@markaz/contracts";
import { FormAlert } from "@/components/auth/AccountCard";
import { ClientPager } from "@/components/dashboard/shared/ClientPager";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { FilterChips } from "@/components/dashboard/shared/FilterChips";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { SearchField } from "@/components/dashboard/shared/SearchField";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useActiveStoreId } from "@/lib/dashboard-context";
import {
  CUSTOMER_PAGE_SIZE,
  DEFAULT_CUSTOMER_FILTERS,
  SORT_OPTIONS,
  customerPath,
  displayName,
  displayPhone,
  filterQuery,
  type CustomerFilters,
  type CustomerSortValue,
} from "@/lib/customer-view";
import { formatDate, formatRs } from "@/lib/format";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { storeBasePath } from "@/lib/store-routes";

const dateOf = (iso: string | null): string => (iso === null ? "" : formatDate(iso));

async function problemOf(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return typeof data?.error === "string" ? data.error : fallback;
}

type ToggleKey = "repeat" | "hasEmail" | "unsubscribed";
const FILTER_CHIPS: ReadonlyArray<{ value: ToggleKey; label: string }> = [
  { value: "repeat", label: "Repeat customers" },
  { value: "hasEmail", label: "Has email" },
  { value: "unsubscribed", label: "Unsubscribed" },
];

/**
 * Sprint 5 EP-10.US02 (D-107): the seller's customers. Derived from orders, grouped by phone, so there is nothing to add or delete here. Search, three
 * filters, a sort, paging and a CSV export.
 * Sprint 15 phase 9: one toolbar (search, filter chips, sort), a skeleton of the real rows while loading, the shared error with "Try again", an empty state
 * that says what to do, one date format ("30 Nov 2026"). Cards below 1280 px (the content column next to the menu is ~960 px), a table with a sticky header
 * above, and the whole row of a card is the link (44 px and more).
 */
export default function DashboardCustomersPage() {
  const storeId = useActiveStoreId();
  const storeFetch = useStoreFetch();
  const base = `/api/proxy/stores/${encodeURIComponent(storeId)}`;

  const [filters, setFilters] = useState<CustomerFilters>(DEFAULT_CUSTOMER_FILTERS);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CustomerList | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  // A late answer of an older request must never replace a newer one.
  const latest = useRef(0);

  // The search box is applied 400 ms after the last key, and goes back to page 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => (current.q === searchText.trim() ? current : { ...current, q: searchText.trim() }));
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchText]);

  const load = useCallback(async () => {
    const ticket = (latest.current += 1);
    setBusy(true);
    setError(null);
    try {
      const res = await storeFetch(`${base}/customers?${filterQuery(filters, { page, limit: CUSTOMER_PAGE_SIZE })}`, { cache: "no-store" });
      if (ticket !== latest.current) return;
      if (!res.ok) {
        setError(await problemOf(res, "The customers could not be loaded."));
        return;
      }
      setData((await res.json()) as CustomerList);
    } catch {
      if (ticket === latest.current) setError("Could not reach the server. Please try again.");
    } finally {
      if (ticket === latest.current) setBusy(false);
    }
  }, [base, filters, page, storeFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  function change(next: Partial<CustomerFilters>) {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
  }

  function clearAll() {
    setSearchText("");
    setFilters(DEFAULT_CUSTOMER_FILTERS);
    setPage(1);
  }

  async function exportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const res = await storeFetch(`${base}/customers/export?${filterQuery(filters)}`, { cache: "no-store" });
      if (!res.ok) {
        setExportError(await problemOf(res, "The file could not be made."));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "customers.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Could not reach the server. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  const docs = data?.docs ?? [];
  const filtered = filters.q !== "" || filters.repeat || filters.hasEmail || filters.unsubscribed;
  const total = data?.totalDocs ?? 0;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Customers" description="Everyone who ordered from your store, grouped by phone number. Keep a private note on each.">
        <Button variant="outline" className="min-h-11 w-full sm:w-auto md:min-h-9" onClick={() => void exportCsv()} disabled={exporting} aria-busy={exporting}>
          {exporting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
          Export CSV
        </Button>
      </PageHeader>

      {exportError ? <FormAlert tone="error">{exportError}</FormAlert> : null}

      <div className="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-4 md:grid-cols-[minmax(0,1fr)_14rem] md:items-end">
        <SearchField id="customer-search" value={searchText} onChange={setSearchText} placeholder="Name, phone or email" />
        <div className="grid gap-1.5">
          <Label htmlFor="customer-sort">Sort by</Label>
          <select
            id="customer-sort"
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
            value={filters.sort}
            onChange={(event) => change({ sort: event.target.value as CustomerSortValue })}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 md:col-span-2">
          <FilterChips label="Show only" items={FILTER_CHIPS} isSelected={(value) => filters[value]} onSelect={(value) => change({ [value]: !filters[value] })} />
          {filtered ? (
            <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-primary-ink underline-offset-4 hover:underline md:min-h-9" onClick={clearAll}>
              Clear all
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <ErrorState headingLevel={2} message={error} onRetry={() => void load()} />
      ) : data === null ? (
        <TableSkeleton label="Loading customers" withToolbar={false} rows={6} />
      ) : docs.length === 0 ? (
        <EmptyState
          headingLevel={2}
          icon={<Users className="size-7" strokeWidth={1.5} aria-hidden="true" />}
          title={filtered ? "No customer matches" : "No customers yet"}
          description={filtered ? "Try another search or clear the filters." : "A customer appears here after their first order. Share your store link to get one."}
          action={
            filtered ? (
              <Button variant="outline" className="min-h-11 md:min-h-9" onClick={clearAll}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {total} customer{total === 1 ? "" : "s"}
          </p>

          <ul className="flex min-w-0 flex-col gap-3 xl:hidden" aria-busy={busy} aria-label="Customers">
            {docs.map((customer) => (
              <li key={customer.id} className="min-w-0">
                <CustomerCard customer={customer} to={customerPath(storeBasePath(storeId), customer.id)} />
              </li>
            ))}
          </ul>

          <div className="hidden min-w-0 overflow-hidden rounded-2xl border border-border xl:block" aria-busy={busy}>
            <table className="w-full table-fixed text-left text-sm">
              <caption className="sr-only">Customers</caption>
              <thead className="sticky top-0 z-10 bg-muted/60 text-xs text-muted-foreground backdrop-blur">
                <tr>
                  <th scope="col" className="p-3 font-medium">Customer</th>
                  <th scope="col" className="w-24 p-3 text-right font-medium">Orders</th>
                  <th scope="col" className="w-24 p-3 text-right font-medium">Delivered</th>
                  <th scope="col" className="w-36 p-3 text-right font-medium">Total spent</th>
                  <th scope="col" className="w-32 p-3 font-medium">Last order</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((customer) => (
                  <tr key={customer.id} className="border-t border-border hover:bg-muted/30">
                    <td className="min-w-0 p-3">
                      <Link href={customerPath(storeBasePath(storeId), customer.id)} className="block min-w-0 font-medium text-foreground underline-offset-4 hover:underline">
                        <span className="block truncate">{displayName(customer.name, customer.phone, customer.email)}</span>
                      </Link>
                      <span className="block truncate text-xs text-muted-foreground">{contactLine(customer)}</span>
                      <TagList tags={customer.tags} unsubscribed={customer.unsubscribed} />
                    </td>
                    <td className="p-3 text-right tabular-nums">{customer.orderCount}</td>
                    <td className="p-3 text-right tabular-nums">{customer.deliveredCount}</td>
                    <td className="p-3 text-right font-medium tabular-nums">{formatRs(customer.totalSpent)}</td>
                    <td className="p-3 tabular-nums">{dateOf(customer.lastOrderAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data ? <ClientPager page={data.page} totalPages={data.totalPages} onPage={setPage} busy={busy} /> : null}
        </>
      )}
    </div>
  );
}

function contactLine(customer: CustomerRow): string {
  return [displayPhone(customer.phone), customer.email].filter(Boolean).join(", ") || "No phone or email";
}

function TagList({ tags, unsubscribed }: { tags: readonly string[]; unsubscribed: boolean }) {
  if (tags.length === 0 && !unsubscribed) return null;
  return (
    <span className="mt-1.5 flex flex-wrap gap-1">
      {unsubscribed ? <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">Unsubscribed</span> : null}
      {tags.map((tag) => (
        <span key={tag} className="max-w-full truncate rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
          {tag}
        </span>
      ))}
    </span>
  );
}

function CustomerCard({ customer, to }: { customer: CustomerRow; to: string }) {
  return (
    <Link href={to} className="flex min-h-11 min-w-0 flex-col gap-1 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted/30 active:bg-muted/40">
      <span className="flex min-w-0 items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{displayName(customer.name, customer.phone, customer.email)}</span>
        <span className="shrink-0 text-sm font-semibold tabular-nums">{formatRs(customer.totalSpent)}</span>
      </span>
      <span className="truncate text-sm text-muted-foreground">{contactLine(customer)}</span>
      <span className="text-xs text-muted-foreground">
        {customer.orderCount} order{customer.orderCount === 1 ? "" : "s"}, {customer.deliveredCount} delivered
        {customer.lastOrderAt ? `. Last order ${dateOf(customer.lastOrderAt)}` : ""}
      </span>
      <TagList tags={customer.tags} unsubscribed={customer.unsubscribed} />
    </Link>
  );
}
