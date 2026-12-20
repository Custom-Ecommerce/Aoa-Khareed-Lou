"use client";

import { useRouter } from "next/navigation";
import { useSessionCheck } from "@markaz/web-query/react";

/**
 * Give it every dashboard answer's `x-mz-session` header. When the answer was made for another account or another role than
 * this screen was drawn for, the cache is cleared and the server layout is read again.
 */
export function useSessionWatch(): (header: string | null | undefined) => void {
  const router = useRouter();
  return useSessionCheck(() => router.refresh());
}
