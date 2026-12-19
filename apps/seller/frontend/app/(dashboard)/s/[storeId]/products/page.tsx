import type { SellerProductSummary } from "@markaz/contracts";
import type { ListEnvelope } from "@markaz/api-compat";
import { Suspense } from "react";
import Link from "next/link";
import { Download, PackagePlus, Upload } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { resolveStorePage } from "@/lib/resolve-store-page";
import { roleCan } from "@/lib/role-access";
import { storeHref } from "@/lib/store-routes";

import { ProductFilters } from "@/components/dashboard/ProductFilters";
import { PRODUCT_SORT_LABEL as SORT_LABEL, readProductFilters, productsQuery, type ProductFilters as Filters } from "@/lib/product-list-url";
import { ProductsTable } from "@/components/dashboard/ProductsTable";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { ActiveFilters, type FilterChip } from "@/components/dashboard/shared/ActiveFilters";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { Pager } from "@/components/dashboard/shared/Pager";
import { SegmentedLinks, type SegmentItem } from "@/components/dashboard/shared/SegmentedLinks";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";

const PAYLOAD_API_URL = process.env.SELLER_BACKEND_API_URL || "http://localhost:4001";
const PAGE_SIZE = 20;

type ProductList = ListEnvelope<SellerProductSummary> & { hasDemoProduct: boolean };
type SearchParams = Record<string, string | string[] | undefined>;

const STATUSES = ["all", "published", "draft", "trash"] as const;
const STATUS_LABEL: Record<string, string> = { all: "All", published: "Published", draft: "Draft", trash: "Trash" };

async function fetchProducts(token: string, storeId: string, filters: Filters): Promise<ProductList | null> {
  const query = new URLSearchParams({ q: filters.q, status: filters.status, sort: filters.sort, page: String(filters.page), limit: String(PAGE_SIZE) });
  if (filters.stock) query.set("stock", filters.stock);
  try {
    const res = await fetch(`${PAYLOAD_API_URL}/api/products?${query.toString()}`, {
      headers: { Authorization: `JWT ${token}`, "x-store-id": storeId },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

async function ProductsResults({ storeId, token, filters, canWrite }: { storeId: string; token: string; filters: Filters; canWrite: boolean }) {
  const list = await fetchProducts(token, storeId, filters);
  const base = storeHref(storeId, "/products");
  const hrefOf = (change: Partial<Filters>): string => {
    const query = productsQuery({ ...filters, ...change });
    return query ? `${base}?${query}` : base;
  };

  if (list === null) {
    return (
      <div className="flex flex-col items-center gap-3">
        <ErrorState message="Could not load your products." className="w-full" />
        {/* A full reload of the same URL is the retry: the list is rendered on the server. */}
        <Button variant="outline" className="h-11 md:h-9" render={<a href={hrefOf({})} />}>Try again</Button>
      </div>
    );
  }

  const products = list.docs;
  const isFiltered = filters.q !== "" || filters.status !== "all" || filters.stock !== "";

  return (
    <div className="flex flex-col gap-4">
      {list.hasDemoProduct ? (
        <Alert>
          <AlertDescription>This is a sample product so you can see how the list works. Edit it or delete it any time.</AlertDescription>
        </Alert>
      ) : null}

      {products.length === 0 ? (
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
        <ProductsTable key={`${filters.status}:${filters.stock}:${filters.page}:${filters.q}`} products={products} trash={filters.status === "trash"} />
      )}

      <Pager page={filters.page} totalPages={list.totalPages ?? 0} hrefFor={(page) => hrefOf({ page })} />
    </div>
  );
}

export default async function DashboardProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { storeId } = await params;
  const resolved = await resolveStorePage(storeId);
  if (!resolved.ok) return resolved.view;
  const { token } = resolved.ctx;
  // Sprint 10 (D-124): a cashier reads products at the counter; the buttons follow the role (the backend still decides).
  const role = resolved.ctx.store.role;
  const canWrite = roleCan(role, "products.write");
  const canExport = roleCan(role, "products.export");

  const filters = readProductFilters(await searchParams);
  const base = storeHref(storeId, "/products");
  const hrefOf = (change: Partial<Filters>): string => {
    const query = productsQuery({ ...filters, ...change });
    return query ? `${base}?${query}` : base;
  };

  const segments: SegmentItem[] = [
    ...STATUSES.map((status) => ({
      key: status,
      label: STATUS_LABEL[status],
      href: hrefOf({ status, stock: "", page: 1 }),
      active: filters.status === status && filters.stock === "",
    })),
    { key: "low", label: "Low stock", href: hrefOf({ status: "all", stock: "low", page: 1 }), active: filters.stock === "low" },
  ];

  const chips: FilterChip[] = [];
  if (filters.q) chips.push({ key: "q", label: `Search: ${filters.q}`, href: hrefOf({ q: "", page: 1 }) });
  if (filters.sort !== "newest") chips.push({ key: "sort", label: `Sorted: ${SORT_LABEL[filters.sort]}`, href: hrefOf({ sort: "newest", page: 1 }) });

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Products" description="Everything you sell, in your online store and at the counter.">
        {canExport ? (
          <Button variant="outline" className="h-11 md:h-9" render={<a href={`/api/dashboard/products/export?storeId=${encodeURIComponent(storeId)}`} />}>
            <Download aria-hidden="true" /> Export CSV
          </Button>
        ) : null}
        {canWrite ? (
          <Button variant="outline" className="h-11 md:h-9" render={<Link href={storeHref(storeId, "/products/import")} />}>
            <Upload aria-hidden="true" /> Import CSV
          </Button>
        ) : null}
        {canWrite ? (
          <Button className="h-11 md:h-9" render={<Link href={storeHref(storeId, "/products/new")} />}>
            <PackagePlus aria-hidden="true" /> Add product
          </Button>
        ) : null}
      </PageHeader>

      <SegmentedLinks label="Product status" items={segments} />
      <ProductFilters basePath={base} q={filters.q} status={filters.status} sort={filters.sort} stock={filters.stock} />
      <ActiveFilters chips={chips} clearHref={filters.stock || filters.status !== "all" ? hrefOf({ q: "", sort: "newest", page: 1 }) : base} />

      <Suspense key={productsQuery(filters)} fallback={<TableSkeleton label="Loading products" />}>
        <ProductsResults storeId={storeId} token={token} filters={filters} canWrite={canWrite} />
      </Suspense>
    </div>
  );
}
