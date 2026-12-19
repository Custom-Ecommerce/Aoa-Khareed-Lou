import Link from "next/link";
import { X } from "lucide-react";

export interface FilterChip {
  key: string;
  label: string;
  /** Where the chip leads: the same list without this one filter. */
  href: string;
}

/**
 * Sprint 15 phase 8: every filter in force on a list, each removable on its own, plus "Clear all". Link based, so it works on the server and keeps the URL as
 * the one place the filters live (same pattern as the order list of wave 1). Renders nothing when no filter is in force.
 */
export function ActiveFilters({ chips, clearHref }: { chips: readonly FilterChip[]; clearHref: string }) {
  if (chips.length === 0) return null;
  return (
    <ul aria-label="Active filters" className="flex flex-wrap items-center gap-2 text-xs">
      {chips.map((chip) => (
        <li key={chip.key} data-filter={chip.key}>
          <Link
            href={chip.href}
            aria-label={`Remove filter: ${chip.label}`}
            className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-border bg-muted px-3 font-medium break-all transition-colors hover:bg-muted/60 md:min-h-8"
          >
            {chip.label}
            <X className="size-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
      <li>
        <Link href={clearHref} className="inline-flex min-h-11 items-center px-2 font-medium text-primary-ink underline-offset-4 hover:underline md:min-h-8">
          Clear all
        </Link>
      </li>
    </ul>
  );
}
