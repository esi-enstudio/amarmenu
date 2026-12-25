import type { APIRoute } from 'astro';
import { apiFetch, jsonResponse, setAuthToken } from '../../../lib/api';
import { isSecureRequest } from '../../../lib/security-headers';

export const POST: APIRoute = async ({ request, cookies }) => {
  const payload = await request.json().catch(() => ({}));
  const { status, body } = await apiFetch<{ user: unknown; restaurant: unknown; token: string }>(cookies, '/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (status === 201 && body.data?.token) {
    setAuthToken(cookies, body.data.token, isSecureRequest(request));
    return jsonResponse({ data: { user: body.data.user, restaurant: body.data.restaurant }, meta: null, errors: null }, 201);
  }

  return jsonResponse(body, status);
};
