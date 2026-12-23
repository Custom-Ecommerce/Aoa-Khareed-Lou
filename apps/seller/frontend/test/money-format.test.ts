import { test } from "node:test";
import assert from "node:assert/strict";
import { formatRs } from "../lib/format";
import { formatPkr } from "../lib/earnings";

// S13-B2: pins what the seller portal's rupee formatters print today (written BEFORE they share one helper). The visible
// text is "Rs." with a dot everywhere. The two families differ on purpose: formatRs keeps decimals and puts the minus
// after the symbol; formatPkr rounds, puts the minus before the symbol and prints "-" for a value that is not a number.

test("formatRs keeps decimals, minus after the symbol, NaN printed as it is", () => {
  assert.equal(formatRs(0), "Rs. 0");
  assert.equal(formatRs(-0), "Rs. -0");
  assert.equal(formatRs(4180), "Rs. 4,180");
  assert.equal(formatRs(-5), "Rs. -5");
  assert.equal(formatRs(1234567.5), "Rs. 1,234,567.5");
  assert.equal(formatRs(1234.5678), "Rs. 1,234.568");
  assert.equal(formatRs(Number.NaN), "Rs. NaN");
});

test("formatPkr rounds, minus before the symbol, '-' for a value that is not a number", () => {
  assert.equal(formatPkr(0), "Rs. 0");
  assert.equal(formatPkr(-0.4), "Rs. 0");
  assert.equal(formatPkr(-2.5), "-Rs. 2");
  assert.equal(formatPkr(2.5), "Rs. 3");
  assert.equal(formatPkr(-500), "-Rs. 500");
  assert.equal(formatPkr(1234567.5), "Rs. 1,234,568");
  assert.equal(formatPkr(Number.NaN), "-");
  assert.equal(formatPkr(Number.POSITIVE_INFINITY), "-");
  assert.equal(formatPkr(Number.NEGATIVE_INFINITY), "-");
});
