import Link from "next/link";
import { Download, PackagePlus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveStorePage } from "@/lib/resolve-store-page";
import { seedFromApi } from "@/lib/server-seed";
import { roleCan } from "@/lib/role-access";
import { storeHref } from "@/lib/store-routes";

import { ProductFilters } from "@/components/dashboard/ProductFilters";
import { ProductsList, type ProductList } from "@/components/dashboard/ProductsList";
import { PRODUCT_SORT_LABEL as SORT_LABEL, productsApiUrl, readProductFilters, productsQuery, type ProductFilters as Filters } from "@/lib/product-list-url";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { ActiveFilters, type FilterChip } from "@/components/dashboard/shared/ActiveFilters";
import { SegmentedLinks, type SegmentItem } from "@/components/dashboard/shared/SegmentedLinks";

const STATUSES = ["all", "published", "draft", "trash"] as const;
const STATUS_LABEL: Record<string, string> = { all: "All", published: "Published", draft: "Draft", trash: "Trash" };

export default async function DashboardProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { storeId } = await params;
  const resolved = await resolveStorePage(storeId);
  if (!resolved.ok) return resolved.view;
    // Sprint 10 (D-124): a cashier reads products at the counter; the buttons follow the role (the backend still decides).
  const role = resolved.ctx.store.role;
  const canWrite = roleCan(role, "products.write");
  const canExport = roleCan(role, "products.export");

  const filters = readProductFilters(await searchParams);
  // The list is read here for the document itself (lib/server-seed.ts); moving between pages is answered by the cache.
  const seed = await seedFromApi<ProductList>(resolved.ctx.token, storeId, productsApiUrl(filters));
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

      <ProductsList key={productsQuery(filters)} storeId={storeId} filters={filters} canWrite={canWrite} seed={seed} />
    </div>
  );
}
