import "server-only";

import { cache } from "react";
import { PLATFORM_APPEARANCE_TAG } from "@markaz/design-tokens";
import { resolveAppearance, type PlatformAppearance } from "@/lib/platform-appearance-chain";
import { createAppearanceStore } from "@/lib/platform-appearance-store";
import { defaultCacheDir } from "@/lib/site-content-store";

export type { PlatformAppearance } from "@/lib/platform-appearance-chain";

/** Cache tag of the platform appearance read. An owner's save asks for it to be dropped; the one-minute TTL is the safety net (the backend and this read both keep it a minute). */
export const PLATFORM_THEME_TAG = PLATFORM_APPEARANCE_TAG;
const READ_TIMEOUT_MS = 1500;

let lastReport = 0;
/** One line in the server log per minute at most, so an outage is visible without flooding. */
function report(source: string, reason: string): void {
  const now = Date.now();
  if (now - lastReport < 60_000) return;
  lastReport = now;
  console.warn("[platform-theme] serving the " + source + " look: " + reason);
}

const store = createAppearanceStore(defaultCacheDir());

async function fetchLive(): Promise<unknown | null> {
  try {
    const base = (process.env.SELLER_BACKEND_API_URL || "http://localhost:4001").replace(/\/+$/, "");
    const response = await fetch(base + "/api/storefront/v1/platform-theme", {
      headers: { accept: "application/json" },
      next: { revalidate: 60, tags: [PLATFORM_THEME_TAG] },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Sprint 15a (phase 5: and the font pairing; phase 7: and the website theme): the platform's default look, from the public endpoint of the seller backend
 * (a cached read, one minute), then the last good copy, then the bundled default (claude, playfair, dusk). Never throws and never delays a page by more than the
 * timeout. React's cache() makes the layout and the page of one render share ONE answer, so they can never disagree about the theme.
 */
export const loadPlatformAppearance = cache(
  async (): Promise<PlatformAppearance> =>
    (
      await resolveAppearance({
        fetchLive,
        readLastGood: () => store.read(),
        writeLastGood: (appearance) => store.write(appearance),
        onFallback: report,
      })
    ).appearance,
);
