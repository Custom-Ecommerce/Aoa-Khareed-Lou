import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface KeyValueItem {
  label: string;
  value: ReactNode;
}

/**
 * Sprint 15 phase 9: facts about one thing (a customer's totals, a return's money) as a real description list. `tiles` gives each pair a quiet tile in a
 * grid (figures); `rows` puts label and value on one line (side panels).
 */
export function KeyValueList({ items, layout = "tiles", className }: { items: readonly KeyValueItem[]; layout?: "tiles" | "rows"; className?: string }) {
  if (layout === "rows") {
    return (
      <dl className={cn("flex flex-col divide-y divide-border text-sm", className)}>
        {items.map((item) => (
          <div key={item.label} className="flex min-w-0 items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
            <dt className="shrink-0 text-muted-foreground">{item.label}</dt>
            <dd className="min-w-0 text-right font-medium tabular-nums [overflow-wrap:anywhere]">{item.value}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className={cn("grid grid-cols-2 gap-3", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-xl bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-0.5 truncate text-base font-semibold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
