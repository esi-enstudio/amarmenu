import { defineMiddleware } from 'astro:middleware';
import { clientIpFromHeaders, runWithClientIp } from './lib/request-context';
import { applyGlobalSecurityHeaders } from './lib/security-headers';

const AUTH_COOKIE = 'amarmenu_auth';

export const onRequest = defineMiddleware(async (context, next) => {
  const token = context.cookies.get(AUTH_COOKIE)?.value;
  const { pathname } = context.url;
  const clientIp = clientIpFromHeaders(context.request.headers);
  const secure = context.url.protocol === 'https:' || context.request.headers.get('x-forwarded-proto') === 'https';
  const withSecurityHeaders = (response: Response): Response => {
    applyGlobalSecurityHeaders(response.headers, secure);
    return response;
  };

  const protectedPath = pathname.startsWith('/dashboard') || pathname.startsWith('/platform-admin');
  if (protectedPath && !token) {
    const url = new URL('/login', context.url);
    url.searchParams.set('next', pathname + context.url.search);
    return withSecurityHeaders(context.redirect(url.pathname + url.search));
  }

  if ((pathname === '/login' || pathname === '/register') && token) {
    return withSecurityHeaders(context.redirect('/dashboard'));
  }

  return withSecurityHeaders(await runWithClientIp(clientIp, () => next()));
});
