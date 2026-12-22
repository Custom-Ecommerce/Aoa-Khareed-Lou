"use client";

import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useParams } from "next/navigation";
import { ArticleForm } from "@/components/dashboard/ArticleForm";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { LoadingState } from "@/components/dashboard/shared/LoadingState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import type { ArticleDetail } from "@/lib/articles";

type ArticleApiResponse = ArticleDetail & { coverImageUrl?: string | null };

export default function EditArticlePage() {
  const params = useParams<{ id: string }>();
  return <EditArticle key={params.id} id={params.id} />;
}

/** Keyed by the article: opening another one starts from nothing. Read afresh every time it opens (it holds a form), never on tab focus. */
function EditArticle({ id }: { id: string }) {
  const query = useStoreQuery<ArticleApiResponse>("articleDetail", `/api/dashboard/storeArticles/${id}`);
  const article = query.data?.id ? query.data : null;
  const error = query.error ?? (query.data && !query.data.id ? "Article not found." : null);
  const loading = query.loading;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Edit Article" />
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void query.refetch()} />}
      {article && <ArticleForm article={article} />}
    </div>
  );
}
