"use client";

import type { SearchPageProps } from "@markaz/storefront-data";
import { CollectionHeader } from "../components/collection/CollectionHeader";
import { SingleCollectionProductGrid } from "../components/collection/SingleCollectionProductGrid";
import { toStilettoProduct } from "../adapters/product";
import { StilettoFooter, StilettoHeader } from "./shell";

export function SearchPage({ query, results }: SearchPageProps) {
  const mapped = results.map((p) => toStilettoProduct(p));
  return (
    <div className="min-h-screen bg-[var(--featured-bg)]">
      <StilettoHeader />

      <main className="relative">
        <CollectionHeader
          title={query ? `Search: ${query}` : "Search"}
          itemCount={mapped.length}
        />

        <SingleCollectionProductGrid
          products={mapped}
          emptyText={query ? `Nothing found for "${query}". Check the spelling or try a shorter word.` : "Type a product name in the search box to find it."}
        />
      </main>

      <StilettoFooter />
    </div>
  );
}
