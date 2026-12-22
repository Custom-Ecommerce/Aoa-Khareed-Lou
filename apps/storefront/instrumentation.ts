/**
 * Runs once when the server starts. Makes each connection's address readable by the BFF, and (S12-B7) starts the clean-up of the fetch cache folder on a
 * self-hosted server (nothing on Vercel; FETCH_CACHE_CLEANUP=off switches it off).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { stampSocketAddresses } = await import("@markaz/platform-kit/socket-address");
    stampSocketAddresses();
    const { startFetchCacheCleanup } = await import("@markaz/platform-kit/fetch-cache-cleanup");
    startFetchCacheCleanup({ env: process.env });
  }
}
