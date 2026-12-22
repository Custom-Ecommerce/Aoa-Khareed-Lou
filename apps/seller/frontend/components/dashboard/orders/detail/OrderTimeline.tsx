// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import type { DashboardOrderTimelineEntry } from "@markaz/contracts";
import { formatDateTime as dateTime } from "@/lib/format";

const TIMELINE_DOT: Record<DashboardOrderTimelineEntry["kind"], string> = {
  placed: "bg-muted-foreground",
  status: "bg-primary",
  tracking: "bg-info",
  payment: "bg-success",
  stock: "bg-warning",
  note: "bg-foreground/40",
};

/** Newest first, from the API's timeline: the order placed, every status and tracking change, payment, stock and notes. */
export function OrderTimeline({ entries }: { entries: DashboardOrderTimelineEntry[] }) {
  return (
    <ol className="flex flex-col gap-3 border-t pt-4">
      {entries.map((entry) => (
        <li key={entry.id} className="flex min-w-0 items-start gap-2.5">
          <span className={`mt-1.5 size-2 shrink-0 rounded-full ${TIMELINE_DOT[entry.kind]}`} aria-hidden="true" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-medium">{entry.title}</span>
              {entry.kind === "note" ? (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Internal</span>
              ) : null}
            </span>
            {entry.detail ? <span className="whitespace-pre-wrap break-words text-muted-foreground">{entry.detail}</span> : null}
            <span className="text-xs text-muted-foreground">{dateTime(entry.at)}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
