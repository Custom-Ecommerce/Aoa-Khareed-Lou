"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useStoreHref } from "@/lib/dashboard-context";
import { ProductForm } from "@/components/dashboard/ProductForm";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { Button } from "@/components/ui/button";

export default function NewProductPage() {
  const href = useStoreHref();
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Add product" description="It stays a draft until you publish it. Only a title, a category and a price are needed to start.">
        <Button variant="ghost" className="h-11 md:h-9" render={<Link href={href("/products")} />}>
          <ArrowLeft aria-hidden="true" /> All products
        </Button>
      </PageHeader>
      <ProductForm />
    </div>
  );
}
