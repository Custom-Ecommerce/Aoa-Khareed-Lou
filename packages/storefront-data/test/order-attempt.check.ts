/*
 * Sprint 16 T11, BUG-S16-084: a shopper who reloads the checkout right after pressing Place order sees a full cart again although the order was saved. Placing the
 * same order again must carry the same key, so the server answers with the saved order and never makes a second one. Run by: pnpm --filter @markaz/storefront-data test
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ORDER_ATTEMPT_KEEP_MS, ORDER_ATTEMPT_KEY, forgetOrderAttempt, orderAttempt } from "../src/client/order-attempt";

const kept = new Map<string, string>();
const tab = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
};
Object.assign(globalThis, { window: { sessionStorage: tab } });

const order = JSON.stringify({ customer: { fullName: "Ayesha Khan", phone: "+923001234567", address: "House 12" }, lines: [{ productId: "p1", qty: 1 }] });
const start = 1_800_000_000_000;

// The same order after a reload (nothing left in memory, only what the tab kept) has the same key.
const first = orderAttempt(order, start);
assert.ok(first.length >= 8);
assert.equal(orderAttempt(order, start + 60_000), first);

// Nothing about the shopper is kept, only a fingerprint.
assert.doesNotMatch(kept.get(ORDER_ATTEMPT_KEY) ?? "", /Ayesha|923001234567|House/);

// Another order, a finished order and an old attempt each get a new key.
const other = orderAttempt(order.replace('"qty":1', '"qty":2'), start);
assert.notEqual(other, first);
const again = orderAttempt(order, start);
assert.notEqual(again, first);
forgetOrderAttempt();
const afterSuccess = orderAttempt(order, start);
assert.notEqual(afterSuccess, again);
assert.notEqual(orderAttempt(order, start + ORDER_ATTEMPT_KEEP_MS + 1), afterSuccess);

// Broken or blocked storage never stops an order.
kept.set(ORDER_ATTEMPT_KEY, "{not json");
assert.ok(orderAttempt(order, start));
Object.defineProperty(globalThis.window, "sessionStorage", { get: () => { throw new Error("blocked"); } });
assert.ok(orderAttempt(order, start));
forgetOrderAttempt();

// The checkout uses it: before sending, after success, and after a card order that was cancelled.
const hook = readFileSync(new URL("../src/client/use-checkout.ts", import.meta.url), "utf8");
assert.match(hook, /key: orderAttempt\(signature\)/);
assert.equal(hook.match(/forgetOrderAttempt\(\);/g)?.length, 2);

console.log("order-attempt checks passed");
