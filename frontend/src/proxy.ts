import { NextRequest, NextResponse } from 'next/server';

const AUTH_COOKIE = 'amarmenu_auth';

export function proxy(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const { pathname } = request.nextUrl;

  const protectedPath = pathname.startsWith('/dashboard') || pathname.startsWith('/platform-admin');
  if (protectedPath && !token) {
    const url = new URL('/login', request.url);
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  if ((pathname === '/login' || pathname === '/register') && token) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/platform-admin/:path*', '/login', '/register'],
};
