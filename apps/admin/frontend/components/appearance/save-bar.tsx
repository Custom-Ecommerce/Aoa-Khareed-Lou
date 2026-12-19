"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { summarizeRows, type AppearanceRow } from "@/lib/appearance-draft";

export interface SaveMessage {
  kind: "success" | "error";
  text: string;
}

/**
 * The one save bar of the Appearance page. It is always in the page (so nothing moves when it fills): "Save appearance" is disabled until the draft differs
 * from what is saved, the summary names every changed field, "Discard changes" puts the draft back, and ONE message says what happened. The summary and the message
 * are in a polite live region, so a screen reader hears them without the focus moving.
 */
export function SaveBar({
  rows, blocked, saving, message, onDiscard,
}: { rows: readonly AppearanceRow[]; blocked: boolean; saving: boolean; message: SaveMessage | null; onDiscard: () => void }) {
  const dirty = rows.length > 0;
  return (
    <div className="sticky bottom-0 z-10 -mx-1 border-t border-border bg-background/95 px-1 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80" data-testid="appearance-save-bar">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" className="min-h-11" disabled={!dirty || blocked || saving}>
          {saving ? "Saving…" : "Save appearance"}
        </Button>
        <Button type="button" variant="link" className="min-h-11 px-2" disabled={(!dirty && !blocked) || saving} onClick={onDiscard}>
          Discard changes
        </Button>
        <div role="status" aria-live="polite" className="min-h-11 min-w-0 flex-1 basis-64 py-2 text-sm">
          {message !== null && message.kind === "success" ? <p className="text-foreground">{message.text}</p> : null}
          {message === null && dirty ? (
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">Unsaved changes.</span> {summarizeRows(rows)}
            </p>
          ) : null}
          {message === null && !dirty ? <p className="text-muted-foreground">No unsaved changes.</p> : null}
        </div>
      </div>
      {message !== null && message.kind === "error" ? (
        <p role="alert" className="mt-2 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
