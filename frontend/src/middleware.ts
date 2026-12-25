import { defineMiddleware } from 'astro:middleware';
import { clientIpFromHeaders, runWithClientIp } from './lib/request-context';

const AUTH_COOKIE = 'amarmenu_auth';

export const onRequest = defineMiddleware(async (context, next) => {
  const token = context.cookies.get(AUTH_COOKIE)?.value;
  const { pathname } = context.url;
  const clientIp = clientIpFromHeaders(context.request.headers);

  const protectedPath = pathname.startsWith('/dashboard') || pathname.startsWith('/platform-admin');
  if (protectedPath && !token) {
    const url = new URL('/login', context.url);
    url.searchParams.set('next', pathname + context.url.search);
    return context.redirect(url.pathname + url.search);
  }

  if ((pathname === '/login' || pathname === '/register') && token) {
    return context.redirect('/dashboard');
  }

  return runWithClientIp(clientIp, () => next());
});
