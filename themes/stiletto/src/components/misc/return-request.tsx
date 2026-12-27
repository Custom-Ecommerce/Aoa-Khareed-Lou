"use client";

import { RETURN_NOTE_MAX, RETURN_REASONS, useReturnForm } from "@markaz/storefront-data/client";
import type { ReturnReasonCode } from "@markaz/storefront-data";

/*
 * Sprint 5 EP-13.US01.T04 (D-107, D-108): "Request a return" on the tracking page of a DELIVERED order. The Stiletto tracking answer has no
 * items (it is the parcel's journey only), so this asks the eligibility call for the returnable lines instead of widening that answer. The
 * order number and the phone are the ones that found the order: they are the credential and are kept in React state only.
 * Sprint 17 (decision 22): the rules, the words and the calls are in useReturnForm, shared with Milli, Rang and Noor. This file is the look.
 */
export function ReturnRequest({ orderId, phone }: { orderId: string; phone: string }) {
  const form = useReturnForm({ orderId, phone });

  if (form.returnNumber) {
    return (
      <section className="mt-5 rounded-xl border border-(--st-emerald-200) bg-(--st-emerald-50) p-4 text-xs text-(--st-emerald-900)" role="status">
        <p className="font-bold uppercase tracking-wider">Return requested</p>
        <p className="mt-1">
          Your return number is <span className="font-mono font-bold">{form.returnNumber}</span>. The store will review it and contact you.
        </p>
      </section>
    );
  }

  if (!form.opened) {
    return (
      <div className="mt-5">
        <button
          type="button"
          onClick={form.open}
          className="h-11 w-full rounded-lg border border-(--ink-solid) bg-(--panel) text-xs font-bold uppercase tracking-widest text-(--ink-solid) hover:bg-(--st-gray-100)"
        >
          Request a return
        </button>
      </div>
    );
  }

  return (
    <section className="mt-5 rounded-xl border border-(--st-gray-200) p-4 text-xs" aria-label="Request a return">
      <h3 className="text-sm font-bold uppercase tracking-wider text-(--st-gray-800)">Request a return</h3>
      {form.checking ? <p className="mt-2 text-(--st-gray-500)">Checking what can be returned...</p> : null}
      {form.problem && !form.canReturn ? <p className="mt-2 text-(--st-rose-700)">{form.problem}</p> : null}
      {form.refusal ? <p className="mt-2 text-(--st-gray-700)">{form.refusal}</p> : null}

      {form.canReturn ? (
        <form
          className="mt-3 flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            form.send();
          }}
        >
          <p className="text-(--st-gray-600)">{form.windowNote}</p>
          <ul className="flex flex-col gap-2">
            {form.lines.map((line) => {
              const id = "return-qty-" + line.key;
              return (
                <li key={line.key} className="flex items-center justify-between gap-3">
                  <label htmlFor={id} className="min-w-0 flex-1 break-words font-medium text-(--st-gray-800)">
                    {line.label}
                  </label>
                  <select
                    id={id}
                    className="h-11 rounded-lg border border-(--form-border) bg-(--panel) px-2"
                    value={line.quantity}
                    onChange={(event) => form.setQuantity(line.key, Number(event.target.value))}
                  >
                    {line.choices.map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>
          <label className="flex flex-col gap-1">
            <span className="font-bold uppercase tracking-wider text-(--st-gray-800)">Reason</span>
            <select className="h-11 rounded-lg border border-(--form-border) bg-(--panel) px-2" value={form.reasonCode} onChange={(event) => form.setReasonCode(event.target.value as ReturnReasonCode)}>
              {RETURN_REASONS.map((reason) => (
                <option key={reason.value} value={reason.value}>
                  {reason.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold uppercase tracking-wider text-(--st-gray-800)">Note (optional)</span>
            <textarea className="rounded-lg border border-(--form-border) p-2" rows={3} maxLength={RETURN_NOTE_MAX} value={form.note} onChange={(event) => form.setNote(event.target.value)} />
          </label>
          {form.problem ? (
            <p role="alert" className="text-(--st-rose-700)">
              {form.problem}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={!form.canSend}
            className="h-11 w-full rounded-lg bg-(--cta-strong) text-xs font-bold uppercase tracking-widest text-(--cta-strong-foreground) disabled:opacity-50"
          >
            {form.sending ? "Sending..." : "Send return request"}
          </button>
        </form>
      ) : null}
    </section>
  );
}
