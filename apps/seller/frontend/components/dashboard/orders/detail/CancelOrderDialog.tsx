"use client";

// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import type { DashboardOrderDetail, OrderCancelResponse, OrderStockRestore } from "@markaz/contracts";
import { useState } from "react";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

// EP-02 OB-3: cancel. The suggested reasons match ORDER_CANCEL_REASON_OPTIONS in @markaz/contracts (the frontend imports
// contracts as types only); "Other" asks for the seller's own words. The request takes one reason string, 3 to 200 chars.
const CANCEL_REASONS = ["Customer asked to cancel", "Customer unreachable", "Out of stock", "Wrong or fake order"] as const;
const OTHER_REASON = "Other";
const CANCEL_REASON_MIN = 3;
const CANCEL_REASON_MAX = 200;

const itemName = (item: { productTitle: string; variantTitle: string }): string =>
  item.variantTitle && item.variantTitle !== "Default" ? `${item.productTitle} (${item.variantTitle})` : item.productTitle;

/**
 * The "Cancel order" button and its dialog. The dialog lists what will go back to stock: lines whose stock was taken at
 * placement (stockDeducted true), and for older orders (no flag) the lines that may go back if they track stock. Lines that
 * took nothing are not listed.
 */
export function CancelOrderDialog({
  order,
  disabled,
  onCancelled,
  onConflict,
}: {
  order: DashboardOrderDetail;
  disabled: boolean;
  onCancelled: (result: OrderStockRestore) => Promise<void>;
  onConflict: () => Promise<void>;
}) {
  const storeFetch = useStoreFetch();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string>(CANCEL_REASONS[0]);
  const [otherText, setOtherText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reason = choice === OTHER_REASON ? otherText.trim() : choice;
  const reasonValid = reason.length >= CANCEL_REASON_MIN && reason.length <= CANCEL_REASON_MAX;
  const returning = order.items.filter((item) => item.stockDeducted === true);
  const maybeReturning = order.items.filter((item) => item.stockDeducted === null);

  function openDialog(): void {
    setChoice(CANCEL_REASONS[0]);
    setOtherText("");
    setError(null);
    setOpen(true);
  }

  async function submit(): Promise<void> {
    if (!reasonValid) {
      setError(`Write a reason of ${CANCEL_REASON_MIN} to ${CANCEL_REASON_MAX} characters.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await storeFetch(`/api/dashboard/orders/${order.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as OrderCancelResponse | null;
        setOpen(false);
        await onCancelled(data?.stockRestore ?? { restored: [], skipped: [], failed: [] });
        return;
      }
      if (res.status === 409 || res.status === 422) {
        setOpen(false);
        await onConflict();
        return;
      }
      setError("Could not cancel the order. Check your connection and try again.");
    } catch {
      setError("Could not cancel the order. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (!next && !submitting ? setOpen(false) : undefined)}>
      <Button variant="destructive" className="h-11 w-full sm:w-auto" disabled={disabled || submitting} onClick={openDialog}>
        Cancel order
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel order {order.orderId}?</AlertDialogTitle>
          <AlertDialogDescription>A cancelled order cannot be reopened.</AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex min-w-0 flex-col gap-3 text-sm">
          <label className="flex flex-col gap-1">
            <span className="font-medium">Reason</span>
            <select
              value={choice}
              onChange={(event) => setChoice(event.target.value)}
              disabled={submitting}
              className="h-11 w-full rounded-md border border-input bg-transparent px-2 text-sm sm:h-9"
            >
              {[...CANCEL_REASONS, OTHER_REASON].map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          {choice === OTHER_REASON ? (
            <label className="flex flex-col gap-1">
              <span className="font-medium">Your reason</span>
              <Textarea
                value={otherText}
                onChange={(event) => setOtherText(event.target.value)}
                maxLength={CANCEL_REASON_MAX}
                disabled={submitting}
                required
                placeholder="Why is this order cancelled?"
              />
            </label>
          ) : null}

          {returning.length > 0 || maybeReturning.length > 0 ? (
            <div className="flex flex-col gap-1">
              <span className="font-medium">Stock</span>
              <ul className="flex flex-col gap-0.5 text-muted-foreground">
                {returning.map((item, i) => (
                  <li key={"r" + i} className="break-words">
                    {item.quantity} × {itemName(item)} will go back to stock
                  </li>
                ))}
                {maybeReturning.map((item, i) => (
                  <li key={"m" + i} className="break-words">
                    {item.quantity} × {itemName(item)} will go back to stock if it tracks quantity
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 w-full sm:h-9 sm:w-auto" disabled={submitting}>
            Keep order
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="h-11 w-full sm:h-9 sm:w-auto"
            disabled={submitting || !reasonValid}
            onClick={() => void submit()}
          >
            {submitting ? "Cancelling…" : "Cancel order"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
