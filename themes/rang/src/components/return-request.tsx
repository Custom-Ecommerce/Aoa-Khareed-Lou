"use client";

import { Check, ChevronDown } from "lucide-react";
import type { FormEvent } from "react";
import { RETURN_NOTE_MAX, RETURN_REASONS, useReturnForm } from "@markaz/storefront-data/client";
import type { ReturnReasonCode } from "@markaz/storefront-data";
import { cn } from "../lib/cn";
import { Button } from "../ui/button";
import { Field, FieldError, SelectField, fieldClass } from "../ui/field";

/* The pressed button goes away, so the keyboard and the screen reader are taken to what came instead. */
const takeFocus = (node: HTMLElement | null): void => node?.focus({ preventScroll: true });

/*
 * "Request a return" under the steps of a delivered order (Sprint 17, D-144, decision 22). What may be returned, the words and the calls are in useReturnForm,
 * one copy for every theme; this is only the look. Nothing is asked from the store until the shopper presses the button.
 */
export function ReturnRequest({ orderId, phone }: { orderId: string; phone: string }) {
  const form = useReturnForm({ orderId, phone });

  if (form.returnNumber) {
    return (
      <div role="status" className="mt-6 flex items-start gap-3 rounded-soft bg-surface p-4">
        <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
          <Check className="r-heavy size-5" strokeWidth={3} />
        </span>
        <div className="min-w-0">
          <h3 ref={takeFocus} tabIndex={-1} className="font-sans text-h4">
            Return requested
          </h3>
          <p className="text-small text-subtle">
            Your return number is <strong dir="ltr" className="text-foreground">{form.returnNumber}</strong>. The store will review it and contact you.
          </p>
        </div>
      </div>
    );
  }
  if (!form.opened) {
    return (
      <Button variant="outline" onClick={form.open} className="mt-6 w-full">
        Request a return
      </Button>
    );
  }
  return (
    <section aria-label="Request a return" className="mt-6 flex flex-col gap-4 border-t border-border pt-5">
      <h3 ref={takeFocus} tabIndex={-1} className="font-sans text-h4">
        Request a return
      </h3>
      {form.checking ? (
        <p role="status" className="text-small text-muted-foreground">
          Checking what can be returned
        </p>
      ) : null}
      {form.refusal ? (
        <p role="status" className="text-small text-subtle">
          {form.refusal}
        </p>
      ) : null}
      {form.problem && !form.canReturn ? (
        <div role="alert">
          <FieldError>{form.problem}</FieldError>
        </div>
      ) : null}
      {form.canReturn ? (
        <form
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            form.send();
          }}
          className="flex flex-col gap-5"
        >
          <p className="text-small text-subtle">{form.windowNote}</p>
          <ul className="border-t border-border">
            {form.lines.map((line) => {
              const id = "return-qty-" + line.key;
              return (
                <li key={line.key} className="flex items-center justify-between gap-4 border-b border-border py-3">
                  <label htmlFor={id} dir="auto" className="min-w-0 flex-1 text-small font-semibold [overflow-wrap:anywhere]">
                    {line.label}
                  </label>
                  <span className="relative block w-24 shrink-0">
                    <select id={id} value={line.quantity} onChange={(event) => form.setQuantity(line.key, Number(event.target.value))} className={cn(fieldClass, "appearance-none pe-9")}>
                      {line.choices.map((count) => (
                        <option key={count} value={count}>
                          {count}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  </span>
                </li>
              );
            })}
          </ul>
          <SelectField label="Reason" value={form.reasonCode} onChange={(event) => form.setReasonCode(event.target.value as ReturnReasonCode)}>
            {RETURN_REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </SelectField>
          <Field label="Note (optional)" multiline rows={3} maxLength={RETURN_NOTE_MAX} value={form.note} onChange={(event) => form.setNote(event.target.value)} />
          {form.problem ? (
            <div role="alert">
              <FieldError>{form.problem}</FieldError>
            </div>
          ) : null}
          <Button type="submit" loading={form.sending} disabled={!form.canSend} className="w-full">
            {form.sending ? "Sending" : "Send return request"}
          </Button>
        </form>
      ) : null}
    </section>
  );
}
