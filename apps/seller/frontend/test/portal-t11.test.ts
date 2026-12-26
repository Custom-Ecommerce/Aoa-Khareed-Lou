import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { EMPTY_PRODUCT_FORM, changedVariant, productFields, productUpdate, type ProductFormFields } from "@/lib/product-update";

/*
 * Sprint 16 T11, BUG-S16-088: an edit form that sends every field back undoes what a colleague (or another tab) saved in between, without a word. An edit form sends
 * only what the seller changed in it. Of two changes to the SAME field the last one stays, as in the store settings.
 */
const source = (file: string): string => readFileSync(new URL("../" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

const opened: ProductFormFields = { ...EMPTY_PRODUCT_FORM, title: "Glass Bangles", slug: "glass-bangles", description: "Six pieces", highlights: "Red\nGold", categoryIds: ["c1"], price: "500", sku: "GB-1" };

test("BUG-S16-088: a product update carries only the changed fields", () => {
  assert.deepEqual(productUpdate(opened, opened), {});
  assert.deepEqual(productUpdate(opened, { ...opened, title: " Glass Bangles " }), {});
  assert.deepEqual(productUpdate(opened, { ...opened, description: "Twelve pieces" }), { description: "Twelve pieces" });
  assert.deepEqual(productUpdate(opened, { ...opened, description: "", isFeatured: true }), { description: null, isFeatured: true });
  assert.deepEqual(productUpdate(opened, { ...opened, slug: "Glass Bangles New" }), { slug: "glass-bangles-new" });
  assert.deepEqual(productFields(opened).highlights, ["Red", "Gold"]);
});

test("BUG-S16-088: a price change does not send the old SKU back", () => {
  const variant = { id: "v1", imageId: null };
  assert.equal(changedVariant(variant, opened, opened), null);
  assert.deepEqual(changedVariant(variant, opened, { ...opened, price: "550" }), { id: "v1", price: 550 });
  assert.deepEqual(changedVariant(variant, opened, { ...opened, sku: "" }), { id: "v1", sku: null });
  // A picture taken out of the gallery is also taken off the variant.
  const pictured = { ...opened, images: [{ id: "m1", url: "" }] };
  assert.deepEqual(changedVariant({ id: "v1", imageId: "m1" }, pictured, opened), { id: "v1", imageId: null });
});

test("BUG-S16-088: every edit form of the portal sends only what changed", () => {
  const form = source("components/dashboard/ProductForm.tsx");
  assert.match(form, /productUpdate\(/);
  assert.match(form, /optionsChanged \? variantData : \{\}/);
  assert.match(source("app/(dashboard)/s/[storeId]/categories/page.tsx"), /editing \? groupPatch[<(]/);
  assert.match(source("app/(dashboard)/s/[storeId]/discounts/page.tsx"), /editing \? groupPatch[<(]/);
  assert.match(source("app/(dashboard)/s/[storeId]/customers/[key]/page.tsx"), /groupPatch\(savedNote,/);
});

test("BUG-S16-089: a save after the session ended says so and offers to sign in without leaving the form", () => {
  const proxy = source("lib/proxy.ts");
  assert.doesNotMatch(proxy, /Not authenticated\./);
  assert.equal(proxy.match(/codeError\("UNAUTHENTICATED", SESSION_ENDED_MESSAGE, envelope\)/g)?.length, 2);
  const hook = source("lib/hooks/use-store-fetch.ts");
  assert.match(hook, /res\.status === 401/);
  assert.match(hook, /window\.open\("\/login\?clear=1", "_blank", "noopener"\)/);
});

test("BUG-S16-090: a refund is sent with the total the page shows, and a lost answer reads the return again", () => {
  const page = source("app/(dashboard)/s/[storeId]/returns/page.tsx");
  assert.match(page, /alreadyRefunded: ret\.refundAmount/);
  const lost = page.slice(page.indexOf("} catch {"), page.indexOf("async function approve"));
  assert.match(lost, /void load\(\)/);
  assert.doesNotMatch(lost, /Please try again/);
});

test("BUG-S16-091: a second press on Approve is not sent, so the seller reads that it worked", () => {
  const page = source("app/(dashboard)/s/[storeId]/returns/page.tsx");
  const approve = page.slice(page.indexOf("async function approve"), page.indexOf("const counts"));
  assert.match(approve, /if \(approving\.current\) return;\s+approving\.current = true;/);
  assert.match(approve, /finally \{\s+approving\.current = false;/);
});
