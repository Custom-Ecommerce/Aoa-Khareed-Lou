/*
 * BUG-S16-093: on a phone of 360 px (and at a high zoom) the cart row with the quantity and "Remove" was wider than the page in Milli and Rang, so the
 * page moved sideways. The row must be allowed to wrap. Seen in Chrome at 320 and 360 px; there is no layout in this runner, so the class is checked.
 * Run: npx tsx test/narrow-cart.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

for (const theme of ["milli", "rang", "noor"]) {
  const source = readFileSync(join(process.cwd(), "..", "..", "themes", theme, "src/components/cart-parts.tsx"), "utf8");
  const row = source.match(/<div className="([^"]*)">\s*<QuantityStepper/)?.[1] ?? "";
  assert.match(row, /(^| )flex-wrap( |$)/, theme);
}
console.log("narrow cart checks passed");
