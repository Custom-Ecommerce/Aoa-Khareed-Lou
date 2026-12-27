/**
 * Whether a request that uses a session cookie was sent by this app's own page (BUG-S16-069). SameSite=Lax alone does not answer that: every store subdomain
 * is the same SITE as the portal, and a form or a text/plain POST needs no preflight.
 *
 * Sec-Fetch-Site is written by the browser and a page cannot change it, so it decides when it is there (this also holds behind a proxy that rewrites the
 * host). An older browser still sends Origin on a cross-origin write; it must name this host. A caller with neither is not a browser page (a mail provider's
 * one-click unsubscribe, a script): there is no cookie it could ride on, so it passes and still needs its own credentials.
 */
export function isSameOriginRequest(request: { headers: Headers; url: string }): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  try {
    return new URL(origin).host === (request.headers.get("host") ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

/** The methods that change something. GET and HEAD never do in this platform. */
export function isWriteMethod(method: string): boolean {
  return method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
}
