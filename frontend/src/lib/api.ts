import { getAuthToken } from './session';

export type ApiEnvelope<T> = {
  data: T | null;
  meta: Record<string, unknown> | null;
  errors: Array<{ code: string; message: string; field?: string }> | null;
};

const API_BASE = process.env.API_BASE_URL || 'http://localhost:8080/api/v1';

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const token = await getAuthToken();
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });

  const body = (await res.json().catch(() => ({ data: null, meta: null, errors: [{ code: 'invalid_json', message: 'Invalid server response.' }] }))) as ApiEnvelope<T>;
  return { status: res.status, body };
}
