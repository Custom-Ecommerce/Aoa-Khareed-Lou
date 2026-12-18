"use client";

/**
 * Sprint 15 phase 9: one row of filter chips, the same pattern as the seller portal's (`FilterChips`): pressed buttons with a visible fill when on, 44 px on a
 * phone, a group label for screen readers. A copy, not a shared package: the two apps share no UI code yet (see the phase report).
 */
export interface FilterChip<T extends string> {
  value: T;
  label: string;
}

export function FilterChips<T extends string>({ label, items, value, onSelect }: { label: string; items: readonly FilterChip<T>[]; value: T; onSelect: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2" data-slot="filter-chips">
      {items.map((item) => {
        const on = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(item.value)}
            className={
              "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:min-h-9 " +
              (on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted")
            }
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
