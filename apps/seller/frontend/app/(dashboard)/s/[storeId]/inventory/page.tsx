"use client";

import type { InventoryAdjustResponse, InventoryProduct, InventoryVariant, StockHistoryEntry } from "@markaz/contracts";
import type { ListEnvelope } from "@markaz/api-compat";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { History, Minus, Plus, Search } from "lucide-react";

import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useDashboard, useStoreHref } from "@/lib/dashboard-context";
import { roleCan } from "@/lib/role-access";
import { refusalMessage } from "@/lib/product-actions";
import { needingAttention, orderByUrgency, STOCK_REASONS } from "@/lib/inventory-view";
import { formatDateTime, stockReasonLabel, stockStatusLabel } from "@/lib/format";
import { RefreshButton } from "@/components/dashboard/shared/RefreshButton";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { SaveBar } from "@/components/dashboard/shared/SaveBar";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { Thumb } from "@/components/dashboard/shared/Thumb";
import { DataTable, type ColumnDef } from "@/components/dashboard/shared/DataTable";
import { LoadingState } from "@/components/dashboard/shared/LoadingState";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

interface Row {
  product: InventoryProduct;
  variant: InventoryVariant;
}

const DEFAULT_REASON = STOCK_REASONS[0];
const PAGE_SIZE = 50;

/** The history of one variant, newest first, in a side panel so it opens next to the row that asked for it. */
function StockHistory({ row, onClose }: { row: Row; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const { product, variant } = row;
  const params = new URLSearchParams({ productId: product.id, variantId: variant.id, page: String(page), limit: "10" });
  // S12-B3: read through the cache layer. Stock: asked afresh every time the panel opens.
  const query = useStoreQuery<ListEnvelope<StockHistoryEntry>>("inventory", `/api/dashboard/inventory/history?${params.toString()}`, { quiet: true });
  const history = query.data;
  const error = query.error;

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Stock history</SheetTitle>
          <SheetDescription dir="auto">{product.title} · {variant.title}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-6">
          {error ? (
            <ErrorState message={error} />
          ) : !history ? (
            <LoadingState />
          ) : history.docs.length === 0 ? (
            <EmptyState title="No changes yet" description="Every change to this count will be listed here, with the reason." />
          ) : (
            <>
              <ol className="flex flex-col gap-2">
                {history.docs.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-1 rounded-xl border bg-card p-3">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-medium tabular-nums">{entry.delta > 0 ? `+${entry.delta}` : entry.delta}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{entry.previousQuantity} → {entry.quantity}</span>
                    </span>
                    <span className="text-sm">{stockReasonLabel(entry.reason)}</span>
                    <span className="text-xs text-muted-foreground">{formatDateTime(entry.changedAt)} · {entry.actor ? "You" : "Order"}</span>
                  </li>
                ))}
              </ol>
              {history.totalPages > 1 ? (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground tabular-nums">Page {page} of {history.totalPages}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" className="h-11 md:h-9" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                    <Button variant="outline" className="h-11 md:h-9" disabled={page >= history.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Per-variant stock. A quantity goes through the adjust endpoint, as the count the seller entered: the backend works out
 * the change from what it holds at that moment, so a sale made while this page was open is never overwritten (D-034).
 * The low-stock threshold and the track toggle are product edits, through PATCH.
 *
 * This page is the only place stock changes, so every product has to be reachable: it searches and pages. Unsaved counts
 * belong to the rows on screen, so both stay locked until those counts are saved or put back.
 */
export default function InventoryPage() {
  // A cashier reads the stock and its history; the counts, the warning level and the tracking are for a role that may change them.
  const canWrite = roleCan(useDashboard().activeStore.role, "inventory.write");
  const storeFetch = useStoreFetch();
  const href = useStoreHref();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const listQuery = new URLSearchParams({ q: query, page: String(page), limit: String(PAGE_SIZE) });
  const { data, loading, error, refetch } = useStoreQuery<ListEnvelope<InventoryProduct>>("inventory", `/api/dashboard/inventory?${listQuery.toString()}`);

  const [counts, setCounts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<string>(DEFAULT_REASON);
  const [saving, setSaving] = useState(false);
  const [historyOf, setHistoryOf] = useState<Row | null>(null);
  // Sprint 15 phase 8: show only the variants that need attention. It filters the page on screen; the seller can still search all products.
  const [attentionOnly, setAttentionOnly] = useState(false);
  // What the adjust call just answered, shown until the list has been read again, so the status never lags the save.
  const [justSaved, setJustSaved] = useState<Record<string, { quantity: number; availability: string }>>({});

  useEffect(() => {
    setJustSaved({});
  }, [data]);

  // Out of stock first, then low stock, then the rest, in the order the server gave them (a stable sort).
  const rows = useMemo<Row[]>(
    () => orderByUrgency((data?.docs ?? []).flatMap((product) => product.variants.map((variant) => ({ product, variant })))),
    [data],
  );
  const needAttention = needingAttention(rows).length;
  const shownRows = attentionOnly ? needingAttention(rows) : rows;

  const edited = rows.flatMap(({ product, variant }) => {
    const raw = counts[variant.id];
    if (raw === undefined || raw.trim() === "" || !variant.trackQuantity) return [];
    const setTo = Number(raw);
    if (!Number.isInteger(setTo) || setTo < 0 || setTo === variant.stockQuantity) return [];
    return [{ productId: product.id, variantId: variant.id, setTo, reason: reason.trim() }];
  });
  const locked = edited.length > 0;
  const totalPages = data?.totalPages ?? 0;

  function runSearch(event: FormEvent) {
    event.preventDefault();
    if (locked) return;
    setPage(1);
    setQuery(search.trim());
  }

  async function saveCounts() {
    if (reason.trim() === "") {
      toast.error("Enter a reason for this change.");
      return;
    }
    setSaving(true);
    try {
      const res = await storeFetch("/api/dashboard/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: edited }),
      });
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(refusalMessage(body, "Could not update stock."));
      } else {
        const outcome = body as InventoryAdjustResponse;
        const failedIds = new Set<string>();
        const applied: Record<string, { quantity: number; availability: string }> = {};
        for (const result of outcome.results) {
          if (result.ok) {
            applied[result.variantId] = { quantity: result.quantity, availability: result.availability };
            continue;
          }
          failedIds.add(result.variantId);
          const row = rows.find(({ variant }) => variant.id === result.variantId);
          toast.error(`${row?.product.title ?? "A variant"}: ${result.message}`);
        }
        setJustSaved(applied);
        toast.success(`Updated ${outcome.succeeded} of ${outcome.results.length}.`);
        // A refused line keeps what the seller typed, so it can be corrected.
        setCounts((current) => Object.fromEntries(Object.entries(current).filter(([id]) => failedIds.has(id))));
      }
      refetch();
    } catch {
      toast.error("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  /** `variants` in a PATCH is the whole list, so every variant is named and only this one carries a change. */
  async function patchVariant(row: Row, change: { trackQuantity?: boolean; lowStockThreshold?: number | null }) {
    const variants = row.product.variants.map((variant) => (variant.id === row.variant.id ? { id: variant.id, ...change } : { id: variant.id }));
    try {
      const res = await storeFetch(`/api/dashboard/products/${row.product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variants }),
      });
      if (!res.ok) toast.error(refusalMessage(await res.json().catch(() => null)));
      refetch();
    } catch {
      toast.error("Could not reach the server. Please try again.");
    }
  }

  function saveThreshold(row: Row, raw: string) {
    const value = raw.trim() === "" ? null : Number(raw);
    if (value !== null && (!Number.isInteger(value) || value < 0)) {
      toast.error("The threshold must be a whole number, 0 or more.");
      return;
    }
    if (value !== row.variant.lowStockThreshold) void patchVariant(row, { lowStockThreshold: value });
  }

  /** The count of one variant: a stepper with 44 px buttons and a numeric field. Typing and the buttons edit the same unsaved value. */
  function quantityControl(row: Row) {
    const { variant } = row;
    if (!variant.trackQuantity) return <span className="text-sm text-muted-foreground">Not counted</span>;
    const shown = counts[variant.id] ?? String(justSaved[variant.id]?.quantity ?? variant.stockQuantity);
    if (!canWrite) return <span className="text-sm tabular-nums">{shown} in stock</span>;
    const bump = (by: number) => {
      const base = Number(shown);
      const next = Math.max(0, (Number.isFinite(base) ? base : 0) + by);
      setCounts((current) => ({ ...current, [variant.id]: String(next) }));
    };
    const changed = counts[variant.id] !== undefined && Number(counts[variant.id]) !== variant.stockQuantity;
    return (
      <span className="flex items-center gap-1">
        <Button type="button" variant="outline" size="icon" className="size-11 md:size-9" aria-label={`One less ${variant.title}`} onClick={() => bump(-1)}>
          <Minus aria-hidden="true" />
        </Button>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          className={"h-11 w-20 text-center tabular-nums md:h-9 " + (changed ? "border-warning" : "")}
          aria-label={`Quantity of ${row.product.title} ${variant.title}`}
          value={shown}
          onChange={(e) => setCounts((current) => ({ ...current, [variant.id]: e.target.value }))}
        />
        <Button type="button" variant="outline" size="icon" className="size-11 md:size-9" aria-label={`One more ${variant.title}`} onClick={() => bump(1)}>
          <Plus aria-hidden="true" />
        </Button>
      </span>
    );
  }

  const statusBadge = ({ variant }: Row) => {
    const availability = justSaved[variant.id]?.availability ?? variant.availability;
    return <StatusBadge status={availability} label={stockStatusLabel(availability)} />;
  };

  const trackBox = (row: Row) => (
    <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
      <Checkbox
        aria-label={`Track quantity of ${row.product.title} ${row.variant.title}`}
        checked={row.variant.trackQuantity}
        onCheckedChange={(checked) => void patchVariant(row, { trackQuantity: checked === true })}
      />
      <span className="md:sr-only">Count this</span>
    </label>
  );

  const thresholdInput = (row: Row) => (
    <Input
      key={`${row.variant.id}-${row.variant.lowStockThreshold ?? ""}`}
      type="number"
      inputMode="numeric"
      min={0}
      step={1}
      className="h-11 w-24 tabular-nums md:h-9 md:w-20"
      aria-label={`Low stock threshold of ${row.product.title} ${row.variant.title}`}
      defaultValue={row.variant.lowStockThreshold ?? ""}
      disabled={!row.variant.trackQuantity}
      onBlur={(e) => saveThreshold(row, e.target.value)}
    />
  );

  const historyButton = (row: Row) => (
    <Button type="button" variant="ghost" className="h-11 md:h-9" onClick={() => setHistoryOf(row)} aria-label={`History of ${row.product.title} ${row.variant.title}`}>
      <History aria-hidden="true" /> History
    </Button>
  );

  const columns: ColumnDef<Row>[] = [
    {
      header: "Product",
      render: (row) => (
        <span className="flex max-w-80 items-center gap-3">
          <Thumb src={row.product.imageUrl} className="size-12" />
          <span className="flex min-w-0 flex-col">
            <span dir="auto" className="truncate font-medium">{row.product.title}</span>
            <span className="truncate text-xs text-muted-foreground">{row.variant.title}{row.variant.sku ? ` · ${row.variant.sku}` : ""}</span>
          </span>
        </span>
      ),
    },
    { header: "Status", render: statusBadge },
    { header: "Count", render: quantityControl },
    ...(canWrite ? [{ header: "Warn me at", render: thresholdInput }, { header: "Count stock", render: trackBox }] : []),
    { header: <span className="sr-only">History</span>, render: historyButton, className: "text-right" },
  ];

    return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Inventory" description={canWrite ? "Type the number you counted, then save. Every change is kept in the history with its reason." : "What is in stock now. Every change is kept in the history with its reason."}>
        <RefreshButton />
      </PageHeader>

      <form onSubmit={runSearch} role="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-md">
          <label htmlFor="inventory-search" className="text-sm font-medium">Search products</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="inventory-search"
              type="search"
              placeholder="Product name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={80}
              className="h-11 pl-9 md:h-9"
            />
          </div>
        </div>
        <Button type="submit" variant="outline" className="h-11 md:h-9" disabled={locked}>Search</Button>
        {query !== "" ? (
          <Button type="button" variant="ghost" className="h-11 md:h-9" disabled={locked} onClick={() => { setSearch(""); setQuery(""); setPage(1); }}>
            Clear search “{query}”
          </Button>
        ) : null}
      </form>
      {locked ? <p role="status" className="text-sm text-muted-foreground">Save or discard your stock changes before searching or changing page.</p> : null}

      {error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : loading ? (
        <TableSkeleton label="Loading inventory" rows={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          headingLevel={2}
          title={query !== "" ? "No matching products" : "No stock to count yet"}
          description={query !== "" ? "Try another search." : "Add a product and its stock will appear here, ready to count."}
          action={query === "" && canWrite ? <Button className="h-11 md:h-9" render={<Link href={href("/products/new")} />}>Add a product</Button> : undefined}
        />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveCounts();
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={!attentionOnly}
              onClick={() => setAttentionOnly(false)}
              className={"inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors md:min-h-9 " + (!attentionOnly ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted")}
            >
              All <span className="text-xs tabular-nums opacity-75">{rows.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={attentionOnly}
              onClick={() => setAttentionOnly(true)}
              className={"inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors md:min-h-9 " + (attentionOnly ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted")}
            >
              Low or out of stock <span className="text-xs tabular-nums opacity-75">{needAttention}</span>
            </button>
            <span className="text-xs text-muted-foreground">Low and out of stock are listed first.</span>
          </div>

          {shownRows.length === 0 ? (
            <EmptyState title="Nothing is running low" description="Every variant on this page has enough stock." />
          ) : (
            <>
              {/* Phone: a card per variant. */}
              <ul className="flex flex-col gap-3 xl:hidden" aria-label="Stock">
                {shownRows.map((row) => (
                  <li key={row.variant.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-3">
                        <Thumb src={row.product.imageUrl} className="size-12" />
                        <span className="flex min-w-0 flex-col">
                          <span dir="auto" className="font-medium [overflow-wrap:anywhere]">{row.product.title}</span>
                          <span className="text-xs text-muted-foreground">{row.variant.title}{row.variant.sku ? ` · ${row.variant.sku}` : ""}</span>
                        </span>
                      </span>
                      {statusBadge(row)}
                    </div>
                    {quantityControl(row)}
                    {canWrite ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {trackBox(row)}
                        <label className="flex items-center gap-2 text-xs text-muted-foreground">
                          Warn me at
                          {thresholdInput(row)}
                        </label>
                      </div>
                    ) : null}
                    {historyButton(row)}
                  </li>
                ))}
              </ul>
              <div className="hidden xl:block">
                <DataTable data={shownRows} columns={columns} keyExtractor={({ variant }) => variant.id} stickyHeader caption="Stock by variant" />
              </div>
            </>
          )}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground tabular-nums">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="h-11 md:h-9" disabled={locked || page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button type="button" variant="outline" className="h-11 md:h-9" disabled={locked || page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          ) : null}

          {canWrite ? (
            <SaveBar
              dirty={locked}
              saving={saving}
              saveLabel={edited.length > 0 ? `Save ${edited.length} ${edited.length === 1 ? "change" : "changes"}` : "Save changes"}
              disabledReason={locked && reason.trim() === "" ? "Add a reason to save." : null}
              onDiscard={() => setCounts({})}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <label htmlFor="stock-reason" className="text-sm font-medium">Reason</label>
                <Input
                  id="stock-reason"
                  placeholder="Why is the count changing?"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={200}
                  className="h-11 w-56 max-w-full md:h-9"
                />
                <span className="flex flex-wrap gap-1.5" aria-label="Common reasons">
                  {STOCK_REASONS.map((text) => (
                    <button
                      key={text}
                      type="button"
                      onClick={() => setReason(text)}
                      className="inline-flex min-h-11 items-center rounded-full border border-border px-3 text-xs hover:bg-muted md:min-h-8"
                    >
                      {text}
                    </button>
                  ))}
                </span>
              </div>
            </SaveBar>
          ) : null}
        </form>
      )}

      {historyOf ? <StockHistory key={historyOf.variant.id} row={historyOf} onClose={() => setHistoryOf(null)} /> : null}
    </div>
  );
}
