/*
 * Sprint 17 (D-144, decision 22): the same checks for every theme. A shopper tracks a delivered order, asks for a return and gets a return number. The page is
 * the theme's own OrderTracking page; only the store's answers are made up here. Each theme's test/return-request.check.ts calls this once.
 */
import assert from "node:assert/strict";
import { createElement, type ComponentType, type ReactElement } from "react";
import { OrderTransportProvider } from "../../src/client/context";
import { OrderRejectedError, ReturnRefusedError } from "../../src/transport/errors";
import type { OrderStatus, OrderTransport, StorefrontReturnEligibility, SubmitReturnInput } from "../../src/transport/types";
import { mount, textOf } from "./render";

const ORDER = "ORD-ABCD2345";
const TYPED_PHONE = "0300 1234567";
const PHONE = "+923001234567";
const line = (id: string, productTitle: string, variantTitle: string, returnableQuantity: number) => ({ productId: "p" + id, variantId: "v" + id, productTitle, variantTitle, unitPrice: 1000, deliveredQuantity: 2, returnableQuantity });
const ELIGIBLE: StorefrontReturnEligibility = {
  eligible: true,
  reason: null,
  windowDays: 7,
  deliveredAt: "2026-12-20T10:00:00.000Z",
  windowEndsAt: "2026-12-27T10:00:00.000Z",
  lines: [line("1", "Lawn shirt", "M", 2), line("2", "Mug", "Default", 1), line("3", "Belt", "Default", 0)],
};
const refused = (reason: NonNullable<StorefrontReturnEligibility["reason"]>): StorefrontReturnEligibility => ({ ...ELIGIBLE, eligible: false, reason, lines: [] });

interface Shop {
  status?: OrderStatus;
  eligibility?: () => Promise<StorefrontReturnEligibility | null>;
  answer?: () => Promise<{ returnNumber: string; status: "requested" } | null>;
}

export async function checkReturnForm(theme: string, Page: ComponentType<{ orderId?: string }>, wrap: (page: ReactElement) => ReactElement = (page) => page): Promise<void> {
  const open = async (shop: Shop = {}) => {
    const asked: Array<{ orderId: string; phone: string }> = [];
    const sent: SubmitReturnInput[] = [];
    const transport = {
      trackOrder: async ({ orderId }: { orderId: string }) => ({
        orderId,
        status: shop.status ?? "delivered",
        createdAt: "2026-12-18T10:00:00.000Z",
        dates: { pending: null, confirmed: null, processing: null, dispatched: null, delivered: null, cancelled: null, returned: null },
        courier: null,
        trackingNumber: null,
        trackingUrl: null,
      }),
      getReturnEligibility: async (input: { orderId: string; phone: string }) => {
        asked.push(input);
        return shop.eligibility ? shop.eligibility() : ELIGIBLE;
      },
      submitReturn: async (input: SubmitReturnInput) => {
        sent.push(input);
        return shop.answer ? shop.answer() : { returnNumber: "RET-7KQ4M2XA", status: "requested" as const };
      },
    } as unknown as OrderTransport;
    const view = await mount(createElement(OrderTransportProvider, { value: transport }, wrap(createElement(Page, { orderId: ORDER }))));
    const phoneBox = () => view.tags("input").find((node) => node.props.type === "tel")!;
    await view.type(phoneBox(), TYPED_PHONE);
    await view.submit(view.tags("form")[0]!);
    const returnForm = () => view.tags("form")[1];
    return { view, asked, sent, phoneBox, returnForm };
  };
  const ask = async (shop: Shop = {}) => {
    const page = await open(shop);
    await page.view.press(page.view.button("Request a return"));
    return page;
  };
  const check = async (name: string, run: () => Promise<void>) => {
    await run();
    console.log("ok   " + theme + ": " + name);
  };

  await check("only a delivered order offers a return", async () => {
    for (const status of ["pending", "confirmed", "processing", "dispatched", "cancelled", "returned"] as const) {
      const { view } = await open({ status });
      assert.equal(view.buttons("Request a return").length, 0, status);
      await view.unmount();
    }
    const { view, asked } = await open();
    assert.equal(view.buttons("Request a return").length, 1);
    assert.equal(asked.length, 0, "nothing is asked before the shopper presses");
    await view.unmount();
  });

  await check("items, quantities, reason and note, each with its label; the request goes out once with what was chosen", async () => {
    const { view, asked, sent, returnForm } = await ask();
    assert.deepEqual(asked, [{ orderId: ORDER, phone: PHONE }]);
    assert.match(view.text(), /You can return items for 7 days after delivery/);
    const shirt = view.field("Lawn shirt (M)");
    assert.deepEqual(shirt.findAll((node) => node.type === "option").map(textOf), ["0", "1", "2"], "never more than can be returned");
    assert.equal(textOf(view.tags("label").find((node) => textOf(node).startsWith("Mug"))!).startsWith("Mug (Default)"), false, "a product without options shows its name only");
    assert.equal(view.text().includes("Belt"), false, "nothing left of this one");
    assert.deepEqual(view.field("Reason").findAll((node) => node.type === "option").map(textOf), ["Damaged or defective", "Wrong item received", "Changed my mind", "Other reason"]);
    assert.equal(view.button("Send return request").props.disabled, true, "nothing chosen yet");
    await view.submit(returnForm()!);
    assert.equal(sent.length, 0);

    await view.type(shirt, "2");
    await view.type(view.field("Reason"), "damaged");
    assert.equal(view.field("Note (optional)").props.maxLength, 300);
    await view.type(view.field("Note (optional)"), "  It arrived torn ");
    assert.equal(view.button("Send return request").props.disabled, false);
    await view.submit(returnForm()!);
    assert.deepEqual(sent, [{ orderId: ORDER, phone: PHONE, items: [{ productId: "p1", variantId: "v1", quantity: 2 }], reasonCode: "damaged", note: "It arrived torn" }]);
    assert.match(view.text(), /Return requested/);
    assert.match(view.text(), /RET-7KQ4M2XA/);
    assert.equal(returnForm(), undefined, "the form is gone, so it cannot be sent again");
    await view.unmount();
  });

  await check("BUG-S17-004: typing another phone number after the order was found does not ask again and does not change the request", async () => {
    const { view, asked, sent, phoneBox, returnForm } = await ask();
    await view.type(phoneBox(), "0300");
    await view.type(phoneBox(), "03009");
    assert.equal(asked.length, 1);
    await view.type(view.field("Mug"), "1");
    await view.submit(returnForm()!);
    assert.equal(sent[0]?.phone, PHONE);
    await view.unmount();
  });

  await check("an order that cannot be returned says why, without a form", async () => {
    const sentences = {
      not_delivered: "This order has not been delivered yet.",
      window_closed: "The return period for this order has ended.",
      returns_off: "This store does not take returns.",
      card_order: "Returns of card orders are not available yet. Please contact the store.",
      nothing_left: "Every item of this order has already been returned or asked for.",
    } as const;
    for (const [reason, sentence] of Object.entries(sentences)) {
      const { view, returnForm } = await ask({ eligibility: async () => refused(reason as keyof typeof sentences) });
      assert.ok(view.text().includes(sentence), reason);
      assert.equal(returnForm(), undefined, reason);
      await view.unmount();
    }
  });

  await check("no match, too many tries and no connection are said in words", async () => {
    const cases: Array<[Shop["eligibility"], string]> = [
      [async () => null, "We could not find this order. Please check the order number and phone."],
      [async () => Promise.reject(new OrderRejectedError({ code: "rate_limited", message: "slow down", retryAfterSeconds: 60 } as never)), "Too many attempts. Please wait a moment and try again."],
      [async () => Promise.reject(new Error("offline")), "We could not reach the store. Please try again."],
    ];
    for (const [eligibility, sentence] of cases) {
      const { view, returnForm } = await ask({ eligibility });
      assert.ok(view.text().includes(sentence), sentence);
      assert.equal(returnForm(), undefined);
      await view.unmount();
    }
  });

  await check("a refused request is announced once, and the form keeps what was chosen", async () => {
    const sentence = "You can return at most 1 of this item.";
    const { view, returnForm } = await ask({ answer: async () => Promise.reject(new ReturnRefusedError(sentence, null as never)) });
    await view.type(view.field("Lawn shirt (M)"), "2");
    await view.submit(returnForm()!);
    const alerts = view.tags("p").concat(view.tags("div")).filter((node) => node.props.role === "alert" && textOf(node) === sentence);
    assert.equal(alerts.length, 1);
    assert.equal(view.text().split(sentence).length, 2, "said once");
    assert.equal(view.field("Lawn shirt (M)").props.value, 2);
    assert.equal(view.button("Send return request").props.disabled, false);
    await view.unmount();
  });

  await check("BUG-S17-005: a value the store refuses is said in plain words, without the name of the field in the data", async () => {
    const answer = async () => Promise.reject(new OrderRejectedError({ code: "invalid_request", message: "note: note cannot contain < or >", field: "note" } as never));
    const { view, returnForm } = await ask({ answer });
    await view.type(view.field("Mug"), "1");
    await view.submit(returnForm()!);
    assert.ok(view.text().includes("Note cannot contain < or >"));
    assert.equal(view.text().includes("note: "), false);
    await view.unmount();
  });

  // Stiletto's tracking page has no footer and keeps the answer on the screen by itself (seen in Chrome at 375 px).
  if (theme !== "stiletto") {
    await check("the keyboard goes to the form when it opens, and the return number is brought into view when the long form goes away", async () => {
      const { view, returnForm } = await ask();
      assert.deepEqual(view.moves, ["focus h3"]);
      await view.type(view.field("Mug"), "1");
      await view.submit(returnForm()!);
      assert.deepEqual(view.moves, ["focus h3", "focus h3", "show h3"]);
      await view.unmount();
    });
  }

  await check("on a phone every box and button is at least 44 px high and a long name breaks instead of pushing the quantity out", async () => {
    const tall = /(?:^|\s)(?:min-)?h-(?:1[1-9]|control|tap)(?:\s|$)/;
    const { view, returnForm } = await open();
    assert.match(view.button("Request a return").props.className, tall);
    await view.press(view.button("Request a return"));
    for (const node of returnForm()!.findAll((child) => child.type === "select" || child.type === "button")) assert.match(node.props.className, tall);
    const name = view.tags("label").find((node) => textOf(node).startsWith("Lawn shirt"))!;
    assert.match(name.props.className, /min-w-0/);
    assert.match(name.props.className, /break-words|\[overflow-wrap:anywhere\]/);
    await view.unmount();
  });
}
