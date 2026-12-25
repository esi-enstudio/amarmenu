import type { APIRoute } from 'astro';
import { apiFetch, jsonResponse, setAuthToken } from '../../../lib/api';
import { isSecureRequest } from '../../../lib/security-headers';

export const POST: APIRoute = async ({ request, cookies }) => {
  const payload = await request.json().catch(() => ({}));
  const { status, body } = await apiFetch<{ user: unknown; token: string }>(cookies, '/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (status === 200 && body.data?.token) {
    setAuthToken(cookies, body.data.token, isSecureRequest(request));
    return jsonResponse({ data: { user: body.data.user }, meta: null, errors: null }, 200);
  }

  return jsonResponse(body, status);
};
