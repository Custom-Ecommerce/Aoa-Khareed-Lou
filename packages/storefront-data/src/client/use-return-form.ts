"use client";

import { useCallback, useState } from "react";
import { RETURN_ORDER_NOT_FOUND, chosenReturnItems, returnFormLines, returnRefusal, returnWindowNote } from "../domain/return-form";
import type { ReturnFormLine } from "../domain/return-form";
import type { ReturnReasonCode } from "../transport/types";
import { useReturnRequest } from "./use-return-request";

/** The ref of a heading that replaces the pressed button: the keyboard and the screen reader are taken to it. */
export const focusWhenShown = (node: HTMLElement | null): void => node?.focus({ preventScroll: true });

/** The ref of the answer that replaces the long form: it is brought into view too, because the page just got much shorter. */
export const revealWhenShown = (node: HTMLElement | null): void => {
  focusWhenShown(node);
  node?.scrollIntoView({ block: "center" });
};

export interface UseReturnFormResult {
  /** The shopper pressed "Request a return". Nothing is asked from the store before that. */
  opened: boolean;
  open: () => void;
  /** Asking the store what can be returned. */
  checking: boolean;
  /** The request is on its way. */
  sending: boolean;
  /** The return number, once the store took the request. Show it instead of the form. */
  returnNumber: string | null;
  /** Something can be returned: show the form. */
  canReturn: boolean;
  windowNote: string;
  lines: ReturnFormLine[];
  setQuantity: (key: string, quantity: number) => void;
  reasonCode: ReturnReasonCode;
  setReasonCode: (reason: ReturnReasonCode) => void;
  note: string;
  setNote: (note: string) => void;
  /** Why this order cannot be returned (the store's rule, not a failure). */
  refusal: string | null;
  /** What went wrong with the last call. With the form open it belongs above the button. */
  problem: string | null;
  canSend: boolean;
  send: () => void;
}

/**
 * Sprint 17 (D-144, decision 22): the whole "Request a return" form of a delivered order: what is offered, what is chosen, whether it can be sent, and what to
 * say. A theme only draws it. The order number and the phone are the ones that found the order; they are the credential and live in React state only.
 * Give the component key={orderId}, so another order starts an empty form.
 */
export function useReturnForm({ orderId, phone }: { orderId: string; phone: string }): UseReturnFormResult {
  const { status, eligibility, created, message, load, submit } = useReturnRequest();
  const [opened, setOpened] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reasonCode, setReasonCode] = useState<ReturnReasonCode>("changed_mind");
  const [note, setNote] = useState("");

  const open = useCallback(() => {
    setOpened(true);
    void load(orderId, phone);
  }, [load, orderId, phone]);
  const setQuantity = useCallback((key: string, quantity: number) => setQuantities((previous) => ({ ...previous, [key]: quantity })), []);

  const items = chosenReturnItems(eligibility, quantities);
  const sending = status === "submitting";
  const canSend = items.length > 0 && !sending;

  return {
    opened,
    open,
    checking: status === "loading",
    sending,
    returnNumber: status === "done" ? (created?.returnNumber ?? null) : null,
    canReturn: eligibility?.eligible ?? false,
    windowNote: returnWindowNote(eligibility?.windowDays ?? 0),
    lines: returnFormLines(eligibility, quantities),
    setQuantity,
    reasonCode,
    setReasonCode,
    note,
    setNote,
    refusal: returnRefusal(eligibility),
    problem: status === "not_found" ? RETURN_ORDER_NOT_FOUND : message,
    canSend,
    send: () => {
      if (canSend) void submit({ orderId, phone, items, reasonCode, note: note.trim() === "" ? null : note.trim() });
    },
  };
}
