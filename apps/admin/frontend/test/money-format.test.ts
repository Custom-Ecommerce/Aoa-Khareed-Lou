import { test } from "node:test";
import assert from "node:assert/strict";
import { formatRupees } from "../lib/payouts";
import { formatRs } from "../lib/subscription-payments";

// S13-B2: pins what the admin console's rupee formatters print today (written BEFORE they share one helper).

test("subscription payments formatRs keeps decimals, minus after the symbol, NaN printed as it is", () => {
  assert.equal(formatRs(0), "Rs. 0");
  assert.equal(formatRs(-0), "Rs. -0");
  assert.equal(formatRs(2500), "Rs. 2,500");
  assert.equal(formatRs(-5), "Rs. -5");
  assert.equal(formatRs(1234567.5), "Rs. 1,234,567.5");
  assert.equal(formatRs(Number.NaN), "Rs. NaN");
});

test("payouts formatRupees rounds, minus before the symbol, '-' for a value that is not a number", () => {
  assert.equal(formatRupees(-0.4), "Rs. 0");
  assert.equal(formatRupees(-2.5), "-Rs. 2");
  assert.equal(formatRupees(2.5), "Rs. 3");
  assert.equal(formatRupees(1234567.5), "Rs. 1,234,568");
  assert.equal(formatRupees(Number.NaN), "-");
  assert.equal(formatRupees(Number.POSITIVE_INFINITY), "-");
});
