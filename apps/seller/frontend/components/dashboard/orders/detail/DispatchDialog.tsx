"use client";

// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import type { DashboardOrderDetail } from "@markaz/contracts";
import { useEffect, useState } from "react";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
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
import { CourierFields, FieldError } from "./CourierFields";
import { NOTE_MAX, checkCourierForm, courierFormFrom, courierOf, readFieldError, type CourierFormValues, type FieldErrors } from "./courier-form";

/** The dispatch form (OB-4): courier, tracking number, optional link and note, sent through the transition proxy. */
export function DispatchDialog({
  order,
  open,
  onOpenChange,
  onDone,
  onConflict,
}: {
  order: DashboardOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => Promise<void>;
  onConflict: () => Promise<void>;
}) {
  const storeFetch = useStoreFetch();
  const [values, setValues] = useState<CourierFormValues>(() => courierFormFrom(null));
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues(courierFormFrom(order));
    setNote("");
    setErrors({});
    setFailure(null);
  }, [open, order]);

  async function submit(): Promise<void> {
    const found = checkCourierForm(values);
    if (note.trim().length > NOTE_MAX) found.note = `The note can be at most ${NOTE_MAX} characters.`;
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSubmitting(true);
    setFailure(null);
    try {
      const url = values.trackingUrl.trim();
      const res = await storeFetch(`/api/dashboard/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "dispatched",
          courier: courierOf(values),
          trackingNumber: values.trackingNumber.trim(),
          ...(url ? { trackingUrl: url } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        }),
      });
      if (res.ok) {
        onOpenChange(false);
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
        onOpenChange(false);
        await onConflict();
        return;
      }
      setFailure("Could not save the dispatch. Check your connection and try again.");
    } catch {
      setFailure("Could not save the dispatch. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (!next && !submitting ? onOpenChange(false) : undefined)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Mark as dispatched</AlertDialogTitle>
          <AlertDialogDescription>Do this once the parcel has left with the courier. The order cannot go back to processing.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex min-w-0 flex-col gap-3 text-sm">
          <CourierFields values={values} errors={errors} disabled={submitting} onChange={setValues} />
          <label className="flex flex-col gap-1">
            <span className="font-medium">
              Note <span className="font-normal text-muted-foreground">(optional, for your team)</span>
            </span>
            <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={NOTE_MAX} disabled={submitting} />
            <FieldError message={errors.note} />
          </label>
          {failure ? (
            <p role="alert" className="text-destructive">
              {failure}
            </p>
          ) : null}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 w-full sm:h-9 sm:w-auto" disabled={submitting}>
            Not yet
          </AlertDialogCancel>
          <AlertDialogAction className="h-11 w-full sm:h-9 sm:w-auto" disabled={submitting} onClick={() => void submit()}>
            {submitting ? "Saving…" : "Mark as dispatched"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
