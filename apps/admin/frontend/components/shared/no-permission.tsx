import Link from "next/link";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/layout/PageContainer";

/**
 * Sprint 15 phase 9: what a console page shows to a level that may not use it. Says what happened and where to go, in plain words. The page's own reads are
 * never made, so no row of error cards. An owner gives access on the Admin users page.
 */
export function NoPermission({ title = "You cannot open this page" }: { title?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-6" data-slot="no-permission">
      <PageHeader title={title} />
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-muted/30 px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl border border-border bg-card">
          <Lock className="size-6 text-muted-foreground" aria-hidden />
        </span>
        <p className="max-w-md text-sm text-muted-foreground">
          Your admin level does not include this page. If you need it, ask an owner to change your level on the Admin users page.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Go to your start page
        </Link>
      </div>
    </div>
  );
}
