/*
 * BUG-S16-039: a discount code refused at "Place order" was written only beside the code box. On a phone that box is inside the closed order summary, so the
 * button seemed to do nothing. The themes with a closing summary say it above the button too. Run: npx tsx test/checkout-code-refusal.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), "..", "..");
const text = (path: string): string => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n");

const flow = text("packages/storefront-data/src/client/use-checkout-flow.ts");
assert.match(flow, /codeRefusal: string \| null;/, "the hook says when the order was refused because of the code");
assert.match(flow, /codeRefusal: discountCode === null \? null : refusedAtOrder,/, "it goes away with the code");
for (const theme of ["milli", "rang", "noor"]) {
  const page = text(`themes/${theme}/src/pages/cart-checkout.tsx`);
  const alert = page.slice(page.indexOf("{flow.orderError ??"), page.indexOf("{flow.blockReason ?"));
  assert.match(page, /\{flow\.orderError \?\? flow\.codeRefusal \? \(\s*<div role="alert"/, theme + ": the box above the button");
  assert.match(alert, />\{flow\.orderError \?\? flow\.codeRefusal\}</, theme + ": says the refusal");
}
console.log("checkout-code-refusal checks passed");
