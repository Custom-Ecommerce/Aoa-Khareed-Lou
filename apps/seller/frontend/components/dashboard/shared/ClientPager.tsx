"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Sprint 15 phase 9: "Page 2 of 5" with Previous and Next for lists kept in client state (the link-based twin is `Pager`). Renders nothing for a single
 * page. The page line is a polite live region, so a screen reader hears where it landed.
 */
export function ClientPager({ page, totalPages, onPage, busy = false }: { page: number; totalPages: number; onPage: (page: number) => void; busy?: boolean }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground tabular-nums" aria-live="polite">
        Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-11 md:h-9" disabled={page <= 1 || busy} onClick={() => onPage(Math.max(1, page - 1))}>
          <ChevronLeft aria-hidden="true" /> Previous
        </Button>
        <Button type="button" variant="outline" className="h-11 md:h-9" disabled={page >= totalPages || busy} onClick={() => onPage(page + 1)}>
          Next <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
