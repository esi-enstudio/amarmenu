import type { APIRoute } from 'astro';
import { apiFetch, clearAuthToken, jsonResponse } from '../../../lib/api';

export const GET: APIRoute = async ({ cookies }) => {
  const { status, body } = await apiFetch(cookies, '/auth/me');
  if (status === 401) {
    clearAuthToken(cookies);
  }
  return jsonResponse(body, status);
};
