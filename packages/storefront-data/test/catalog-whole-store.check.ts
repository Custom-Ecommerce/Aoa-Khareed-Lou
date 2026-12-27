/*
 * BUG-S16-038: the product list and the search read only the first page of the store (the newest 24 products), so older products could not be found at all.
 * Both read the whole catalogue now, as the menu and the collections already did. Run: npx tsx test/catalog-whole-store.check.ts
 */
import assert from "node:assert/strict";
import { loadCatalogPage, loadSearchPage } from "../src/server";
import type { StorefrontProductSummary, StorefrontTransport } from "../src/transport/types";
import { mockTransport } from "../src/transport/mock";

const PAGE = 24;

async function main(): Promise<void> {
  const [sample] = await mockTransport.getProducts();
  assert.ok(sample);
  const all: StorefrontProductSummary[] = Array.from({ length: 60 }, (_, i) => ({ ...sample, id: "p" + i, slug: "product-" + i, title: i === 59 ? "Oldest walnut comb" : "Product " + i }));
  const transport = {
    getProducts: async () => all.slice(0, PAGE),
    listProducts: async ({ page = 1, limit = PAGE }: { page?: number; limit?: number }) => ({
      items: all.slice((page - 1) * limit, page * limit),
      page,
      limit,
      totalDocs: all.length,
      totalPages: Math.ceil(all.length / limit),
    }),
  } as unknown as StorefrontTransport;

  const catalog = await loadCatalogPage(transport);
  assert.equal(catalog.status === "ok" ? catalog.products.length : -1, 60, "every product of the store is on the product page");
  const search = await loadSearchPage(transport, "walnut");
  assert.deepEqual(search.status === "ok" ? search.results.map((card) => card.slug) : [], ["product-59"], "the oldest product is found");
  // A caller that asks for one page still gets that page only.
  const one = await loadCatalogPage(transport, { page: 1, limit: 10 });
  assert.equal(one.status === "ok" ? one.products.length : -1, 10);
  console.log("catalog-whole-store checks passed");
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
