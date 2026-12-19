"use client";

import { cn } from "@/lib/utils";

export interface FilterChipItem<T extends string> {
  value: T;
  label: string;
  /** A small count after the label (returns per status). */
  count?: number | null;
}

/**
 * Sprint 15 phase 9: the one row of filter chips for client-side lists (returns, inbox, support, carts, reviews, customers). Buttons with `aria-pressed`, the
 * same look as `SegmentedLinks` (a filled pill when chosen, so the choice never rests on colour alone), 44 px tall on a phone. One choice (`isSelected` is
 * `value === current`) or several (customers' toggles): the page decides.
 */
export function FilterChips<T extends string>({
  label,
  items,
  isSelected,
  onSelect,
  className,
  reserveCount = false,
}: {
  label: string;
  items: readonly FilterChipItem<T>[];
  isSelected: (value: T) => boolean;
  onSelect: (value: T) => void;
  className?: string;
  /** Hold the room of a count that is still loading, so the chips do not widen (and wrap) when the counts arrive. */
  reserveCount?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex max-w-full flex-wrap items-center gap-2", className)}>
      {items.map((item) => {
        const on = isSelected(item.value);
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={on}
            data-chip={item.value}
            onClick={() => onSelect(item.value)}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1 text-sm font-medium transition-colors md:min-h-9",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              on ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-muted",
            )}
          >
            {item.label}
            {item.count === undefined || item.count === null ? (
              reserveCount ? (
                <span className="invisible text-xs tabular-nums" aria-hidden="true">
                  00
                </span>
              ) : null
            ) : (
              <span className="text-xs tabular-nums opacity-75">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
