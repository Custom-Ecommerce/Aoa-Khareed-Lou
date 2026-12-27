/**
 * BUG-S16-005: where a seller goes back to after signing in again. The path travels as `?next=` on the login address. Pure, and safe for the middleware, the server and the browser.
 */

const STORE_PAGE = /^\/s\/[a-f0-9]{24}(?:\/[A-Za-z0-9_-]+)*(?:\?[A-Za-z0-9_=&%.,:+~-]*)?$/;
const MAX_LENGTH = 500;

/** The middleware's note of the page being asked for, for the server code that finds the session refused. */
export const REQUEST_PATH_HEADER = "x-mz-path";

/** A page inside a store of this portal, exactly as given; null for anything else (no open redirect). */
export function safeReturnPath(value: unknown): string | null {
  return typeof value === "string" && value.length <= MAX_LENGTH && STORE_PAGE.test(value) ? value : null;
}

const withNext = (href: string, value: unknown): string => {
  const next = safeReturnPath(value);
  return next === null ? href : href + (href.includes("?") ? "&" : "?") + "next=" + encodeURIComponent(next);
};

/** The login address that comes back to `value` when that is a store page, else the plain login. */
export const loginHrefFor = (value: unknown, error?: "unauthorized"): string => withNext(error ? "/login?error=" + error : "/login", value);

/** The same for a session that must be dropped first (`clear=1`, see the middleware). */
export const loginClearHref = (value: unknown): string => withNext("/login?clear=1", value);
