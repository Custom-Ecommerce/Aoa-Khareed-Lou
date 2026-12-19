import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Sprint 15 phase 8: "Page 2 of 5" with Previous and Next as 44 px links. Renders nothing for a single page. */
export function Pager({ page, totalPages, hrefFor }: { page: number; totalPages: number; hrefFor: (page: number) => string }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground tabular-nums">Page {page} of {totalPages}</span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button variant="outline" className="h-11 md:h-9" render={<Link href={hrefFor(page - 1)} />}>
            <ChevronLeft aria-hidden="true" /> Previous
          </Button>
        ) : null}
        {page < totalPages ? (
          <Button variant="outline" className="h-11 md:h-9" render={<Link href={hrefFor(page + 1)} />}>
            Next <ChevronRight aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </nav>
  );
}
