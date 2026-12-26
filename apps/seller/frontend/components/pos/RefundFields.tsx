import { Minus, Plus } from "lucide-react";
import { POS_REFUND_METHOD_LABELS, POS_REFUND_REASON_LABELS, type PosRefundMethod, type PosRefundReason, type PosRefundable } from "@markaz/contracts/pos";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatRs } from "@/lib/format";
import { REFUND_METHODS, REFUND_REASONS, everythingLeft, refundLineKey, setRefundQty, setRefundReason, type RefundForm } from "@/lib/pos-refund";

const SELECT = "h-12 w-full rounded-lg border bg-background px-3 text-base disabled:opacity-60";

/** Sprint 17 (decision 18): what comes back, why, and how the money goes back. locked: a refund is being sent, or waits for its answer. */
export function RefundFields({ refundable, form, locked, onChange }: { refundable: PosRefundable; form: RefundForm; locked: boolean; onChange: (form: RefundForm) => void }) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">What comes back</p>
        <Button type="button" variant="outline" className="h-12 px-4" disabled={locked} onClick={() => onChange(everythingLeft(form, refundable))}>
          Everything
        </Button>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border px-3">
        {refundable.lines.map((line) => {
          const quantity = form.quantities[refundLineKey(line)] ?? 0;
          const name = line.variantTitle && line.variantTitle !== "Default" ? `${line.title} (${line.variantTitle})` : line.title;
          return (
            <li key={refundLineKey(line)} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p dir="auto">{name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatRs(line.unitPrice)}, {line.left > 0 ? `${line.left} of ${line.sold} left` : "already refunded"}
                </p>
              </div>
              {line.left > 0 ? (
                <div className="flex shrink-0 items-center gap-1">
                  <Button type="button" variant="outline" size="icon" className="size-12" aria-label={`One less ${name}`} disabled={locked || quantity <= 0} onClick={() => onChange(setRefundQty(form, line, quantity - 1))}>
                    <Minus aria-hidden="true" />
                  </Button>
                  <span className="w-9 text-center text-base font-semibold tabular-nums" aria-live="polite" aria-label={`${quantity} ${name}`}>
                    {quantity}
                  </span>
                  <Button type="button" variant="outline" size="icon" className="size-12" aria-label={`One more ${name}`} disabled={locked || quantity >= line.left} onClick={() => onChange(setRefundQty(form, line, quantity + 1))}>
                    <Plus aria-hidden="true" />
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="refund-reason">Reason</Label>
          <select id="refund-reason" className={SELECT} value={form.reason} disabled={locked} onChange={(event) => onChange(setRefundReason(form, event.target.value as PosRefundReason))}>
            {REFUND_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {POS_REFUND_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="refund-method">Money goes back by</Label>
          <select id="refund-method" className={SELECT} value={form.method} disabled={locked} onChange={(event) => onChange({ ...form, method: event.target.value as PosRefundMethod })}>
            {REFUND_METHODS.map((method) => (
              <option key={method} value={method}>
                {POS_REFUND_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex min-h-12 items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0" checked={form.restock} disabled={locked} onChange={(event) => onChange({ ...form, restock: event.target.checked })} />
        <span>Put the items back in stock</span>
      </label>
    </>
  );
}
