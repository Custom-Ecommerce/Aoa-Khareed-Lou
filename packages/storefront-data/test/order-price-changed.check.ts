/*
 * S12-B6 (D4), the storefront side: the checkout sends the total the shopper was shown (cash on delivery); a 409 PRICE_CHANGED is its own failure carrying the new total, with the
 * sentence the shopper reads; the BFF and the remote transport pass the field and the refusal on. From packages/storefront-data run:  npx tsx test/order-price-changed.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createBffRoutes } from "../src/bff/handlers";
import { checkoutFailureMessage, toCheckoutFailure } from "../src/client/checkout-failure";
import { OrderRejectedError } from "../src/transport/errors";
import { createRemoteTransport, toOrderRejection } from "../src/transport/remote";
import type { OrderTransport, SubmitOrderPayload } from "../src/transport/types";

const SITE = "http://alpha.localhost:3000";
const customer = { customerName: "Ali Raza", phone: "0300 1234567", address: "House 1, Street 2", city: "Karachi" };
const lines = [{ productId: "65a0000000000000000000aa", qty: 1 }];
const refusal = { error: { code: "PRICE_CHANGED", message: "The price changed, please check your order." }, total: 1450, expectedTotal: 1250 };
const src = (path: string): string => readFileSync(join(process.cwd(), "src", ...path.split("/")), "utf8").replace(/\r\n/g, "\n");

const checks: Array<[string, () => void | Promise<void>]> = [];
const check = (name: string, run: () => void | Promise<void>): void => {
  checks.push([name, run]);
};

check("the backend's PRICE_CHANGED is a refusal the client models, with the new total", () => {
  assert.deepEqual(toOrderRejection(refusal), { code: "price_changed", total: 1450 });
  assert.deepEqual(toOrderRejection({ error: { code: "PRICE_CHANGED" } }), { code: "price_changed", total: null });
});

check("the remote transport sends the shown total when it has one, and nothing when it has not", async () => {
  const sent: Array<Record<string, unknown>> = [];
  const transport = createRemoteTransport({
    baseUrl: "http://seller.test",
    storeId: "65a000000000000000000011",
    fetchImpl: (async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return new Response(JSON.stringify(refusal), { status: 409 });
    }) as unknown as typeof fetch,
  });
  const base: SubmitOrderPayload = { idempotencyKey: "price-key-00001", customer: { ...customer, phone: "+923001234567" }, lines };
  await assert.rejects(transport.submitOrder({ ...base, expectedTotal: 1250 }), (error: unknown) => {
    assert.ok(error instanceof OrderRejectedError);
    assert.deepEqual(error.rejection, { code: "price_changed", total: 1450 });
    return true;
  });
  await transport.submitOrder(base).catch(() => undefined);
  assert.equal(sent[0]!.expectedTotal, 1250);
  assert.equal("expectedTotal" in sent[1]!, false, "missing field: the request is exactly what it was before");
});

check("the BFF passes the field to the transport (and an absent one stays absent), and answers a refusal as 409 PRICE_CHANGED with the new total", async () => {
  const seen: SubmitOrderPayload[] = [];
  let refuse = false;
  const transport = {
    submitOrder: async (payload: SubmitOrderPayload) => {
      seen.push(payload);
      if (refuse) throw new OrderRejectedError({ code: "price_changed", total: 1450 });
      return { orderId: "ORD-1", total: 1250 };
    },
    trackOrder: async () => null,
    confirmOrder: async () => null,
  } as unknown as OrderTransport;
  const routes = createBffRoutes({ lookupStore: async () => ({ outcome: "ok", transport }) });
  const post = (extra: Record<string, unknown>) =>
    routes.submit(
      new Request(SITE + "/api/storefront/orders", {
        method: "POST",
        headers: { "content-type": "application/json", origin: SITE, "x-forwarded-host": "alpha.localhost:3000", "idempotency-key": "price-key-00001" },
        body: JSON.stringify({ customer, lines, ...extra }),
      }),
      { tenantKey: "alpha", clientIp: null },
    );

  assert.equal((await post({ expectedTotal: 1250 })).status, 201);
  assert.equal(seen[0]!.expectedTotal, 1250);
  assert.equal((await post({})).status, 201);
  assert.equal(seen[1]!.expectedTotal, undefined);

  refuse = true;
  const response = await post({ expectedTotal: 1250 });
  assert.equal(response.status, 409);
  const json = (await response.json()) as { error: { code: string; message: string }; total: number };
  assert.equal(json.error.code, "PRICE_CHANGED");
  assert.equal(json.total, 1450);

  assert.equal((await post({ expectedTotal: 12.5 })).status, 400, "a total that is not whole rupees is not passed on");
});

check("the checkout failure is its own kind with the new total, and the words are the shopper's notice", () => {
  const failure = toCheckoutFailure(new OrderRejectedError({ code: "price_changed", total: 1450 }), []);
  assert.deepEqual(failure, { kind: "price_changed", total: 1450 });
  const message = checkoutFailureMessage(failure);
  assert.ok(message.startsWith("The price changed, please check your order."), message);
  assert.match(message, /1,450/);
  assert.equal(checkoutFailureMessage({ kind: "price_changed", total: null }), "The price changed, please check your order.");
});

check("the checkout sends the shown total for cash on delivery only, from the server's quote, and re-prices after a refusal", () => {
  const flow = src("client/use-checkout-flow.ts");
  assert.match(flow, /paymentMethod === "cod" && priced !== null \? \{ expectedTotal: priced\.total\.amount \} : \{\}/);
  assert.match(flow, /if \(delivery !== "ready"\) return;/, "nothing is placed while the cart is not priced");
  assert.match(flow, /if \(priceChangedFailure !== null\) retryDelivery\(\);/, "the cart is priced again after a refusal");
  const hook = src("client/use-checkout.ts");
  assert.match(hook, /const signature = JSON\.stringify\(\{ customer: submission, lines: payloadLines, discountCode, paymentMethod \}\)/, "the shown total is not part of the retry key's signature");
  assert.match(hook, /options\?\.expectedTotal === undefined \? \{\} : \{ expectedTotal: options\.expectedTotal \}/);
});

void (async () => {
  for (const [name, run] of checks) {
    await run();
    console.log("ok   " + name);
  }
  console.log(checks.length + " checks passed");
})();
