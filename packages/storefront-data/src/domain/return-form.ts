import type { ReturnIneligibleReasonValue, ReturnReasonCode, StorefrontReturnEligibility, StorefrontReturnableLine, SubmitReturnInput } from "../transport/types";

/*
 * Sprint 17 (D-144, decision 22): the words and the rules of "Request a return", one copy for every theme. The store decides what may be returned (its answer
 * is the eligibility); here it is only offered, never more than the store said.
 */
export const RETURN_REASONS: ReadonlyArray<{ value: ReturnReasonCode; label: string }> = [
  { value: "damaged", label: "Damaged or defective" },
  { value: "wrong_item", label: "Wrong item received" },
  { value: "changed_mind", label: "Changed my mind" },
  { value: "other", label: "Other reason" },
];

/** The longest note the store takes. */
export const RETURN_NOTE_MAX = 300;

const INELIGIBLE: Readonly<Record<ReturnIneligibleReasonValue, string>> = {
  not_delivered: "This order has not been delivered yet.",
  window_closed: "The return period for this order has ended.",
  returns_off: "This store does not take returns.",
  card_order: "Returns of card orders are not available yet. Please contact the store.",
  nothing_left: "Every item of this order has already been returned or asked for.",
};

export const RETURN_ORDER_NOT_FOUND = "We could not find this order. Please check the order number and phone.";

/** Why nothing can be returned, or null when something can. */
export function returnRefusal(eligibility: StorefrontReturnEligibility | null): string | null {
  if (eligibility === null || eligibility.eligible) return null;
  return INELIGIBLE[eligibility.reason ?? "nothing_left"];
}

export function returnWindowNote(windowDays: number): string {
  return "You can return items for " + windowDays + (windowDays === 1 ? " day" : " days") + " after delivery. Choose how many of each item.";
}

/** One item of the order the shopper can choose a quantity of. */
export interface ReturnFormLine {
  key: string;
  label: string;
  quantity: number;
  /** 0 up to what can still be returned. */
  choices: number[];
}

export type ReturnQuantities = Readonly<Record<string, number>>;

export const returnLineKeyOf = (line: { productId: string; variantId: string }): string => line.productId + "|" + line.variantId;

/** A whole number from 0 to what can still be returned. */
function allowed(quantity: number | undefined, line: StorefrontReturnableLine): number {
  return quantity !== undefined && Number.isInteger(quantity) ? Math.min(Math.max(quantity, 0), line.returnableQuantity) : 0;
}

const offered = (eligibility: StorefrontReturnEligibility | null): StorefrontReturnableLine[] => (eligibility?.eligible ? eligibility.lines.filter((line) => line.returnableQuantity > 0) : []);

export function returnFormLines(eligibility: StorefrontReturnEligibility | null, quantities: ReturnQuantities): ReturnFormLine[] {
  return offered(eligibility).map((line) => ({
    key: returnLineKeyOf(line),
    label: line.productTitle + (line.variantTitle && line.variantTitle !== "Default" ? " (" + line.variantTitle + ")" : ""),
    quantity: allowed(quantities[returnLineKeyOf(line)], line),
    choices: Array.from({ length: line.returnableQuantity + 1 }, (_, count) => count),
  }));
}

/** The chosen items as the store wants them; empty when nothing is chosen. */
export function chosenReturnItems(eligibility: StorefrontReturnEligibility | null, quantities: ReturnQuantities): SubmitReturnInput["items"] {
  return offered(eligibility)
    .map((line) => ({ productId: line.productId, variantId: line.variantId, quantity: allowed(quantities[returnLineKeyOf(line)], line) }))
    .filter((item) => item.quantity > 0);
}

/** BUG-S17-005: the store's 400 starts with the field's name in the data ("note: note cannot ..."). The shopper reads the sentence only. */
export function plainRefusal(message: string): string {
  const sentence = message.replace(/^[a-z][\w.]*: /i, "");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
