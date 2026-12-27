"use client";

import type { SellerProductSummary } from "@markaz/contracts";
import type { ListEnvelope } from "@markaz/api-compat";
import type { ServerRead } from "@markaz/web-query/react";
import Link from "next/link";
import { PackagePlus, Upload } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { isPastLastPage } from "@/lib/page-range";
import { storeHref } from "@/lib/store-routes";
import { productsApiUrl, productsQuery, type ProductFilters as Filters } from "@/lib/product-list-url";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { ProductsTable } from "@/components/dashboard/ProductsTable";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { Pager } from "@/components/dashboard/shared/Pager";
import { PastLastPage } from "@/components/dashboard/shared/PastLastPage";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";

export type ProductList = ListEnvelope<SellerProductSummary> & { hasDemoProduct: boolean };

/**
 * The product list (S12-B3: read through the cache layer). Key it on the filters, so a change starts from the loading state. A plain list: it is read
 * again when the tab gets the focus, and a re-read that fails leaves what is on screen.
 */
export function ProductsList({ storeId, filters, canWrite, seed }: { storeId: string; filters: Filters; canWrite: boolean; seed?: ServerRead<ProductList> | null }) {
  const query = useStoreQuery<ProductList>("products", productsApiUrl(filters), { refreshOnFocus: true, seed });
  const list = Array.isArray(query.data?.docs) ? query.data : null;
  const base = storeHref(storeId, "/products");
  const hrefOf = (change: Partial<Filters>): string => {
    const query = productsQuery({ ...filters, ...change });
    return query ? `${base}?${query}` : base;
  };

  // The skeleton also stays up while a failed read is tried again.
  if (list === null) {
    if (query.loading) return <TableSkeleton label="Loading products" />;
    return (
      <div className="flex flex-col items-center gap-3">
        <ErrorState message="Could not load your products." className="w-full" />
        <Button variant="outline" className="h-11 md:h-9" onClick={() => void query.refetch()}>Try again</Button>
      </div>
    );
  }

  const products = list.docs;
  const pastEnd = isPastLastPage(filters.page, list.totalPages ?? 0);
  const isFiltered = filters.q !== "" || filters.status !== "all" || filters.stock !== "";

  return (
    <div className="flex flex-col gap-4">
      {list.hasDemoProduct ? (
        <Alert>
          <AlertDescription>This is a sample product so you can see how the list works. Edit it or delete it any time.</AlertDescription>
        </Alert>
      ) : null}

      {pastEnd ? (
        <PastLastPage page={filters.page} totalPages={list.totalPages ?? 0} lastPageHref={hrefOf({ page: list.totalPages })} />
      ) : products.length === 0 ? (
        filters.status === "trash" ? (
          <EmptyState headingLevel={2} title="Trash is empty" description="Products you delete wait here for 365 days before they are gone for good." />
        ) : isFiltered ? (
          <EmptyState
            headingLevel={2}
            title="No matching products"
            description="Nothing matches these filters. Remove one above, or clear them all."
            action={<Button variant="outline" className="h-11 md:h-9" render={<Link href={base} />}>Clear filters</Button>}
          />
        ) : (
          <EmptyState
            headingLevel={2}
            title="No products yet"
            description="Add your first product with a picture, a price and some stock. It stays a draft until you publish it."
            action={
              canWrite ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button className="h-11 md:h-9" render={<Link href={storeHref(storeId, "/products/new")} />}><PackagePlus aria-hidden="true" /> Add product</Button>
                  <Button variant="outline" className="h-11 md:h-9" render={<Link href={storeHref(storeId, "/products/import")} />}><Upload aria-hidden="true" /> Import a CSV</Button>
                </div>
              ) : undefined
            }
          />
        )
      ) : (
        <ProductsTable key={`${filters.status}:${filters.stock}:${filters.page}:${filters.q}`} products={products} trash={filters.status === "trash"} canWrite={canWrite} onChanged={() => void query.refetch()} />
      )}

      {pastEnd ? null : <Pager page={filters.page} totalPages={list.totalPages ?? 0} hrefFor={(page) => hrefOf({ page })} />}
    </div>
  );
}
