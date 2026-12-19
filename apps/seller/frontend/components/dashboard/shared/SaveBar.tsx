"use client";

import type { ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { canSave, saveBarState } from "@/lib/save-bar-state";

/**
 * Sprint 15 phase 8: the sticky save bar of every long form. It sits at the bottom of the screen while the form is longer than the screen, so the primary
 * action is always one tap away, and it tells the seller what state the form is in:
 *   unsaved changes  -> a dot and "Unsaved changes", Save enabled, Discard offered
 *   saved            -> a check and "All changes saved" (disabled Save)
 *   cannot save      -> the REASON in words, next to the disabled button ("Add a title to save")
 * Put it as the last child of the <form>; the Save button is the form's submit button, so Enter and the keyboard order work as before.
 */
export function SaveBar({
  dirty,
  saving,
  saveLabel = "Save changes",
  savingLabel = "Saving…",
  disabledReason,
  onDiscard,
  savedAt,
  children,
  className,
}: {
  dirty: boolean;
  saving: boolean;
  saveLabel?: string;
  savingLabel?: string;
  /** Why Save is off, in plain words. Shown instead of the dirty text while it is set. */
  disabledReason?: string | null;
  onDiscard?: () => void;
  /** True right after a save, for the "saved" confirmation. */
  savedAt?: boolean;
  /** Secondary actions (Publish, Duplicate, ...), shown on the left of the bar's buttons. */
  children?: ReactNode;
  className?: string;
}) {
  const state = saveBarState({ dirty, saving, disabledReason, savedAt });
  return (
    <div
      data-save-bar
      className={cn(
        "sticky bottom-0 z-20 -mx-4 mt-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p role="status" aria-live="polite" className="flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm">
          {state === "saving" ? (
            <>
              <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
              <span>{savingLabel}</span>
            </>
          ) : state === "blocked" ? (
            <span className="text-muted-foreground">{disabledReason}</span>
          ) : state === "unsaved" ? (
            <>
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
              <span className="font-medium">Unsaved changes</span>
            </>
          ) : state === "saved" ? (
            <>
              <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
              <span>All changes saved</span>
            </>
          ) : (
            <span className="text-muted-foreground">No changes yet</span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {children}
          {onDiscard && dirty && !saving ? (
            <Button type="button" variant="ghost" className="h-11 md:h-9" onClick={onDiscard}>
              Discard
            </Button>
          ) : null}
          <Button type="submit" className="h-11 min-w-28 md:h-9" disabled={!canSave({ dirty, saving, disabledReason })}>
            {saving ? savingLabel : saveLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
