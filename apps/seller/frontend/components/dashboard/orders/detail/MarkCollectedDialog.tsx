"use client";

// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import type { DashboardOrderDetail } from "@markaz/contracts";
import { useState } from "react";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { formatRs as money } from "@/lib/format";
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

/** "Mark COD collected": asks first, showing the amount. The server checks the amount against the order total. */
export function MarkCollectedDialog({
  order,
  onDone,
  onConflict,
}: {
  order: DashboardOrderDetail;
  onDone: () => Promise<void>;
  onConflict: () => Promise<void>;
}) {
  const storeFetch = useStoreFetch();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(): Promise<void> {
    setSubmitting(true);
    setError(null);
    try {
      const res = await storeFetch(`/api/dashboard/orders/${order.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The amount the seller just confirmed. A free order has nothing to send: amount must be above 0.
        body: JSON.stringify(order.total > 0 ? { amount: order.total } : {}),
      });
      if (res.ok) {
        setOpen(false);
        await onDone();
        return;
      }
      if (res.status === 409 || res.status === 422) {
        setOpen(false);
        await onConflict();
        return;
      }
      setError("Could not save this. Check your connection and try again.");
    } catch {
      setError("Could not save this. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (!next && !submitting ? setOpen(false) : undefined)}>
      <Button
        variant="clay"
        className="h-11 w-full sm:h-9 sm:w-auto"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Mark COD collected
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Collected {money(order.total)} in cash from the customer?</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 w-full sm:h-9 sm:w-auto" disabled={submitting}>
            Not yet
          </AlertDialogCancel>
          <AlertDialogAction className="h-11 w-full sm:h-9 sm:w-auto" disabled={submitting} onClick={() => void submit()}>
            {submitting ? "Saving…" : "Yes, collected"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
