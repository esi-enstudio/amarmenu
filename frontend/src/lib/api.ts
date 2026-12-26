import type { AstroCookies } from 'astro';
import { getClientIp } from './request-context.ts';
import { isSecureCookie } from './cookie-security.ts';

declare const process: { env: Record<string, string | undefined> };

export type ApiEnvelope<T> = {
  data: T | null;
  meta: Record<string, unknown> | null;
  errors: Array<{ code: string; message: string; field?: string }> | null;
};

export const AUTH_COOKIE = 'amarmenu_auth';

function importMetaEnv(name: 'API_BASE_URL' | 'PROD'): string | boolean | undefined {
  const env = typeof import.meta.env === 'undefined' ? undefined : import.meta.env;
  return env?.[name];
}

function apiBase(): string {
  return process.env.API_BASE_URL || String(importMetaEnv('API_BASE_URL') || '') || 'http://localhost:8080/api/v1';
}

export function storageAssetUrl(path: string): string {
  const base = apiBase();
  const origin = new URL(base).origin;
  return `${origin}/storage/${path.replace(/^\/+/, '')}`;
}

export function authCookieOptions(secure = false) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: secure || isSecureCookie(process.env.APP_ORIGIN, Boolean(importMetaEnv('PROD'))),
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  };
}

export function getAuthToken(cookies: AstroCookies): string | null {
  return cookies.get(AUTH_COOKIE)?.value ?? null;
}

export function setAuthToken(cookies: AstroCookies, token: string, secure = false): void {
  cookies.set(AUTH_COOKIE, token, authCookieOptions(secure));
}

export function clearAuthToken(cookies: AstroCookies, secure = false): void {
  cookies.set(AUTH_COOKIE, '', { ...authCookieOptions(secure), maxAge: 0 });
}

export async function apiFetch<T>(
  cookies: AstroCookies,
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const token = getAuthToken(cookies);
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const clientIp = getClientIp();
  if (clientIp) {
    headers.set('X-Forwarded-For', clientIp);
  }

  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });

  const body = (await res
    .json()
    .catch(() => ({ data: null, meta: null, errors: [{ code: 'invalid_json', message: 'Invalid server response.' }] }))) as ApiEnvelope<T>;
  return { status: res.status, body };
}

export async function publicApiFetchResponse(
  path: string,
  init: RequestInit = {},
  cartToken?: string | null,
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (cartToken) {
    headers.set('X-Cart-Token', cartToken);
  }
  const clientIp = getClientIp();
  if (clientIp) {
    headers.set('X-Forwarded-For', clientIp);
  }

  return fetch(`${apiBase()}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });
}

export async function publicApiFetch<T>(
  path: string,
  init: RequestInit = {},
  cartToken?: string | null,
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const res = await publicApiFetchResponse(path, init, cartToken);
  const body = (await res
    .json()
    .catch(() => ({ data: null, meta: null, errors: [{ code: 'invalid_json', message: 'Invalid server response.' }] }))) as ApiEnvelope<T>;
  return { status: res.status, body };
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
