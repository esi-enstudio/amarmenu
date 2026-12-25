import type { AstroCookies } from 'astro';

export const CART_COOKIE = 'amarmenu_cart';

export function cartCookieOptions(secure = false) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: secure || Boolean(typeof import.meta.env !== 'undefined' && import.meta.env.PROD),
    path: '/',
    maxAge: 604800,
  };
}

export function getCartToken(cookies: AstroCookies): string | null {
  return cookies.get(CART_COOKIE)?.value ?? null;
}

export function setCartToken(cookies: AstroCookies, token: string, secure = false): void {
  cookies.set(CART_COOKIE, token, cartCookieOptions(secure));
}

export function clearCartToken(cookies: AstroCookies, secure = false): void {
  cookies.set(CART_COOKIE, '', { ...cartCookieOptions(secure), maxAge: 0 });
}
