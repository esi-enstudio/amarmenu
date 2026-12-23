import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function jsonNoStore(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export const GET: APIRoute = async ({ cookies, url }) => {
  const restaurantId = url.searchParams.get('restaurant')?.trim() ?? '';
  if (!restaurantId) return jsonNoStore({ message: 'A restaurant is required.' }, 400);

  try {
    const { status, body } = await apiFetch<{ placed_count?: number }>(
      cookies,
      `/restaurants/${encodeURIComponent(restaurantId)}/orders/summary`,
    );
    if (status < 200 || status >= 300 || !body.data) {
      return jsonNoStore(
        { message: body.errors?.[0]?.message || 'Could not load order count.' },
        status >= 400 ? status : 502,
      );
    }

    return jsonNoStore({
      placed_count: Number(body.data.placed_count ?? 0) || 0,
    });
  } catch {
    return jsonNoStore({ message: 'Could not load order count.' }, 502);
  }
};
