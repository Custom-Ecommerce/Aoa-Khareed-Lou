import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TimelineEntry {
  id: string;
  /** Who wrote it or what happened ("You", "Support", "Refund"). */
  title: string;
  /** When, already written for people ("30 Nov 2026, 4:05 pm"), or null when not known. */
  when?: string | null;
  /** `self` = the seller (a filled dot), `other` = the other side (a ring). */
  side?: "self" | "other";
  children?: ReactNode;
}

/**
 * Sprint 15 phase 9: a thread or a history as an ordered list on a line (support tickets, inbox replies, a return's refunds). Messages are plain text,
 * shown as React text, never as markup. Who wrote each entry is said in words; the dot shape only repeats it.
 */
export function Timeline({ entries, label, className }: { entries: readonly TimelineEntry[]; label: string; className?: string }) {
  return (
    <ol aria-label={label} data-slot="timeline" className={cn("relative flex flex-col gap-4 border-l border-border pl-5", className)}>
      {entries.map((entry) => (
        <li key={entry.id} className="relative min-w-0">
          <span
            aria-hidden="true"
            className={cn(
              "absolute -left-[1.6rem] top-1.5 size-2.5 rounded-full border-2",
              entry.side === "self" ? "border-primary bg-primary" : "border-muted-foreground bg-background",
            )}
          />
          <p className="flex flex-wrap items-baseline gap-x-2 text-xs">
            <span className="font-semibold text-foreground">{entry.title}</span>
            {entry.when ? <span className="text-muted-foreground">{entry.when}</span> : null}
          </p>
          {entry.children ? <div className="mt-1 text-sm [overflow-wrap:anywhere]">{entry.children}</div> : null}
        </li>
      ))}
    </ol>
  );
}
