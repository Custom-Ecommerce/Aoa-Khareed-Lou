import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { PosRefundable, PosRefundNote, PosReceipt } from "@markaz/contracts/pos";
import { canVoid } from "../lib/pos-shift-view";
import { refundNoteRows } from "../lib/pos-receipt-view";
import {
  canRefund,
  createRefundSender,
  emptyRefundForm,
  everythingLeft,
  formOfAttempt,
  newRefundAttempt,
  parseRefundAttempt,
  refundBlockedReason,
  refundBody,
  refundErrorText,
  refundStorageKey,
  serializeRefundAttempt,
  setRefundQty,
  setRefundReason,
  type RefundAttempt,
} from "../lib/pos-refund";

// Sprint 17 (decision 18): the refund at the counter: what is sent, that it is sent once, and what the cashier sees.

const read = (path: string) => readFileSync(join(process.cwd(), ...path.split("/")), "utf8").replace(/\r\n/g, "\n");
const refundable: PosRefundable = {
  lines: [
    { productId: "a", variantId: "av", title: "Shirt", variantTitle: "Red", unitPrice: 1000, sold: 3, left: 2 },
    { productId: "b", variantId: "bv", title: "Mug", variantTitle: null, unitPrice: 450, sold: 1, left: 1 },
    { productId: "c", variantId: "cv", title: "Cap", variantTitle: null, unitPrice: 300, sold: 1, left: 0 },
  ],
  subtotal: 3750, discount: 0, taxAmount: 0, taxMode: null, total: 3750, refunded: 1300, earlierBase: 1300,
};
const approval = { approverId: "m1", pin: "4829" };

test("Refund stands next to Void: also for a sale of another day or one partly refunded; not when it is voided or fully refunded", () => {
  const sale = { createdAt: "2026-12-05T06:00:00.000Z", voidedAt: null, refunded: 0, status: "delivered" };
  const partly = { ...sale, refunded: 500 };
  assert.equal(canRefund(sale), true);
  assert.equal(canRefund(partly), true);
  assert.equal(canVoid(partly, "2026-12-05"), false, "Void keeps its own rule");
  assert.equal(canRefund({ ...sale, status: "returned" }), false);
  assert.equal(canRefund({ ...sale, status: "cancelled", voidedAt: "2026-12-05T07:00:00.000Z" }), false);
});

test("the form starts with nothing chosen, cash and back in stock; quantities stay between 0 and what is left; a damaged item is not put back", () => {
  let form = emptyRefundForm();
  assert.deepEqual([form.method, form.restock, form.reason], ["cash", true, "changed_mind"]);
  assert.match(refundBlockedReason({ online: true, busy: false, refundable, form }) ?? "", /Choose/);
  form = setRefundQty(form, refundable.lines[0]!, 9);
  form = setRefundQty(form, refundable.lines[2]!, 1);
  assert.deepEqual(refundBody(refundable, form), { items: [{ productId: "a", variantId: "av", quantity: 2, restock: true }], method: "cash", reason: "changed_mind" });
  form = setRefundQty(form, refundable.lines[0]!, -1);
  assert.deepEqual(refundBody(refundable, form).items, []);
  form = setRefundReason(everythingLeft(form, refundable), "damaged");
  assert.deepEqual(refundBody(refundable, form).items, [{ productId: "a", variantId: "av", quantity: 2, restock: false }, { productId: "b", variantId: "bv", quantity: 1, restock: false }]);
  assert.equal(refundBlockedReason({ online: true, busy: false, refundable, form }), null);
  assert.ok(refundBlockedReason({ online: true, busy: true, refundable, form }), "while it is sent");
  assert.match(refundBlockedReason({ online: false, busy: false, refundable, form }) ?? "", /connection/);
  assert.match(refundBlockedReason({ online: true, busy: false, refundable: null, form }) ?? "", /Nothing is left/);
});

test("a sent refund is kept with its key for a reload, never with the PIN; anything broken is ignored", () => {
  const body = refundBody(refundable, everythingLeft(emptyRefundForm(), refundable));
  const first = newRefundAttempt(body);
  assert.notEqual(newRefundAttempt(body).key, first.key);
  assert.match(first.key, /^[A-Za-z0-9_-]{8,128}$/, "the proxy forwards it");
  const text = serializeRefundAttempt({ key: first.key, body: { ...first.body, approval } as RefundAttempt["body"] });
  // The random key is left out of the search: it can hold the four digits by chance (BUG-S17-003).
  assert.ok(text.includes(first.key));
  assert.doesNotMatch(text.replace(first.key, ""), /4829|approval/);
  assert.deepEqual(parseRefundAttempt(text), first);
  assert.deepEqual(refundBody(refundable, formOfAttempt(first)), body, "the dialog shows the same refund again");
  for (const bad of [null, "", "{", "[]", '{"v":1}', '{"v":1,"key":"abcdefgh","body":{"items":[]}}', '{"v":2,"key":"abcdefgh","body":{}}']) assert.equal(parseRefundAttempt(bad), null);
  assert.notEqual(refundStorageKey("s1", "x"), refundStorageKey("s1", "y"));
});

/** A sender over a fake network and a fake storage. */
function world(answers: Array<() => Promise<{ status: number; code?: string; data?: unknown }>>) {
  const sent: Array<{ key: string; body: unknown }> = [];
  let kept: string | null = null;
  const sender = createRefundSender({
    read: () => kept,
    write: (text) => (kept = text),
    post: async (body, key) => {
      sent.push({ key, body });
      const { status, code = null, data = null } = await answers.shift()!();
      return { ok: status >= 200 && status < 300, status, code, message: null, field: null, data: data as never };
    },
  });
  return { sender, sent, kept: () => kept };
}
const body = refundBody(refundable, everythingLeft(emptyRefundForm(), refundable));

test("a double click sends ONE refund: the second press does nothing while the first is on its way", async () => {
  let answer: () => void = () => {};
  const { sender, sent, kept } = world([() => new Promise((resolve) => (answer = () => resolve({ status: 201, data: { amount: 2450 } })))]);
  const first = sender.send(body, approval);
  assert.equal(await sender.send(body, approval), null);
  assert.equal(sent.length, 1);
  answer();
  assert.equal((await first)!.kind, "done");
  assert.equal(kept(), null, "an answered refund is forgotten");
});

test("a lost answer or a server error: the same refund goes again with the same key, also when the form was changed; a refusal starts a new one", async () => {
  const { sender, sent, kept } = world([async () => ({ status: 0 }), async () => ({ status: 503 }), async () => ({ status: 200, data: { amount: 2450 } }), async () => ({ status: 409, code: "POS_SALE_CHANGED" }), async () => ({ status: 201 })]);
  assert.equal((await sender.send(body, approval))!.kind, "unknown");
  assert.ok(kept(), "kept for a reload");
  assert.doesNotMatch(kept()!, /4829/);
  assert.equal((await sender.send({ ...body, method: "bank" }, approval))!.kind, "unknown");
  assert.equal((await sender.send(body, approval))!.kind, "done");
  assert.deepEqual([sent[1]!.key, sent[2]!.key], [sent[0]!.key, sent[0]!.key]);
  assert.deepEqual(sent[1]!.body, { ...body, approval }, "the kept refund, not the changed form");
  assert.equal((await sender.send(body, approval))!.kind, "refused");
  assert.equal((await sender.send(body, approval))!.kind, "done");
  assert.notEqual(sent[3]!.key, sent[0]!.key, "a new refund, a new key");
});

test("a wrong or locked PIN asks again and records nothing", async () => {
  const { sender, kept } = world([async () => ({ status: 403, code: "PIN_INVALID" }), async () => ({ status: 429, code: "PIN_LOCKED" })]);
  assert.equal((await sender.send(body, approval))!.kind, "pin");
  assert.equal((await sender.send(body, approval))!.kind, "pin");
  assert.equal(kept(), null);
  assert.equal(refundErrorText(403, "PIN_INVALID", null), "That PIN is not right.");
  assert.match(refundErrorText(0, null, null), /never made twice/);
  assert.match(refundErrorText(503, null, null), /never made twice/);
  assert.match(refundErrorText(409, "SHIFT_NOT_OPEN", null), /shift/);
  assert.equal(refundErrorText(422, "POS_REFUND_INVALID", "At most 1 of this item can still be refunded."), "At most 1 of this item can still be refunded.");
});

// ------------------------------------------------------------------------------------------------------------ what is drawn

/** Drawn once, in its own process (see the file). */
let drawn: Promise<Record<string, string>> | null = null;
const draw = () =>
  (drawn ??= promisify(execFile)(process.execPath, ["--import", "tsx", "test/support/render-refund.tsx"], { cwd: process.cwd(), env: { ...process.env, NODE_OPTIONS: "" } }).then(
    ({ stdout }) => JSON.parse(stdout) as Record<string, string>,
  ));
const buttons = (text: string) => text.match(/<button[^>]*>/g) ?? [];

test("the dialog: the confirm and Cancel buttons are disabled while the refund is sent, and so are the quantities, the reason and the method", async () => {
  const html = await draw();
  assert.equal(buttons(html.actions!).filter((b) => / disabled=""/.test(b)).length, 0);
  assert.equal(buttons(html.actionsBusy!).filter((b) => / disabled=""/.test(b)).length, 2, "nobody can send twice or close it half way");
  assert.deepEqual(buttons(html.actionsBlocked!).map((b) => / disabled=""/.test(b)), [false, true], "nothing chosen or no PIN: only Cancel works");
  assert.match(html.actions!, /Refund Rs\. 1,000/);
  const controls = (text: string) => text.match(/<(button|select|input)[^>]*>/g) ?? [];
  assert.ok(controls(html.fieldsLocked!).length >= 6);
  assert.ok(controls(html.fieldsLocked!).every((c) => / disabled=""/.test(c)));
  assert.match(html.fields!, /2 of 3 left/);
  assert.match(html.fields!, /already refunded/i);
  assert.match(html.fields!, /aria-label="One more Shirt"/);
});

test("the refund receipt: its own number, the sale's number, the items, the discount and tax shares, how the money went back; 80 mm and A4", async () => {
  const html = await draw();
  for (const [name, paper] of [["note80", "80mm"], ["noteA4", "a4"]] as const) {
    const sheet = html[name]!;
    assert.match(sheet, new RegExp(`class="pr-sheet pr-${paper}"`));
    for (const text of ["REFUND", "RET-7KQ4M2XA", "POS-TILL1-000007", "Shirt (Red)", "Rs. 1,131", "GST 17%", "Rang Bazaar", "Damaged"]) assert.ok(sheet.includes(text), text);
  }
  const note = { itemsTotal: 1000, discount: 33, taxAmount: 164, amount: 1131, method: "cash" } as PosRefundNote;
  const receipt = { taxLabel: "GST", taxRatePercent: 17, taxMode: "exclusive" } as PosReceipt;
  assert.deepEqual(refundNoteRows(receipt, note).map((r) => [r.label, r.amount]), [["Items", "Rs. 1,000"], ["Discount taken back", "-Rs. 33"], ["GST 17%", "Rs. 164"], ["Refunded, Cash", "Rs. 1,131"]]);
  assert.match(refundNoteRows({ ...receipt, taxMode: "inclusive" }, note)[2]!.label, /included/);
  assert.deepEqual(refundNoteRows({ ...receipt, taxLabel: null }, { ...note, discount: 0, taxAmount: 0 }).map((r) => r.label), ["Items", "Refunded, Cash"]);
});

test("the wiring: the button in Recent sales, the search by receipt number, the forwarded key, and the refund receipt on the receipt page", () => {
  const sheet = read("components/pos/RecentSalesSheet.tsx");
  assert.match(sheet, /canRefund\(sale\)/);
  assert.match(sheet, /\?receipt=\$\{encodeURIComponent\(/);
  assert.match(read("app/api/proxy/stores/[id]/pos/sales/[saleId]/refunds/route.ts"), /proxyStorePostOnce\(/);
  assert.match(read("lib/store-proxy.ts"), /export function proxyStorePostOnce[\s\S]*?forwardedIdempotencyKey\(req\.headers\.get\("idempotency-key"\)\)/);
  const dialog = read("components/pos/RefundDialog.tsx");
  assert.match(dialog, /"Idempotency-Key": key/);
  assert.match(read("app/(dashboard)/s/[storeId]/pos/receipts/[saleId]/page.tsx"), /search\.get\("refund"\)/);
});
