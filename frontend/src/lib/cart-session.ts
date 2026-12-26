import type { AstroCookies } from 'astro';
import { isSecureCookie } from './cookie-security';

declare const process: { env: Record<string, string | undefined> };

export const CART_COOKIE = 'amarmenu_cart';

export function cartCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isSecureCookie(process.env.APP_ORIGIN, import.meta.env.PROD),
    path: '/',
    maxAge: 604800,
  };
}

export function getCartToken(cookies: AstroCookies): string | null {
  return cookies.get(CART_COOKIE)?.value ?? null;
}

export function setCartToken(cookies: AstroCookies, token: string): void {
  cookies.set(CART_COOKIE, token, cartCookieOptions());
}

export function clearCartToken(cookies: AstroCookies): void {
  cookies.set(CART_COOKIE, '', { ...cartCookieOptions(), maxAge: 0 });
}
