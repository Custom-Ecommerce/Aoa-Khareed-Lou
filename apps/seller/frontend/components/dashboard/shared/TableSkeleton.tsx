import { Skeleton } from "@/components/ui/skeleton";

/** Sprint 15 phase 8: what a list looks like while it loads: a filter row and rows the height of the real ones, so nothing jumps when data arrives. */
export function TableSkeleton({ rows = 6, label = "Loading", withToolbar = true }: { rows?: number; label?: string; withToolbar?: boolean }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{label}…</span>
      {withToolbar ? (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-20 rounded-full" />
          ))}
        </div>
      ) : null}
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-2xl" />
      ))}
    </div>
  );
}
