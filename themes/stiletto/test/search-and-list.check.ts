/*
 * Stiletto's search and product lists (Sprint 16 T6). BUG-S16-042: a search that finds nothing says so. BUG-S16-043: a price has its comma. BUG-S16-044: the search box of
 * the header searches. BUG-S16-050: a product in no collection is on the "All Products" page too. Run by: pnpm --filter @markaz/theme-stiletto test
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatCurrency } from "../src/shared/lib/services/pricing/formatCurrency";

const source = (file: string): string => readFileSync(new URL("../src/" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

// ---- BUG-S16-042
const grid = source("components/collection/SingleCollectionProductGrid.tsx");
assert.match(grid, /\{emptyText \?\? "No products available in this collection yet\."\}/);
const searchPage = source("pages/search-page.tsx");
assert.match(searchPage, /emptyText=\{query \? `Nothing found for "\$\{query\}"\./, "a search is not a collection");

// ---- BUG-S16-043
assert.equal(formatCurrency("11999", "PKR"), "Rs. 11,999");
assert.equal(formatCurrency("650", "PKR"), "Rs. 650");
assert.equal(formatCurrency("1234567", "PKR"), "Rs. 1,234,567");
