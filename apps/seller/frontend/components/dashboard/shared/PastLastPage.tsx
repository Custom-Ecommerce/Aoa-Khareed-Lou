import Link from "next/link";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Button } from "@/components/ui/button";

/** Shown in place of a list when the address asks for a page after its last one. */
export function PastLastPage({ page, totalPages, lastPageHref }: { page: number; totalPages: number; lastPageHref: string }) {
  return (
    <EmptyState
      headingLevel={2}
      title={`There is no page ${page}`}
      description={totalPages === 1 ? "This list has 1 page." : `This list has ${totalPages} pages.`}
      action={<Button variant="outline" className="h-11 md:h-9" render={<Link href={lastPageHref} />}>Go to the last page</Button>}
    />
  );
}
