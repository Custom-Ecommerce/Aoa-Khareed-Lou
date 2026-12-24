/*
 * BUG-S16-040 (CO-237): the edge of a form box was about 1.5:1 on its page, so an empty box could hardly be seen. Every box uses --form-border, which is at least 3:1
 * on every surface a form stands on, light and dark. Run by: pnpm --filter @markaz/theme-stiletto test
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AA_UI, contrastRatio, parseOklch, parseThemeTokenCss } from "../../../packages/contracts/src/theme-tokens";

const source = (file: string): string => readFileSync(new URL("../src/" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const sets = parseThemeTokenCss(source("styles/tokens.css"));
for (const mode of ["light", "dark"] as const) {
  for (const token of ["form-border", "form-border-hover"]) {
    for (const surface of ["surface-primary", "surface-elevated", "panel"]) {
      const ratio = contrastRatio(parseOklch(sets[mode][token]!)!, parseOklch(sets[mode][surface]!)!);
      // The boxes of the checkout have a 5% tint, which costs a little: hence a margin over 3:1.
      assert.ok(ratio >= AA_UI + 0.3, mode + " " + token + " on " + surface + " is " + ratio.toFixed(2) + ":1");
    }
  }
}
const FILES = ["components/content/ContactForm.tsx", "components/misc/return-request.tsx", "components/misc/review-order.tsx", "components/product-detail/ProductInfo.tsx", "pages/feedback-page.tsx", "pages/order-tracking-page.tsx"];
for (const file of FILES) {
  const boxes = source(file).match(/<(?:input|select|textarea)\b(?:=>|[^>])*?(?<!=)>/g) ?? [];
  for (const box of boxes) assert.doesNotMatch(box, /border-(?:\[var\(--separator-border\)\]|\(--st-gray-300\)|\(--ink-solid\)\/10)/, file + ": " + box.slice(0, 80));
}
assert.match(source("components/content/ContactForm.tsx"), /const FIELD = "[^"]*border-\(--form-border\)/);
const checkout = source("components/checkout/checkout-section.tsx");
assert.match(checkout, /const inputBaseClasses =\s*"[^"]*border border-\(--form-border\)/);
assert.match(checkout, /id="order-notes"[\s\S]{0,700}border border-\(--form-border\)/);
assert.match(checkout, /<label className="[^"]*border border-\(--form-border\)[^"]*cursor-pointer">/, "the payment choice");
assert.doesNotMatch(checkout, /h-10 rounded-lg border border-\(--text-inverse\)\/20/, "the discount code box on the black band");
assert.doesNotMatch(source("pages/order-confirmation-page.tsx"), /const field = "[^"]*border-white\/20/);
for (const file of ["components/misc/review-order.tsx", "pages/feedback-page.tsx"]) assert.doesNotMatch(source(file), /"text-\(--st-gray-300\)"/, file + ": the empty stars");
console.log("stiletto field-border checks passed");
