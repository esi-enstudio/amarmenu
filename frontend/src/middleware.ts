import { defineMiddleware } from 'astro:middleware';

const AUTH_COOKIE = 'amarmenu_auth';

export const onRequest = defineMiddleware(async (context, next) => {
  const token = context.cookies.get(AUTH_COOKIE)?.value;
  const { pathname } = context.url;

  const protectedPath = pathname.startsWith('/dashboard') || pathname.startsWith('/platform-admin');
  if (protectedPath && !token) {
    const url = new URL('/login', context.url);
    url.searchParams.set('next', pathname + context.url.search);
    return context.redirect(url.pathname + url.search);
  }

  if ((pathname === '/login' || pathname === '/register') && token) {
    return context.redirect('/dashboard');
  }

  return next();
});
