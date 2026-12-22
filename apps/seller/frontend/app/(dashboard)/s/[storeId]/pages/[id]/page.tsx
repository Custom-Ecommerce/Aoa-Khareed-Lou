"use client";

import { useParams } from "next/navigation";
import { PageForm } from "@/components/dashboard/PageForm";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { LoadingState } from "@/components/dashboard/shared/LoadingState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import type { PageDetail } from "@/lib/pages";

export default function EditPagePage() {
  const params = useParams<{ id: string }>();
  return <EditPage key={params.id} id={params.id} />;
}

/** Keyed by the page: opening another one starts from nothing. Read afresh every time it opens (it holds a form), never on tab focus. */
function EditPage({ id }: { id: string }) {
  const query = useStoreQuery<PageDetail>("pageDetail", `/api/dashboard/storePages/${id}`);
  const page = query.data?.id ? query.data : null;
  const error = query.error ?? (query.data && !query.data.id ? "Page not found." : null);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Edit page" />
      {query.loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void query.refetch()} />}
      {page && <PageForm page={page} />}
    </div>
  );
}
