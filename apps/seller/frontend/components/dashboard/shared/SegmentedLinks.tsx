import Link from "next/link";
import { cn } from "@/lib/utils";

export interface SegmentItem {
  key: string;
  label: string;
  href: string;
  active: boolean;
  /** A small count after the label (for example products in a status). */
  count?: number | null;
}

/**
 * Sprint 15 phase 8: a segmented control made of links (status tabs, period selectors). The selected segment is a filled pill with `aria-current`, so the
 * choice never depends on colour alone and a tinted selected text on a tinted track (the old period tabs) cannot happen. 44 px tall on a phone.
 * Works on the server: the URL is the state.
 */
export function SegmentedLinks({ label, items, className }: { label: string; items: readonly SegmentItem[]; className?: string }) {
  return (
    <nav aria-label={label} className={cn("flex max-w-full flex-wrap items-center gap-2", className)}>
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1 text-sm font-medium transition-colors md:min-h-9",
            item.active
              ? "border-transparent bg-primary text-primary-foreground"
              : "border-border bg-background text-foreground hover:bg-muted",
          )}
        >
          {item.label}
          {item.count === undefined || item.count === null ? null : <span className="text-xs tabular-nums opacity-75">{item.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
