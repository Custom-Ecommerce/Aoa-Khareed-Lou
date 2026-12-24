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

// ---- BUG-S16-045: a white picture under the hero's shade still leaves its small words (white at 90%) 4.5:1
const hero = source("components/hero/Hero.tsx");
const shade = Number(/absolute inset-0 bg-\(--surface-inverse\)\/(\d+)/.exec(hero)?.[1]) / 100;
const linear = (channel: number): number => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
const picture = 0.9 * (1 - shade); // the picture is drawn at 90% over black
const words = 0.9 + 0.1 * picture;
const heroRatio = (linear(words) + 0.05) / (linear(picture) + 0.05);
assert.ok(heroRatio >= 4.5, "hero words over a white picture: " + heroRatio.toFixed(2) + ":1");

// ---- BUG-S16-046: a refused order (sold out, price changed) is announced, as in the other themes
assert.match(source("components/checkout/checkout-section.tsx"), /\{orderError && \(\s*<div role="alert"/);

// ---- BUG-S16-047: the names of the icon buttons
const names: Record<string, RegExp[]> = {
  "components/header/SearchDrawer.tsx": [/aria-label=\{headerDictionary\.searchTitle\}/],
  "components/header/MobileMenuSheet.tsx": [/aria-label="Open menu"/, /<SheetClose aria-label="Close menu"/],
  "components/header/CartDrawer.tsx": [/aria-label=\{`Open cart, \$\{cartCount\} \$\{cartCount === 1 \? "item" : "items"\}`\}/, /<SheetClose aria-label="Close cart"/, /aria-label=\{`One less: \$\{item\.title\}`\}/, /aria-label=\{`One more: \$\{item\.title\}`\}/, /aria-label=\{`Remove \$\{item\.title\}`\}/],
  "pages/feedback-page.tsx": [/aria-label=\{`\$\{star\} out of 5`\}\s*aria-pressed=\{star === rating\}/],
};
for (const [file, wanted] of Object.entries(names)) for (const name of wanted) assert.match(source(file), name, file);
assert.doesNotMatch(source("components/header/Header.tsx"), /<User /, "shoppers have no accounts: a person button that does nothing is not drawn");

