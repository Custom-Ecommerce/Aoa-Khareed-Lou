import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ApprovalActions } from "../../components/pos/ApprovalDialog";
import { RefundFields } from "../../components/pos/RefundFields";
import { RefundNoteSheet } from "../../components/pos/RefundNoteSheet";

/**
 * Sprint 17 (decision 18): draws the parts of the refund dialog and the refund receipt as HTML. The tests run with the react-server condition, where React
 * cannot draw, so pos-refund.test.ts starts this file in its own process and reads the JSON: { name: html }.
 */

const line = (id: string, title: string, sold: number, left: number) => ({ productId: id, variantId: `${id}v`, title, variantTitle: "Default", unitPrice: 1000, sold, left });
const refundable = {
  lines: [line("a", "Shirt", 3, 2), line("b", "Mug", 1, 0)],
  subtotal: 4000, discount: 0, taxAmount: 0, taxMode: null, total: 4000, refunded: 2000, earlierBase: 2000,
};
const form = { quantities: { "a|av": 1 }, reason: "changed_mind" as const, method: "cash" as const, restock: true };
const receipt = {
  receiptNumber: "POS-TILL1-000007", orderId: "ORD-1", saleId: "s1", storeName: "Rang Bazaar", header: "Liberty Market", footer: "Thank you!", register: "Till 1", cashierName: "Ayesha",
  issuedAt: "2026-12-26T06:00:00.000Z", lines: [], subtotal: 3000, discount: 100, taxLabel: "GST", taxMode: "exclusive" as const, taxRatePercent: 17, taxAmount: 493, total: 3393,
  payments: [], paid: 3393, change: 0, customerPhone: null, voided: false, refunded: 1131,
};
const note = {
  id: "r1", number: "RET-7KQ4M2XA", issuedAt: "2026-12-26T07:00:00.000Z", lines: [{ title: "Shirt", variantTitle: "Red", sku: null, qty: 1, unitPrice: 1000, lineTotal: 1000 }],
  itemsTotal: 1000, discount: 33, taxAmount: 164, amount: 1131, method: "cash" as const, reason: "damaged" as const,
};
const noop = () => {};
const h = React.createElement;
// tsx compiles the JSX of the components to React.createElement (the tsconfig keeps JSX for Next).
(globalThis as { React?: unknown }).React = React;
const fields = (locked: boolean) => renderToStaticMarkup(h(RefundFields, { refundable, form, locked, onChange: noop }));
const actions = (props: { busy: boolean; disabled: boolean }) => renderToStaticMarkup(h(ApprovalActions, { ...props, label: "Refund Rs. 1,000", onCancel: noop }));

console.log(
  JSON.stringify({
    fields: fields(false),
    fieldsLocked: fields(true),
    actions: actions({ busy: false, disabled: false }),
    actionsBusy: actions({ busy: true, disabled: false }),
    actionsBlocked: actions({ busy: false, disabled: true }),
    note80: renderToStaticMarkup(h(RefundNoteSheet, { receipt, note, paper: "80mm" })),
    noteA4: renderToStaticMarkup(h(RefundNoteSheet, { receipt, note, paper: "a4" })),
  }),
);
