import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Sprint 15 phase 9: the way back from a detail or form page to its list. A 44 px target, above the page header. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      data-back-link
      className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {children}
    </Link>
  );
}
