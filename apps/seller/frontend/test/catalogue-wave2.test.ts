import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { needingAttention, orderByUrgency, STOCK_REASONS } from "../lib/inventory-view";
import { productsQuery, readProductFilters } from "../lib/product-list-url";
import { canSave, saveBarState } from "../lib/save-bar-state";

// Sprint 15 phase 8, part A: the catalogue screens (products, product form, categories, inventory, media, import).

const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split("/")), "utf8").replace(/\r\n/g, "\n");

test("the product list address: defaults are left out, so a clean list has a clean URL", () => {
  assert.equal(productsQuery({ q: "", status: "all", sort: "newest", stock: "" }), "");
  assert.equal(productsQuery({ q: "kurta", status: "published", sort: "price", stock: "", page: 3 }), "q=kurta&status=published&sort=price&page=3");
  assert.equal(productsQuery({ q: "", status: "all", sort: "newest", stock: "low", page: 1 }), "stock=low");
});

test("what the URL asks for is cleaned: unknown status or sort is ignored, the search is cut, the page is at least 1", () => {
  const read1 = readProductFilters({ q: "  " + "x".repeat(200), status: "bogus", sort: "nope", stock: "high", page: "-4" });
  assert.equal(read1.q.length, 80);
  assert.equal(read1.status, "all");
  assert.equal(read1.sort, "newest");
  assert.equal(read1.stock, "");
  assert.equal(read1.page, 1);
  const read2 = readProductFilters({ q: ["a", "b"], status: "trash", sort: "title", stock: "low", page: "2" });
  assert.deepEqual(read2, { q: "", status: "trash", sort: "title", stock: "low", page: 2 });
});

test("inventory: out of stock first, then low stock, then the rest, each group in the server's order", () => {
  const rows = [
    { id: "a", variant: { availability: "in_stock" } },
    { id: "b", variant: { availability: "low_stock" } },
    { id: "c", variant: { availability: "out_of_stock" } },
    { id: "d", variant: { availability: "in_stock" } },
    { id: "e", variant: { availability: "out_of_stock" } },
    { id: "f", variant: { availability: "low_stock" } },
  ];
  assert.deepEqual(orderByUrgency(rows).map((row) => row.id), ["c", "e", "b", "f", "a", "d"]);
  assert.deepEqual(needingAttention(rows).map((row) => row.id), ["b", "c", "e", "f"]);
  assert.equal(rows[0]!.id, "a", "the input is not changed");
  assert.equal(STOCK_REASONS[0], "Stock count", "the default reason is the first");
});

test("the save bar says one thing at a time, and Save is on only when something changed and nothing blocks it", () => {
  assert.equal(saveBarState({ dirty: true, saving: true }), "saving");
  assert.equal(saveBarState({ dirty: true, saving: false, disabledReason: "Add a title to save." }), "blocked");
  assert.equal(saveBarState({ dirty: true, saving: false }), "unsaved");
  assert.equal(saveBarState({ dirty: false, saving: false, savedAt: true }), "saved");
  assert.equal(saveBarState({ dirty: false, saving: false }), "idle");
  assert.equal(canSave({ dirty: true, saving: false }), true);
  assert.equal(canSave({ dirty: false, saving: false }), false);
  assert.equal(canSave({ dirty: true, saving: true }), false);
  assert.equal(canSave({ dirty: true, saving: false, disabledReason: "x" }), false);
});

test("the product form: categories have a loading state and a retry, and the form has a sticky save bar", () => {
  const form = read("components/dashboard/ProductForm.tsx");
  assert.ok(form.includes("Loading categories"), "a loading state for the categories");
  assert.ok(form.includes("Could not load your categories"), "a failed state");
  assert.ok(form.includes("onClick={() => void categoryList.refetch()}"), "with a way to try again");
  assert.ok(form.includes("<SaveBar"), "the sticky save bar");
  assert.ok(form.includes("beforeunload"), "closing the tab with unsaved changes asks first");
  assert.equal(/Live on/.test(form), false, "the raw channel name is not shown");
  assert.ok(form.includes("Where it is sold"), "the channel section is named in words");
});

test("the product form keeps its inputs usable on a phone: numeric keypads and 44 px controls", () => {
  const form = read("components/dashboard/ProductForm.tsx");
  assert.ok((form.match(/inputMode="numeric"/g) ?? []).length >= 4, "price, compare-at, delivery, stock");
  const builder = read("components/dashboard/VariantBuilder.tsx");
  assert.ok(builder.includes("lg:hidden") && builder.includes("hidden max-h-[32rem]"), "cards on a phone, a table from 1024 px");
  assert.ok(builder.includes("h-11"), "44 px fields on a phone");
});

test("the product list shows one primary action, thumbnails, stock and channel, and money as Rs.", () => {
  const page = read("app/(dashboard)/s/[storeId]/products/page.tsx");
  const table = read("components/dashboard/ProductsTable.tsx");
  assert.equal(page.includes("clay"), false);
  assert.equal(table.includes("clay"), false);
  assert.equal(/PKR/.test(table), false, "one money format");
  assert.ok(table.includes("formatRs"));
  assert.ok(table.includes("Thumb") && table.includes("ChannelBadge") && table.includes("StockCell"));
  assert.ok(table.includes("stickyHeader"), "the header stays in view");
  assert.ok(table.includes("xl:hidden") && table.includes("hidden xl:block"), "cards below 1280 px (the content column is narrower than the viewport), a table above");
  assert.ok(table.includes("Move to trash"), "the destructive action is in the menu, and says what it does");
});

test("a destructive dialog names the object (product, category, file)", () => {
  assert.ok(read("components/dashboard/DeleteProductButton.tsx").includes("productTitle"));
  assert.ok(read("app/(dashboard)/s/[storeId]/categories/page.tsx").includes("Delete the category “{deleting?.name}”?"));
  assert.ok(read("components/dashboard/media/MediaLibrary.tsx").includes("Delete “{mediaDisplayName(item)}”?"));
});

test("every catalogue page has a loading skeleton, an empty state and an error state with a way back", () => {
  const inventory = read("app/(dashboard)/s/[storeId]/inventory/page.tsx");
  const categories = read("app/(dashboard)/s/[storeId]/categories/page.tsx");
  const media = read("components/dashboard/media/MediaLibrary.tsx");
  for (const [name, source] of [["inventory", inventory], ["categories", categories], ["media", media]] as const) {
    assert.ok(/Skeleton/.test(source), `${name}: skeleton`);
    assert.ok(source.includes("EmptyState"), `${name}: empty state`);
    assert.ok(source.includes("ErrorState"), `${name}: error state`);
  }
  const edit = read("app/(dashboard)/s/[storeId]/products/[id]/page.tsx");
  assert.ok(edit.includes("Back to products"), "a product that cannot be opened has a way back");
  assert.ok(edit.includes("Try again"));
});
