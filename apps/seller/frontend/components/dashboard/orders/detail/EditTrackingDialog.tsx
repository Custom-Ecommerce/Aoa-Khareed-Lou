"use client";

// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import type { DashboardOrderDetail } from "@markaz/contracts";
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
import { CourierFields } from "./CourierFields";
import { checkCourierForm, courierFormFrom, courierOf, readFieldError, type CourierFormValues, type FieldErrors } from "./courier-form";

/** "Edit tracking" on a dispatched order (OB-4). Sends only what changed; clearing the link sends null. */
export function EditTrackingDialog({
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
  const [values, setValues] = useState<CourierFormValues>(() => courierFormFrom(order));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function openDialog(): void {
    setValues(courierFormFrom(order));
    setErrors({});
    setFailure(null);
    setOpen(true);
  }

  async function submit(): Promise<void> {
    const found = checkCourierForm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const changes: Record<string, string | null> = {};
    const courier = courierOf(values);
    const tracking = values.trackingNumber.trim();
    const url = values.trackingUrl.trim();
    if (courier !== (order.courier ?? "")) changes.courier = courier;
    if (tracking !== (order.trackingNumber ?? "")) changes.trackingNumber = tracking;
    if (url !== (order.trackingUrl ?? "")) changes.trackingUrl = url === "" ? null : url;
    if (Object.keys(changes).length === 0) {
      setOpen(false);
      return;
    }

    setSubmitting(true);
    setFailure(null);
    try {
      const res = await storeFetch(`/api/dashboard/orders/${order.id}/tracking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      if (res.ok) {
        setOpen(false);
        await onDone();
        return;
      }
      if (res.status === 400) {
        const { field, message } = await readFieldError(res);
        if (field) setErrors({ [field]: message });
        else setFailure(message);
        return;
      }
      if (res.status === 409 || res.status === 422) {
        setOpen(false);
        await onConflict();
        return;
      }
      setFailure("Could not save the tracking. Check your connection and try again.");
    } catch {
      setFailure("Could not save the tracking. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (!next && !submitting ? setOpen(false) : undefined)}>
      <Button variant="clay-soft" className="h-11 w-full sm:h-9 sm:w-auto" onClick={openDialog}>
        Edit tracking
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Edit tracking</AlertDialogTitle>
          <AlertDialogDescription>The change is saved in the order history.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex min-w-0 flex-col gap-3 text-sm">
          <CourierFields values={values} errors={errors} disabled={submitting} onChange={setValues} />
          {failure ? (
            <p role="alert" className="text-destructive">
              {failure}
            </p>
          ) : null}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 w-full sm:h-9 sm:w-auto" disabled={submitting}>
            Close
          </AlertDialogCancel>
          <AlertDialogAction className="h-11 w-full sm:h-9 sm:w-auto" disabled={submitting} onClick={() => void submit()}>
            {submitting ? "Saving…" : "Save tracking"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
