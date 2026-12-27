/*
 * Stiletto, what a shopper reads and presses (Sprint 16 T6). BUG-S16-045: the hero's words can be read over any picture. BUG-S16-046: a refused order is announced.
 * BUG-S16-047: every icon button has a name, and none does nothing. BUG-S16-048: dates are Pakistan days. BUG-S16-049: the colour wish reaches the store.
 * Run by: pnpm --filter @markaz/theme-stiletto test
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COLOUR_WISH_MAX, colourWishNotes, withColourWish } from "@markaz/storefront-data/client";
import { trackingPlacedOn } from "../src/adapters/order";

const source = (file: string): string => readFileSync(new URL("../src/" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

// ---- BUG-S16-052: a product without options says nothing about size and colour in the cart
assert.doesNotMatch(source("components/header/CartDrawer.tsx"), /N\/A/);

// ---- BUG-S16-085: the review page tells the shopper in the page when it does not know the product, never in a browser alert box or not at all
const reviewPage = source("pages/feedback-page.tsx");
assert.doesNotMatch(reviewPage, /\balert\(/);
assert.match(reviewPage, /if \(!product\) \{\s*setUnknownProduct\(true\);\s*return;/);
assert.match(reviewPage, /\{unknownProduct \? \(\s*<p role="alert"/);

// ---- BUG-S16-051: a star of the review page is a 44px target, as on the order page
assert.match(source("pages/feedback-page.tsx"), /className=\{`size-11 leading-none transition-transform/);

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

// ---- BUG-S16-049: "Special color preferences" was typed on the product page and then lost. It is put in the order notes, where the shopper sees it and the store reads it
const wishes = { v1: "2 black, 1 pink", v9: "red" };
assert.equal(colourWishNotes([{ variantId: "v1", title: "Leather strap" }, { variantId: "v2", title: "Watch" }], wishes), "Colour for Leather strap: 2 black, 1 pink", "only what is in the cart");
assert.equal(colourWishNotes([{ variantId: "v2", title: "Watch" }], wishes), "");
assert.deepEqual(withColourWish(wishes, "v1", "  "), { v9: "red" }, "an emptied box takes the wish away");
assert.deepEqual(withColourWish({}, "v1", " " + "x".repeat(200)), { v1: "x".repeat(COLOUR_WISH_MAX) });
const info = source("components/product-detail/ProductInfo.tsx");
assert.match(info, /rememberColourWish\(variant\.id, customColorNote\);/);
assert.match(info, /<label htmlFor="colour-wish"/);
assert.match(source("components/checkout/checkout-section.tsx"), /colourWishNotes\(cartItems, readColourWishes\(\)\)/);

console.log("stiletto header-and-words checks passed");
