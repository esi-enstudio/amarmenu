import { cookies } from 'next/headers';

export const AUTH_COOKIE = 'amarmenu_auth';

export function authCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  };
}

export async function getAuthToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(AUTH_COOKIE)?.value ?? null;
}

export async function setAuthToken(token: string): Promise<void> {
  const store = await cookies();
  store.set(AUTH_COOKIE, token, authCookieOptions());
}

export async function clearAuthToken(): Promise<void> {
  const store = await cookies();
  store.set(AUTH_COOKIE, '', { ...authCookieOptions(), maxAge: 0 });
}
