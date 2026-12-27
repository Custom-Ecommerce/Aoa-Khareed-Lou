/*
 * Sprint 17 (D-144, decision 22): the shared rules of the "Request a return" form (domain/return-form.ts) and the hook every theme draws it from. The pages
 * themselves are checked in each theme's test/return-request.check.ts. From packages/storefront-data run:  npx tsx test/return-form.check.ts
 */
import assert from "node:assert/strict";
import { createElement } from "react";
import { RETURN_NOTE_MAX, RETURN_REASONS, chosenReturnItems, returnFormLines, returnRefusal, returnWindowNote } from "../src/domain/return-form";
import { useOrderTracking, useReturnForm, type UseOrderTrackingResult, type UseReturnFormResult } from "../src/client";
import { OrderTransportProvider } from "../src/client/context";
import type { OrderTransport, StorefrontReturnEligibility, SubmitReturnInput } from "../src/transport/types";
import { RETURN_REASON_LABELS } from "@markaz/contracts";
import { act, mount } from "./support/render";

const line = (id: string, returnableQuantity: number, variantTitle = "Default") => ({ productId: "p" + id, variantId: "v" + id, productTitle: "Item " + id, variantTitle, unitPrice: 500, deliveredQuantity: 3, returnableQuantity });
const eligible: StorefrontReturnEligibility = { eligible: true, reason: null, windowDays: 7, deliveredAt: null, windowEndsAt: null, lines: [line("1", 2, "Red"), line("2", 1), line("3", 0)] };

const checks: Array<[string, () => void | Promise<void>]> = [
  ["the reasons are the store's own, word for word", () => {
    assert.deepEqual(Object.fromEntries(RETURN_REASONS.map(({ value, label }) => [value, label])), RETURN_REASON_LABELS);
    assert.equal(RETURN_NOTE_MAX, 300);
  }],
  ["only what can still be returned is offered, from 0 up to that number", () => {
    assert.deepEqual(returnFormLines(eligible, { "p1|v1": 2 }), [
      { key: "p1|v1", label: "Item 1 (Red)", quantity: 2, choices: [0, 1, 2] },
      { key: "p2|v2", label: "Item 2", quantity: 0, choices: [0, 1] },
    ]);
    assert.deepEqual(returnFormLines(null, {}), []);
    assert.deepEqual(returnFormLines({ ...eligible, eligible: false, reason: "window_closed" }, {}), []);
  }],
  ["a quantity is never sent above what is left, below 0, broken, or for an item that is not offered", () => {
    assert.deepEqual(chosenReturnItems(eligible, { "p1|v1": 9, "p2|v2": -1, "p3|v3": 1, "p9|v9": 1 }), [{ productId: "p1", variantId: "v1", quantity: 2 }]);
    assert.deepEqual(chosenReturnItems(eligible, { "p1|v1": 1.5, "p2|v2": Number.NaN }), []);
    assert.deepEqual(chosenReturnItems(eligible, {}), []);
  }],
  ["the sentences: one day, several days, and why nothing can be returned", () => {
    assert.match(returnWindowNote(1), /for 1 day after/);
    assert.match(returnWindowNote(14), /for 14 days after/);
    assert.equal(returnRefusal(eligible), null);
    assert.equal(returnRefusal(null), null);
    assert.equal(returnRefusal({ ...eligible, eligible: false, reason: null }), "Every item of this order has already been returned or asked for.");
  }],
  ["the hook: two quick presses on Send are one request, and an empty note is no note", async () => {
    const sent: SubmitReturnInput[] = [];
    let answer!: (value: { returnNumber: string; status: "requested" }) => void;
    const transport = {
      getReturnEligibility: async () => eligible,
      submitReturn: (input: SubmitReturnInput) => {
        sent.push(input);
        return new Promise((resolve) => (answer = resolve));
      },
    } as unknown as OrderTransport;
    let form!: UseReturnFormResult;
    const Probe = () => {
      form = useReturnForm({ orderId: "ORD-1", phone: "03001234567" });
      return null;
    };
    const view = await mount(createElement(OrderTransportProvider, { value: transport }, createElement(Probe)));
    assert.equal(form.opened, false);
    await act(async () => form.open());
    assert.equal(form.canReturn, true);
    assert.equal(form.canSend, false);
    await act(async () => form.setQuantity("p2|v2", 1));
    await act(async () => form.setNote("   "));
    const press = form.send;
    await act(async () => {
      press();
      press();
    });
    assert.equal(form.sending, true);
    assert.equal(form.canSend, false);
    assert.deepEqual(sent, [{ orderId: "ORD-1", phone: "03001234567", items: [{ productId: "p2", variantId: "v2", quantity: 1 }], reasonCode: "changed_mind", note: null }]);
    await act(async () => answer({ returnNumber: "RET-7KQ4M2XA", status: "requested" }));
    assert.equal(form.returnNumber, "RET-7KQ4M2XA");
    await view.unmount();
  }],
  ["BUG-S17-004: tracking keeps the phone that found the order, whatever is typed in the box later", async () => {
    let found = true;
    const transport = { trackOrder: async ({ orderId }: { orderId: string }) => (found ? { orderId, status: "delivered" } : null) } as unknown as OrderTransport;
    let tracking!: UseOrderTrackingResult;
    const Probe = () => {
      tracking = useOrderTracking("ORD-1");
      return null;
    };
    const view = await mount(createElement(OrderTransportProvider, { value: transport }, createElement(Probe)));
    assert.equal(tracking.trackedPhone, "");
    await act(async () => tracking.setField("phone", "03001234567"));
    await act(async () => tracking.submit());
    const phone = tracking.trackedPhone;
    assert.notEqual(phone, "");
    await act(async () => tracking.setField("phone", "0300"));
    assert.equal(tracking.trackedPhone, phone);
    found = false;
    await act(async () => tracking.setField("phone", "03009999999"));
    await act(async () => tracking.submit());
    assert.equal(tracking.trackedPhone, "", "no order, no credential");
    await view.unmount();
  }],
];

void (async () => {
  for (const [name, run] of checks) {
    await run();
    console.log("ok - " + name);
  }
  console.log(checks.length + " checks passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
