import type { APIRoute } from 'astro';
import { apiFetch, clearAuthToken, jsonResponse } from '../../../lib/api';

export const POST: APIRoute = async ({ request, cookies }) => {
  const { status, body } = await apiFetch(cookies, '/auth/logout', { method: 'POST' });
  clearAuthToken(cookies);
  if ((request.headers.get('accept') || '').includes('text/html')) {
    return new Response(null, { status: 303, headers: { Location: '/login' } });
  }
  return jsonResponse(status >= 200 && status < 300 ? body : { data: { logged_out: true }, meta: null, errors: null }, 200);
};
