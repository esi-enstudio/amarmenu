import type { APIRoute } from 'astro';
import { jsonResponse, publicApiFetch } from '../../../lib/api';

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const params = new URLSearchParams();
  const email = (url.searchParams.get('email') || '').trim();
  const phone = (url.searchParams.get('phone') || '').trim();
  if (email) params.set('email', email);
  if (phone) params.set('phone', phone);

  const query = params.toString();
  const { status, body } = await publicApiFetch(`/public/account-availability${query ? `?${query}` : ''}`);
  return jsonResponse(body, status);
};
