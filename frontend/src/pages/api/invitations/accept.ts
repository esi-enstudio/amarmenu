import type { APIRoute } from 'astro';
import { apiFetch, jsonResponse } from '../../../lib/api';

export const POST: APIRoute = async ({ request, cookies }) => {
  const payload = await request.json().catch(() => ({}));
  const { status, body } = await apiFetch(cookies, '/auth/invitations/accept', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return jsonResponse(body, status);
};
