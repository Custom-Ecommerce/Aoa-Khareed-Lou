"use client";

import { useCallback, useState } from "react";
import { useAfterWrite } from "@markaz/web-query/react";
import { ApiError } from "@/lib/api/client";
import { redirectIfExpired } from "@/lib/hooks/use-admin-fetch";

export interface AdminMutation<I, O> {
  run: (input: I) => Promise<O | null>;
  pending: boolean;
  error: ApiError | null;
  reset: () => void;
}

/**
 * Runs a write. On failure it keeps the error for the form and answers null; it never throws into the UI.
 * However it ends, every cached read of this admin is dropped, in this tab and the others.
 */
export function useAdminMutation<I, O>(action: (input: I) => Promise<O>): AdminMutation<I, O> {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const wrote = useAfterWrite();

  const run = useCallback(
    async (input: I): Promise<O | null> => {
      setPending(true);
      setError(null);
      try {
        return await action(input);
      } catch (err) {
        if (redirectIfExpired(err)) return null;
        setError(err instanceof ApiError ? err : new ApiError(0, "Something went wrong. Try again."));
        return null;
      } finally {
        setPending(false);
        wrote();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [action, wrote],
  );

  const reset = useCallback(() => setError(null), []);
  return { run, pending, error, reset };
}
