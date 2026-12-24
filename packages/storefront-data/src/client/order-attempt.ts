/*
 * BUG-S16-084: the key of the order being placed, kept for this tab. A reload right after "Place order" empties the page's memory while the order may already be
 * saved. The same order then goes out with the same key, so the server answers with the saved order. Only the key and a fingerprint of the order are kept: no name,
 * phone or address. The theme-neutral checkout hook is the only user.
 */

export const ORDER_ATTEMPT_KEY = "markaz:order-attempt:v1";
/** After this long the same order again is taken as a new wish. */
export const ORDER_ATTEMPT_KEEP_MS = 30 * 60 * 1000;

function newIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  return "idem-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

/** A 53-bit fingerprint (cyrb53). It only has to tell this tab's orders apart, it protects nothing. */
function fingerprint(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** The key for this order: the one this tab already used for exactly this order, or a new one. */
export function orderAttempt(signature: string, now: number = Date.now()): string {
  const order = fingerprint(signature);
  try {
    const kept = JSON.parse(window.sessionStorage.getItem(ORDER_ATTEMPT_KEY) ?? "null") as { order?: unknown; key?: unknown; at?: unknown } | null;
    if (kept && kept.order === order && typeof kept.key === "string" && typeof kept.at === "number" && now - kept.at <= ORDER_ATTEMPT_KEEP_MS) return kept.key;
  } catch {
    /* nothing kept, or not readable */
  }
  const key = newIdempotencyKey();
  try {
    window.sessionStorage.setItem(ORDER_ATTEMPT_KEY, JSON.stringify({ order, key, at: now }));
  } catch {
    /* not kept: the key then lives as long as the page */
  }
  return key;
}

/** The order is placed (or was cancelled): the same order again is a new one. */
export function forgetOrderAttempt(): void {
  try {
    window.sessionStorage.removeItem(ORDER_ATTEMPT_KEY);
  } catch {
    /* nothing was kept */
  }
}
