import type { APIRoute } from 'astro';
import { apiFetch, clearAuthToken, jsonResponse } from '../../../lib/api';
import { isSecureRequest } from '../../../lib/security-headers';

export const GET: APIRoute = async ({ request, cookies }) => {
  const { status, body } = await apiFetch(cookies, '/auth/me');
  if (status === 401) {
    clearAuthToken(cookies, isSecureRequest(request));
  }
  return jsonResponse(body, status);
};
