import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { REQUEST_PATH_HEADER, loginHrefFor } from './lib/return-path';

function parseJwt(token: string) {
  try {
    return JSON.parse(atob(token.split('.')[1]));
  } catch (e) {
    return null;
  }
}

// /accept-invite (S8-B2): the link in a staff invite email, opened with or without a session (the page says what to do).
// /unsubscribe (EP-07.US04): the link in a broadcast email, opened by a customer who has no seller session.
const PUBLIC_ACCOUNT_PAGES = ['/forgot-password', '/reset-password', '/verify-email', '/unsubscribe', '/accept-invite'];

export function middleware(request: NextRequest) {
  if (request.nextUrl.searchParams.has('clear')) {
    const response = NextResponse.redirect(new URL(loginHrefFor(request.nextUrl.searchParams.get('next')), request.url));
    response.cookies.set('markaz-session', '', { maxAge: 0, path: '/' });
    return response;
  }

  // Sprint 4 EP-08: the account links from emails open with or without a session.
  const path = request.nextUrl.pathname;
  if (PUBLIC_ACCOUNT_PAGES.some((page) => path === page || path.startsWith(page + '/'))) {
    return NextResponse.next();
  }

  const token = request.cookies.get('markaz-session')?.value;
  // BUG-S16-005: the page to come back to after signing in again.
  const asked = path + request.nextUrl.search;
  const isAuthPage = request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname.startsWith('/signup');

  if (token) {
    const decoded = parseJwt(token);
    if (!decoded) {
      const response = isAuthPage 
        ? NextResponse.next() 
        : NextResponse.redirect(new URL(loginHrefFor(asked, 'unauthorized'), request.url));
      
      response.cookies.set('markaz-session', '', { 
        maxAge: 0, 
        path: '/',
        domain: process.env.COOKIE_DOMAIN || undefined 
      });
      return response;
    }
  }

  if (!token && !isAuthPage) {
    return NextResponse.redirect(new URL(loginHrefFor(asked), request.url));
  }

  if (token && isAuthPage) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  const headers = new Headers(request.headers);
  headers.set(REQUEST_PATH_HEADER, asked);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|mz-fonts/|store-fonts/|sitemap.xml|robots.txt).*)'],
};
