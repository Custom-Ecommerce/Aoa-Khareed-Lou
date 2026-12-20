"use client";

import type { SellerProductDetail } from "@markaz/contracts";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useStoreHref } from "@/lib/dashboard-context";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, RefreshCcw } from "lucide-react";
import { ProductForm } from "@/components/dashboard/ProductForm";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** The shape of the form while the product loads: five cards, so nothing jumps when the real form arrives. */
function ProductFormSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex max-w-3xl flex-col gap-6">
      <span className="sr-only">Loading product…</span>
      <Skeleton className="h-72 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  // Keyed on the product: another one starts with a fresh form.
  return <EditProduct key={params.id} id={params.id} />;
}

function EditProduct({ id }: { id: string }) {
  const href = useStoreHref();
  // S12-B3: read through the cache layer, afresh on every opening. An editor is never re-read while it is open.
  const query = useStoreQuery<SellerProductDetail>("productDetail", `/api/dashboard/products/${id}`);
  const product = query.data?.id ? query.data : null;
  const isLoading = product === null && query.loading;
  const errorMessage =
    product !== null || query.loading ? null : query.errorStatus === null || query.errorStatus === 404 ? "This product was not found. It may have been deleted." : query.error;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Edit product" description={product?.title}>
        {product?.isDemo ? <Badge variant="secondary">Demo</Badge> : null}
        <Button variant="ghost" className="h-11 md:h-9" render={<Link href={href("/products")} />}>
          <ArrowLeft aria-hidden="true" /> All products
        </Button>
      </PageHeader>
      {isLoading ? <ProductFormSkeleton /> : null}
      {errorMessage ? (
        <div role="alert" className="flex max-w-3xl flex-col items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5">
          <h2 className="font-heading text-lg font-semibold">We could not open this product</h2>
          <p className="text-sm text-muted-foreground">{errorMessage}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-11 md:h-9" onClick={() => void query.refetch()}>
              <RefreshCcw aria-hidden="true" /> Try again
            </Button>
            <Button className="h-11 md:h-9" render={<Link href={href("/products")} />}>Back to products</Button>
          </div>
        </div>
      ) : null}
      {product ? <ProductForm product={product} /> : null}
    </div>
  );
}
