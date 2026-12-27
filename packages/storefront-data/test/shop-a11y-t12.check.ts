/*
 * Sprint 16, T12: what the accessibility pass over the four shop themes found (BUG-S16-104 to 111, 115, 116). The themes have no unit test runner, so the rules live here.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactElement } from "react";
import type { ContentTree } from "@markaz/platform-kit/content-markdown";
import { renderContentTree } from "../src/view-models/content-nodes";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const text = (path: string): string => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n");
const LIVE = ["milli", "rang", "noor"];

// 104: an address that matches no page shows the store's own not-found page.
const missing = "apps/storefront/app/(store)/tenant/[tenantKey]/[...missing]/page.tsx";
assert.ok(existsSync(join(root, missing)), "a catch-all page exists for the addresses of a store");
assert.match(text(missing), /notFound\(\)/);

// 105: no heading level is skipped, headings of one size stay siblings, and the look is the seller's.
const tags = (levels: Array<2 | 3 | 4>): string[] => {
  const tree = levels.map((level) => ({ type: "heading", level, children: [{ type: "text", text: "x" }] })) as ContentTree;
  return (renderContentTree(tree, { h2: "two", h3: "three", h4: "four" }) as ReactElement<{ className: string }>[]).map((node) => node.type + "." + node.props.className);
};
assert.deepEqual(tags([3, 3, 4]), ["h2.three", "h2.three", "h3.four"], "a text that starts small");
assert.deepEqual(tags([2, 4, 3, 2, 3]), ["h2.two", "h3.four", "h3.three", "h2.two", "h3.three"]);
assert.deepEqual(tags([2, 3, 4]), ["h2.two", "h3.three", "h4.four"], "an orderly text is untouched");
for (const theme of LIVE) {
  assert.match(text("themes/" + theme + "/src/components/product-browser.tsx"), /<h2 className="sr-only">Products<\/h2>/, theme + ": the grid's h3 names have an h2 above them");
  assert.match(text("themes/" + theme + "/src/pages/more.tsx"), /<h2 className="sr-only">Saved products<\/h2>/, theme + ": favourites too");
}
assert.match(text("themes/rang/src/components/footer.tsx"), /idBase="footer" headingLevel=\{2\}/);
assert.match(text("themes/stiletto/src/pages/checkout-page.tsx"), /<h1 className="sr-only">Checkout<\/h1>/);
assert.doesNotMatch(text("themes/stiletto/src/components/checkout/checkout-section.tsx"), /<h4/);
assert.match(text("themes/stiletto/src/pages/order-tracking-page.tsx"), /<h2[^>]*>No Order Selected/);

// 106: landmarks have their own names and hold the bars above the header.
for (const theme of LIVE) assert.doesNotMatch(text("themes/" + theme + "/src/components/hero.tsx"), /aria-label="Featured"/, theme + ": the hero is not a second 'Featured'");
assert.match(text("themes/milli/src/layout.tsx"), /role="region" aria-label="Store messages"/);
assert.match(text("themes/rang/src/components/header.tsx"), /data-rang-utility role="region" aria-label=/);

// 107: Stiletto's round arrows say what they do.
const carousel = text("themes/stiletto/src/components/category/CategoryCarousel.tsx");
assert.match(carousel, /aria-label="Previous collections"/);
assert.match(carousel, /aria-label="Next collections"/);

// 108: a name holds the words that are shown; a picture beside its own title is not read twice.
assert.doesNotMatch(text("themes/noor/src/components/home/sections.tsx"), /aria-label=\{"View: "/);
for (const file of ["category/CategoryCard", "product-detail/CategoryGridSection", "header/MegaMenu", "header/MobileMenuSheet"]) {
  assert.match(text("themes/stiletto/src/components/" + file + ".tsx"), /alt=""/, file);
}

// 109: rows that swipe on a phone can be reached and moved with the keyboard.
assert.match(text("themes/milli/src/components/trust.tsx"), /layout === "band" \? \{ tabIndex: 0, "aria-label"/);
for (const theme of ["milli", "rang"]) assert.match(text("themes/" + theme + "/src/components/home/reviews-strip.tsx"), /<ul tabIndex=\{0\} aria-label=/, theme);

// 110: touch areas of 44px.
for (const theme of LIVE) assert.match(text("themes/" + theme + "/src/components/header.tsx"), /<Link href="\/"[^\n]*min-w-11/, theme + ": a narrow logo");
assert.match(text("themes/rang/src/components/quantity.tsx"), /"h-control" : "h-12"/);
assert.match(text("themes/stiletto/src/pages/favourites-page.tsx"), /inline-flex min-h-11/);

// 111: the phone logo of Stiletto is centred over the row; the icons stay on top of it.
assert.match(text("themes/stiletto/src/components/header/Header.tsx"), /relative z-10 flex items-center gap-1/);

// 116: a product name with a very long word breaks on a phone and leaves room for the heart.
assert.match(text("themes/stiletto/src/components/product-detail/ProductInfo.tsx"), /<h1 className="min-w-0 break-words /);
assert.match(text("themes/stiletto/src/shared/components/product/ProductCard.tsx"), /<h3 className=\{`\[overflow-wrap:anywhere\] /);
const names = ["noor/src/components/cart-suggestions", "noor/src/components/home/sections", "noor/src/components/product-card", ...LIVE.flatMap((theme) => ["components/cart-parts", "pages/cart-checkout", "pages/orders"].map((file) => theme + "/src/" + file))];
for (const file of names) {
  assert.match(text("themes/" + file + ".tsx"), /\[overflow-wrap:anywhere\][^>]*>\s*\{(product|line|item)\.title\}/, file);
}

// 115: Stiletto's slide-ins are made by script, so the CSS rule for "reduce motion" does not reach them.
assert.match(text("themes/stiletto/src/layout/layout.tsx"), /<MotionConfig reducedMotion="user">\{children\}<\/MotionConfig>/);
console.log("shop accessibility checks passed");
