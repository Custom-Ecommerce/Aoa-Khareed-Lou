"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { useAfterWrite } from "@markaz/web-query/react";
import { useCan } from "@/components/dashboard/capabilities";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format";
import { CONTACT_NOTE_MAX, changeContactStatus, type ContactRow } from "@/lib/support";

/** Sprint 17 (D-144, decision 24): who handled a message, when, and the admins' own note. The note is plain text, rendered as a React text child. */
export function ContactHandledInfo({ message }: { message: ContactRow }) {
  if (message.status !== "handled") return null;
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground" data-slot="contact-handled">
      <p className="break-words">
        Handled by {message.handledByName ?? "a removed account"}
        {message.handledAt ? ", " + formatDateTime(message.handledAt) : ""}
      </p>
      {message.internalNote ? <p className="whitespace-pre-wrap break-words">Note: {message.internalNote}</p> : null}
    </div>
  );
}

/** Someone else changed the message first. In the list the card can leave the tab with its text, so the list says it in a toast. */
export function conflictNotice(onMessage: boolean): { toast: string | null; inline: string | null } {
  return onMessage ? { toast: null, inline: "Someone changed this message. It was loaded again." } : { toast: "Someone changed this message. The list was loaded again.", inline: null };
}

/**
 * "Mark as handled" or "Re-open" for one message, in the list and on the message itself (there with the optional note). The write carries the message's version:
 * when someone else changed it first, nothing is overwritten and the page reads it again. Only a level with the inbox capability sees the button.
 */
export function ContactStatusActions({ message, withNote = false, onChanged, onConflict }: { message: ContactRow; withNote?: boolean; onChanged: (next: ContactRow) => void; onConflict: () => void }) {
  const canHandle = useCan("contact.read");
  const wrote = useAfterWrite();
  const noteId = useId();
  const [note, setNote] = useState(message.internalNote ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!canHandle) return null;
  const open = message.status !== "handled";

  async function change() {
    setBusy(true);
    setProblem(null);
    const result = await changeContactStatus(message.id, message.revision, open ? "handled" : "open", open && withNote ? note : undefined);
    setBusy(false);
    wrote();
    if (result.ok) {
      toast.success(open ? "Marked as handled." : "The message is open again.");
      onChanged(result.value);
      return;
    }
    if (!result.failure.revisionConflict) return setProblem(result.failure.message);
    const notice = conflictNotice(withNote);
    setProblem(notice.inline);
    if (notice.toast !== null) toast.error(notice.toast);
    onConflict();
  }

  return (
    <div className="flex flex-col gap-2">
      {open && withNote ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={noteId}>Internal note (optional)</Label>
          <Textarea id={noteId} value={note} maxLength={CONTACT_NOTE_MAX} rows={3} disabled={busy} onChange={(event) => setNote(event.target.value)} />
          <p className="text-xs text-muted-foreground">Only the admin team sees this note. It is saved when you mark the message as handled.</p>
        </div>
      ) : null}
      {problem !== null ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}
      <Button variant={open && withNote ? "default" : "outline"} className="w-fit" disabled={busy} onClick={() => void change()}>
        {busy ? "Saving..." : open ? "Mark as handled" : "Re-open"}
        <span className="sr-only">: {message.name}</span>
      </Button>
    </div>
  );
}
