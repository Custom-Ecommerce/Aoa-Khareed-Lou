import * as revalidateNs from '@markaz/platform-kit/revalidate';
import { unwrapCjs } from '@/lib/cjs';

/**
 * S12-B6: the platform-level writes that shoppers and visitors see (the banner, the public plans) tell the storefront to drop what it holds for them.
 * Best effort, after the write has stood: it never throws and never changes the answer of the route. True when the storefront accepted the purge. False
 * (and logged, never with the secret) when it is not configured, unreachable or refused: the storefront's own time limits (banner 60 s, plans 60 s) still hold.
 */
const revalidate = unwrapCjs(revalidateNs) as typeof revalidateNs;

const PURGE_TIMEOUT_MS = 3000;

export const PUBLIC_PLANS_TAG: string = revalidate.PUBLIC_PLANS_TAG;
export const PLATFORM_BANNER_TAG: string = revalidate.PLATFORM_BANNER_TAG;

export async function sendStorefrontPurge(tags: string[]): Promise<boolean> {
  const built = revalidate.buildRevalidateRequest({ storefrontUrl: process.env.STOREFRONT_URL ?? '', secret: process.env.REVALIDATE_SECRET ?? '', tags });
  if (!built.ok) {
    console.error('storefront purge not sent:', built.reason);
    return false;
  }
  try {
    const response = await fetch(built.request.url, { ...built.request.init, signal: AbortSignal.timeout(PURGE_TIMEOUT_MS) });
    if (!response.ok) console.error('storefront purge refused:', response.status);
    return response.ok;
  } catch (err) {
    console.error('storefront purge failed:', err instanceof Error ? err.message : 'unknown error');
    return false;
  }
}

/** Test seam: what the routes call. */
export const purgeSteps = { purge: sendStorefrontPurge };

/** Called by a write route once its change is stored. */
export async function purgeAfterWrite(tags: string[]): Promise<boolean> {
  try {
    return await purgeSteps.purge(tags);
  } catch {
    return false;
  }
}
