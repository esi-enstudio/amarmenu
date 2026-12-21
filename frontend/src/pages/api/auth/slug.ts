import type { APIRoute } from 'astro';
import { jsonResponse, publicApiFetch } from '../../../lib/api';

export const GET: APIRoute = async ({ request }) => {
  const name = (new URL(request.url).searchParams.get('name') || '').trim();
  const query = name ? `?name=${encodeURIComponent(name)}` : '';
  const { status, body } = await publicApiFetch(`/public/restaurant-slug${query}`);
  return jsonResponse(body, status);
};
