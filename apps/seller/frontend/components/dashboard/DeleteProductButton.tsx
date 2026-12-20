"use client";

import type * as React from "react";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { refusalMessage } from "@/lib/product-actions";
import { useState } from "react";
import { useRouter } from "next/navigation";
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

/** demo: gone at once. trash: recoverable for a year. permanent: from trash, gone for good. */
export type DeleteMode = "demo" | "trash" | "permanent";

const COPY: Record<DeleteMode, { label: string; title: string; action: string; after: string }> = {
  demo: {
    label: "Delete",
    title: "Delete sample product?",
    action: "This will permanently delete",
    after: "This can't be undone.",
  },
  trash: {
    label: "Delete",
    title: "Move to trash?",
    action: "This takes off your store and moves to trash:",
    after: "You can restore it from Trash for 365 days.",
  },
  permanent: {
    label: "Delete forever",
    title: "Delete forever?",
    action: "This will permanently delete",
    after: "This can't be undone. Its reviews are archived, and past orders keep their details.",
  },
};

/** The confirmation itself. It names the product, and can be opened from a row menu (controlled) or by its own button (DeleteProductButton). */
export function DeleteProductDialog({
  productId,
  productTitle,
  mode,
  open,
  onOpenChange,
  trigger,
  onDeleted,
}: {
  productId: string;
  productTitle: string;
  mode: DeleteMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Reads the list again. Without it the server page is refreshed. */
  onDeleted?: () => void;
  trigger?: React.ReactNode;
}) {
  const storeFetch = useStoreFetch();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = COPY[mode];

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const query = mode === "permanent" ? "?permanent=true" : "";
      const res = await storeFetch(`/api/dashboard/products/${productId}${query}`, { method: "DELETE" });
      if (!res.ok) {
        setError(refusalMessage(await res.json().catch(() => null), "Could not delete this product."));
        return;
      }
      onOpenChange(false);
      if (onDeleted) onDeleted();
      else router.refresh();
    } catch {
      setError("Could not reach the backend. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {copy.action}{" "}
            <span className="font-medium text-foreground">{productTitle}</span>.{" "}
            {copy.after}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="px-1 text-xs font-medium text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "Deleting…" : copy.label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function DeleteProductButton({
  productId,
  productTitle,
  mode,
}: {
  productId: string;
  productTitle: string;
  mode: DeleteMode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <DeleteProductDialog
      productId={productId}
      productTitle={productTitle}
      mode={mode}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="link" size="sm" className="h-11 px-2 text-xs text-destructive md:h-auto md:p-0" onClick={() => setOpen(true)}>
          {COPY[mode].label}
        </Button>
      }
    />
  );
}
