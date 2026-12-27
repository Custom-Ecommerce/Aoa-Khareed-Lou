import { POS_REFUND_METHOD_LABELS, POS_REFUND_REASON_LABELS, type ManagerApproval, type PosRefundMethod, type PosRefundReason, type PosRefundRequest, type PosRefundable, type PosRefundableLine, type PosSaleView } from "@markaz/contracts/pos";
import type { ApiAnswer } from "./pos-api";

/**
 * Sprint 17 (decision 18): a refund at the counter. Pure rules of the form, and the sender that makes one press one refund. The server works out the amount
 * and checks everything again; the number on the screen comes from the same function (posRefundAmount in the contracts).
 */

/** The body without the approval: the part that is kept on this device. Never a PIN. */
export type RefundBody = Omit<PosRefundRequest, "approval">;

export interface RefundForm {
  /** How many of each line, by refundLineKey. */
  quantities: Record<string, number>;
  reason: PosRefundReason;
  method: PosRefundMethod;
  restock: boolean;
}

export const REFUND_METHODS = Object.keys(POS_REFUND_METHOD_LABELS) as PosRefundMethod[];
export const REFUND_REASONS = Object.keys(POS_REFUND_REASON_LABELS) as PosRefundReason[];

export const refundLineKey = (line: { productId: string; variantId: string }): string => `${line.productId}|${line.variantId}`;

export const emptyRefundForm = (): RefundForm => ({ quantities: {}, reason: "changed_mind", method: "cash", restock: true });

export const setRefundQty = (form: RefundForm, line: PosRefundableLine, quantity: number): RefundForm => ({
  ...form,
  quantities: { ...form.quantities, [refundLineKey(line)]: Math.min(line.left, Math.max(0, Math.round(quantity))) },
});

export const everythingLeft = (form: RefundForm, sale: PosRefundable): RefundForm => sale.lines.reduce((next, line) => setRefundQty(next, line, line.left), form);

/** A damaged item is not sold again unless the cashier says so; the other reasons put it back on the shelf. */
export const setRefundReason = (form: RefundForm, reason: PosRefundReason): RefundForm => ({ ...form, reason, restock: reason !== "damaged" });

export function refundBody(sale: PosRefundable, form: RefundForm): RefundBody {
  const items = sale.lines
    .map((line) => ({ productId: line.productId, variantId: line.variantId, quantity: Math.min(line.left, form.quantities[refundLineKey(line)] ?? 0), restock: form.restock }))
    .filter((item) => item.quantity > 0);
  return { items, method: form.method, reason: form.reason };
}

/** A sale that still stands can be refunded, on any day. Void has its own, narrower rule (canVoid). The server checks the same again. */
export const canRefund = (sale: Pick<PosSaleView, "voidedAt" | "status">): boolean => sale.voidedAt === null && sale.status === "delivered";

export function refundBlockedReason(input: { online: boolean; busy: boolean; refundable: PosRefundable | null; form: RefundForm }): string | null {
  if (!input.online) return "No internet connection. Refund when the connection is back.";
  if (input.busy) return "Saving the refund…";
  if (!input.refundable) return "Nothing is left to refund on this sale.";
  if (refundBody(input.refundable, input.form).items.length === 0) return "Choose what comes back.";
  return null;
}

// ------------------------------------------------------------------------------------------------------------- sent once

/** A refund that was sent: its key and body. Kept on this device until it is answered. */
export interface RefundAttempt {
  key: string;
  body: RefundBody;
}

/** One per sale: a refund without an answer waits for the next time this sale is refunded, also after a reload. */
export const refundStorageKey = (storeId: string, saleId: string): string => `markaz.pos.refund.${storeId}.${saleId}`;

const withoutApproval = (body: RefundBody): RefundBody => ({ items: body.items, method: body.method, reason: body.reason });

export const newRefundAttempt = (body: RefundBody, random: () => string = () => crypto.randomUUID()): RefundAttempt => ({ key: `pos-refund-${random()}`, body: withoutApproval(body) });

export const serializeRefundAttempt = (attempt: RefundAttempt): string => JSON.stringify({ v: 1, key: attempt.key, body: withoutApproval(attempt.body) });

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads a kept refund back; anything broken is no refund. */
export function parseRefundAttempt(text: string | null): RefundAttempt | null {
  if (!text) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || raw.v !== 1 || typeof raw.key !== "string" || raw.key.length < 8 || !isRecord(raw.body)) return null;
  const { items, method, reason } = raw.body;
  if (!Array.isArray(items) || items.length === 0 || !REFUND_METHODS.includes(method as PosRefundMethod) || !REFUND_REASONS.includes(reason as PosRefundReason)) return null;
  const good = items.every((item) => isRecord(item) && typeof item.productId === "string" && typeof item.variantId === "string" && Number.isInteger(item.quantity) && typeof item.restock === "boolean");
  return good ? { key: raw.key, body: { items, method, reason } as RefundBody } : null;
}

/** The form of a refund that waits for its answer, to show what was sent. */
export const formOfAttempt = ({ body }: RefundAttempt): RefundForm => ({
  quantities: Object.fromEntries(body.items.map((item) => [refundLineKey(item), item.quantity])),
  reason: body.reason,
  method: body.method,
  restock: body.items.every((item) => item.restock),
});

/** done: recorded (now, or by the first try). unknown: no answer, it may be recorded. pin: ask again. refused: nothing was recorded. */
export type RefundOutcome<T> = { kind: "done"; data: T } | { kind: "unknown" | "pin" | "refused"; status: number; code: string | null; message: string | null };

const PIN_CODES = new Set(["PIN_INVALID", "PIN_LOCKED", "PIN_NOT_SET"]);

/**
 * Sends a refund. A press while one is on its way does nothing (null). A refund that got no answer goes again exactly as it was, with its own key, so the
 * server answers the first one instead of giving the money back twice; only an answer frees the form for another refund.
 */
export function createRefundSender<T>(io: {
  read: () => string | null;
  write: (text: string | null) => void;
  post: (body: PosRefundRequest, key: string) => Promise<ApiAnswer<T>>;
}): { send: (body: RefundBody, approval: ManagerApproval) => Promise<RefundOutcome<T> | null> } {
  let sending = false;
  return {
    async send(body, approval) {
      if (sending) return null;
      sending = true;
      try {
        const attempt = parseRefundAttempt(io.read()) ?? newRefundAttempt(body);
        io.write(serializeRefundAttempt(attempt));
        const answer = await io.post({ ...attempt.body, approval }, attempt.key);
        if (!answer.ok && (answer.status === 0 || answer.status >= 500)) return { kind: "unknown", status: answer.status, code: null, message: null };
        io.write(null);
        if (answer.ok) return { kind: "done", data: answer.data as T };
        return { kind: PIN_CODES.has(answer.code ?? "") ? "pin" : "refused", status: answer.status, code: answer.code, message: answer.message };
      } finally {
        sending = false;
      }
    },
  };
}

export function refundErrorText(status: number, code: string | null, message: string | null): string {
  if (status === 0 || status >= 500) return "No answer came, so the refund may be saved already. Enter the PIN and press Refund again: the same refund is checked, never made twice.";
  if (code === "PIN_INVALID") return "That PIN is not right.";
  if (code === "PIN_LOCKED") return message ?? "Too many wrong PINs. Try again later.";
  if (code === "PIN_NOT_SET") return "This manager has not set a PIN yet.";
  if (code === "SHIFT_NOT_OPEN") return "Your shift is not open. Open a shift to give cash back.";
  if (code === "POS_SALE_CHANGED") return "This sale changed at the same time. Check what is left and try again.";
  return message ?? "The refund could not be saved. Please try again.";
}
