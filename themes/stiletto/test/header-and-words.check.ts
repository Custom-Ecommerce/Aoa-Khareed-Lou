/*
 * Stiletto, what a shopper reads and presses (Sprint 16 T6). BUG-S16-045: the hero's words can be read over any picture. BUG-S16-046: a refused order is announced.
 * BUG-S16-047: every icon button has a name, and none does nothing. BUG-S16-048: dates are Pakistan days. BUG-S16-049: the colour wish reaches the store.
 * Run by: pnpm --filter @markaz/theme-stiletto test
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { trackingPlacedOn } from "../src/adapters/order";

const source = (file: string): string => readFileSync(new URL("../src/" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

// ---- BUG-S16-048: the tracking steps and the reviews use the shared Pakistan day, never the clock of the device
assert.equal(trackingPlacedOn({ createdAt: "2026-12-23T19:30:00.000Z" } as Parameters<typeof trackingPlacedOn>[0]), "24 Dec 2026");
for (const file of ["adapters/order.ts", "components/product-detail/ProductReviewsSection.tsx"]) assert.doesNotMatch(source(file), /toLocaleDateString/, file);

