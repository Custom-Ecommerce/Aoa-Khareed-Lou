/** BUG-S16-092: what a sign-in page says when the browser keeps no cookies. Without it the sign-in worked and led straight back to the sign-in page. */
export const COOKIES_BLOCKED_MESSAGE = 'Your browser blocks cookies, and signing in needs one. Allow cookies for this site, then try again.';

/** True only when the browser says that it keeps no cookies for this site. */
export function cookiesBlocked(browser: { cookieEnabled?: boolean } | undefined = globalThis.navigator): boolean {
  return browser?.cookieEnabled === false;
}
