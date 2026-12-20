import { QueryClient } from '@tanstack/react-query';

/** The mobile apps' rule (packages/mobile-kit): an answer below 500 is final. No answer at all (status 0 or none) is tried twice more. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status > 0 && status < 500) return false;
  return failureCount < 2;
}

/**
 * Memory only, never written to the browser's storage.
 *
 * Nothing on screen is read again by itself (no refetch on window focus or reconnect): the screens hold forms and counts being
 * typed, and show their loading state while they read, so a background read would throw the typing away. A screen asks again
 * when it opens, after it writes, and with its refresh button.
 *
 * `structuralSharing: false`: every read is a new object, which the screens rely on to reset what they showed meanwhile.
 * `networkMode: 'always'`: an offline request fails and the screen says so; the default would pause it and leave the screen
 * loading for ever.
 */
export function createWebQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        staleTime: 0,
        gcTime: 0,
        refetchOnMount: true,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        structuralSharing: false,
        networkMode: 'always',
      },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
