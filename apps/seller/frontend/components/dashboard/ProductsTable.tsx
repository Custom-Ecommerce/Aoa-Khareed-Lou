"use client";

import type { ProductChannels, SellerProductSummary } from "@markaz/contracts";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Eye, EyeOff, Globe, Pencil, RotateCcw, Store, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useStoreHref } from "@/lib/dashboard-context";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { duplicateProduct, runProductAction, type ProductAction } from "@/lib/product-actions";
import { formatDate, formatRs } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { DeleteProductDialog, type DeleteMode } from "@/components/dashboard/DeleteProductButton";
import { DataTable, type ColumnDef } from "@/components/dashboard/shared/DataTable";
import { ROW_MENU_ITEM, RowMenu } from "@/components/dashboard/shared/RowMenu";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { Thumb } from "@/components/dashboard/shared/Thumb";

/** What the seller reads for each stock status: never the raw value (In_stock). */
const STOCK_LABELS: Record<string, string> = { in_stock: "In stock", low_stock: "Low stock", out_of_stock: "Out of stock" };

const daysText = (days: number): string => (days === 1 ? "1 day" : `${days} days`);

/** Where a product is sold, in words (and an icon, so colour never carries it). */
export function ChannelBadge({ channels }: { channels: ProductChannels }) {
  const online = channels === "online" || channels === "both";
  const counter = channels === "pos" || channels === "both";
  const label = channels === "both" ? "Online + counter" : channels === "pos" ? "Counter only" : "Online";
  return (
    <Badge variant="outline" className="h-6 gap-1 px-2">
      {online ? <Globe aria-hidden="true" /> : null}
      {counter ? <Store aria-hidden="true" /> : null}
      {label}
    </Badge>
  );
}

function PriceCell({ product }: { product: SellerProductSummary }) {
  const onSale = product.compareAtPrice !== null && product.compareAtPrice > product.minPrice;
  return (
    <span className="flex flex-col">
      <span className="font-medium tabular-nums">
        {product.variantCount > 1 ? "From " : ""}
        {formatRs(product.minPrice)}
      </span>
      {onSale ? <span className="text-xs text-muted-foreground tabular-nums line-through">{formatRs(product.compareAtPrice ?? 0)}</span> : null}
      {product.variantCount > 1 ? <span className="text-xs text-muted-foreground">{product.variantCount} variants</span> : null}
    </span>
  );
}

function StockCell({ product }: { product: SellerProductSummary }) {
  return (
    <span className="flex flex-col items-start gap-1">
      <StatusBadge status={product.stockStatus} label={STOCK_LABELS[product.stockStatus] ?? product.stockStatus} />
      <span className="text-xs text-muted-foreground tabular-nums">{product.totalStock} {product.totalStock === 1 ? "unit" : "units"}</span>
    </span>
  );
}

function TitleBlock({ product, href }: { product: SellerProductSummary; href: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Thumb src={product.imageUrl} className="size-12" />
      <span className="flex min-w-0 flex-col gap-0.5">
        {href === null ? (
          <span className="line-clamp-2 max-w-64 break-words font-medium" dir="auto" title={product.title}>{product.title}</span>
        ) : (
          <Link href={href} className="inline-flex min-h-11 max-w-64 items-center font-medium underline-offset-4 hover:underline md:min-h-0" dir="auto" title={product.title}>
            <span className="line-clamp-2 break-words">{product.title}</span>
          </Link>
        )}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {product.categories[0]?.name ? <span className="max-w-40 truncate">{product.categories[0].name}</span> : <span>No category</span>}
          {product.isDemo ? <Badge variant="secondary">Demo</Badge> : null}
          {product.takedown ? <Badge variant="destructive">Removed by admin</Badge> : null}
        </span>
        {product.takedown ? <span className="max-w-64 truncate text-xs text-muted-foreground">{product.takedown.reason}</span> : null}
      </span>
    </span>
  );
}

/** The seller's product list, or the trash view when `trash` is set. The rows are the list's; `onChanged` reads them again after a save. Table from 1280 px (the content column is about 960 px wide next to the sidebar), one card per product below. */
export function ProductsTable({ products, trash, canWrite, onChanged }: { products: SellerProductSummary[]; trash: boolean; canWrite: boolean; onChanged: () => void }) {
  const storeFetch = useStoreFetch();
  const href = useStoreHref();
  const router = useRouter();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<{ product: SellerProductSummary; mode: DeleteMode } | null>(null);

  const selectedRows = useMemo(() => products.filter((p) => selected.has(p.id)), [products, selected]);
  const allSelected = products.length > 0 && selectedRows.length === products.length;

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** One request per product, so one refused product does not stop the rest, and each refusal can be named. */
  async function run(rows: SellerProductSummary[], action: ProductAction) {
    setBusy(true);
    let done = 0;
    const refusals: string[] = [];
    for (const row of rows) {
      const refusal = await runProductAction(storeFetch, row.id, action);
      if (refusal === null) done += 1;
      else refusals.push(`${row.title}: ${refusal}`);
    }
    setBusy(false);
    setSelected(new Set());
    if (done > 0) toast.success(`${action === "publish" ? "Published" : action === "unpublish" ? "Unpublished" : "Restored"} ${done} of ${rows.length}.`);
    for (const refusal of refusals) toast.error(refusal);
    onChanged();
  }

  async function duplicate(row: SellerProductSummary) {
    setBusy(true);
    const result = await duplicateProduct(storeFetch, row.id);
    setBusy(false);
    if ("refusal" in result) toast.error(result.refusal);
    else router.push(href(`/products/${result.id}`));
  }

  const deleteModeOf = (p: SellerProductSummary): DeleteMode => (trash ? "permanent" : p.isDemo ? "demo" : "trash");

  /** The one action beside the menu, and the menu itself (publish, duplicate, delete). */
  function actions(p: SellerProductSummary) {
    if (!canWrite) return null;
    if (trash) {
      return p.trash?.restorable ? (
        <div className="flex items-center justify-end gap-1">
          <Button type="button" variant="outline" className="h-11 md:h-9" disabled={busy} onClick={() => run([p], "restore")}>
            <RotateCcw aria-hidden="true" /> Restore
          </Button>
          <RowMenu label={`More actions for ${p.title}`}>
            <DropdownMenuItem variant="destructive" className={ROW_MENU_ITEM} onClick={() => setDeleting({ product: p, mode: "permanent" })}>
              <Trash2 aria-hidden="true" /> Delete forever
            </DropdownMenuItem>
          </RowMenu>
        </div>
      ) : (
        <span className="block text-right text-xs text-muted-foreground">Removed by an admin{p.trash?.adminReason ? `: ${p.trash.adminReason}` : ""}</span>
      );
    }
    const published = p.status === "published";
    const blockedPublish = busy || (Boolean(p.takedown) && !published);
    return (
      <div className="flex items-center justify-end gap-1">
        <Button variant="outline" className="h-11 md:h-9" render={<Link href={href(`/products/${p.id}`)} aria-label={`Edit ${p.title}`} />}>
          <Pencil aria-hidden="true" /> Edit
        </Button>
        <RowMenu label={`More actions for ${p.title}`}>
          <DropdownMenuItem className={ROW_MENU_ITEM} disabled={blockedPublish} onClick={() => run([p], published ? "unpublish" : "publish")}>
            {published ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} {published ? "Unpublish" : "Publish"}
          </DropdownMenuItem>
          {p.isDemo ? null : (
            <DropdownMenuItem className={ROW_MENU_ITEM} disabled={busy || Boolean(p.takedown)} onClick={() => duplicate(p)}>
              <Copy aria-hidden="true" /> Duplicate
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" className={ROW_MENU_ITEM} onClick={() => setDeleting({ product: p, mode: deleteModeOf(p) })}>
            <Trash2 aria-hidden="true" /> {p.isDemo ? "Delete" : "Move to trash"}
          </DropdownMenuItem>
        </RowMenu>
      </div>
    );
  }

  /** The title opens the edit page, so it is plain text for a role that cannot edit (a cashier). */
  const editHref = (p: SellerProductSummary): string | null => (canWrite ? href(`/products/${p.id}`) : null);

  const titleColumn: ColumnDef<SellerProductSummary> = {
    header: "Product",
    render: (p) => <TitleBlock product={p} href={editHref(p)} />,
  };

  const trashColumns: ColumnDef<SellerProductSummary>[] = [
    titleColumn,
    { header: "Deleted", render: (p) => (p.trash ? formatDate(p.trash.deletedAt) : "—"), className: "tabular-nums" },
    { header: "Deleted for good in", render: (p) => (p.trash ? daysText(p.trash.daysLeft) : "—"), className: "tabular-nums" },
    { header: <span className="sr-only">Actions</span>, render: (p) => actions(p), className: "text-right" },
  ];

  const listColumns: ColumnDef<SellerProductSummary>[] = [
    {
      header: (
        <Checkbox
          aria-label="Select all products on this page"
          checked={allSelected}
          onCheckedChange={(checked) => setSelected(checked === true ? new Set(products.map((p) => p.id)) : new Set())}
        />
      ),
      render: (p) => (
        <Checkbox aria-label={`Select ${p.title}`} checked={selected.has(p.id)} onCheckedChange={(checked) => toggle(p.id, checked === true)} />
      ),
      className: "w-11 pl-4",
    },
    titleColumn,
    { header: "Status", render: (p) => <StatusBadge status={p.status} /> },
    { header: "Stock", render: (p) => <StockCell product={p} /> },
    { header: "Price", render: (p) => <PriceCell product={p} />, className: "text-right" },
    { header: "Sold on", render: (p) => <ChannelBadge channels={p.channels} />, className: "hidden lg:table-cell" },
    { header: <span className="sr-only">Actions</span>, render: (p) => actions(p), className: "text-right" },
  ];

  return (
    <>
      {trash ? <p className="text-sm text-muted-foreground">Products stay here for 365 days, then they are deleted for good.</p> : null}

      {/* Phone and tablet: one card per product. */}
      <ul className="flex flex-col gap-3 xl:hidden" aria-label={trash ? "Products in trash" : "Products"}>
        {products.map((p) => (
          <li key={p.id} data-row-id={p.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-3">
            <div className="flex items-start gap-2">
              {trash || !canWrite ? null : (
                <span className="flex size-11 shrink-0 items-center justify-center">
                  <Checkbox aria-label={`Select ${p.title}`} checked={selected.has(p.id)} onCheckedChange={(checked) => toggle(p.id, checked === true)} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <TitleBlock product={p} href={editHref(p)} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <PriceCell product={p} />
              {trash ? (
                <span className="text-xs text-muted-foreground">{p.trash ? `Gone for good in ${daysText(p.trash.daysLeft)}` : ""}</span>
              ) : (
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={p.status} />
                  <StockCell product={p} />
                </span>
              )}
            </div>
            {trash ? null : <ChannelBadge channels={p.channels} />}
            {actions(p)}
          </li>
        ))}
      </ul>

      {/* Desktop: a table whose header stays in view and whose scroll, if any, stays inside it. */}
      <div className="hidden xl:block">
        <DataTable data={products} columns={trash ? trashColumns : canWrite ? listColumns : listColumns.slice(1, -1)} keyExtractor={(p) => p.id} stickyHeader caption={trash ? "Products in trash" : "Products"} />
      </div>

      {selectedRows.length > 0 ? (
        <div role="region" aria-label="Bulk actions" className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 shadow-lg">
          <span className="px-1 text-sm font-medium tabular-nums">{selectedRows.length} selected</span>
          <Button variant="default" className="h-11 md:h-9" disabled={busy} onClick={() => run(selectedRows, "publish")}>Publish</Button>
          <Button variant="outline" className="h-11 md:h-9" disabled={busy} onClick={() => run(selectedRows, "unpublish")}>Unpublish</Button>
          <Button variant="ghost" className="ml-auto h-11 md:h-9" disabled={busy} onClick={() => setSelected(new Set())}>
            <X aria-hidden="true" /> Clear
          </Button>
        </div>
      ) : null}

      {deleting ? (
        <DeleteProductDialog
          key={deleting.product.id}
          productId={deleting.product.id}
          productTitle={deleting.product.title}
          mode={deleting.mode}
          open
          onDeleted={onChanged}
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
        />
      ) : null}
    </>
  );
}
