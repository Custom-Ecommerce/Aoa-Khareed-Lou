"use client";

// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import { useState } from "react";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const NOTE_TEXT_MAX = 500;

/** The internal note box. Cleared on success; the page then reads the order again. */
export function AddNoteBox({ orderId, onAdded }: { orderId: string; onAdded: () => Promise<void> }) {
  const storeFetch = useStoreFetch();
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = text.trim();

  async function submit(): Promise<void> {
    if (trimmed === "") return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await storeFetch(`/api/dashboard/orders/${orderId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      if (res.ok) {
        setText("");
        await onAdded();
        return;
      }
      const data = (await res.json().catch(() => null)) as { code?: string } | null;
      setError(
        data?.code === "ORDER_NOTES_FULL"
          ? "This order already has the maximum of 100 notes."
          : "Could not save the note. Check your connection and try again.",
      );
    } catch {
      setError("Could not save the note. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="font-medium">
          Add note <span className="font-normal text-muted-foreground">(internal, the customer never sees it)</span>
        </span>
        <Textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={NOTE_TEXT_MAX} disabled={submitting} />
      </label>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs tabular-nums text-muted-foreground">
          {text.length} / {NOTE_TEXT_MAX}
        </span>
        <Button variant="clay-soft" className="h-11 w-full sm:h-9 sm:w-auto" disabled={trimmed === "" || submitting} onClick={() => void submit()}>
          {submitting ? "Saving…" : "Add note"}
        </Button>
      </div>
    </div>
  );
}
