import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import type { RestaurantNotificationsData } from '../../../lib/types';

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
    const { status, body } = await apiFetch<RestaurantNotificationsData>(
      cookies,
      `/restaurants/${encodeURIComponent(restaurantId)}/notifications`,
    );
    if (status < 200 || status >= 300 || !body.data) {
      return jsonNoStore(
        { message: body.errors?.[0]?.message || 'Could not load notifications.' },
        status >= 400 ? status : 502,
      );
    }

    return jsonNoStore({
      items: Array.isArray(body.data.items) ? body.data.items : [],
      unread_count: Number(body.data.unread_count ?? 0) || 0,
    });
  } catch {
    return jsonNoStore(
      { message: 'Could not load notifications.' },
      502,
    );
  }
};

export const POST: APIRoute = async ({ cookies, request }) => {
  let payload: { intent?: unknown; restaurant_id?: unknown; notification_id?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonNoStore({ message: 'Invalid notification request.' }, 400);
  }

  const restaurantId = typeof payload.restaurant_id === 'string' ? payload.restaurant_id.trim() : '';
  const intent = typeof payload.intent === 'string' ? payload.intent : '';
  const notificationId = typeof payload.notification_id === 'string' ? payload.notification_id.trim() : '';
  if (!restaurantId) return jsonNoStore({ message: 'A restaurant is required.' }, 400);

  let path = `/restaurants/${encodeURIComponent(restaurantId)}/notifications`;
  if (intent === 'read_all') {
    path += '/read-all';
  } else if (intent === 'read' && notificationId) {
    path += `/${encodeURIComponent(notificationId)}/read`;
  } else {
    return jsonNoStore({ message: 'Invalid notification request.' }, 400);
  }

  try {
    const { status, body } = await apiFetch<{ unread_count?: number; notification?: unknown }>(
      cookies,
      path,
      { method: 'POST', body: JSON.stringify({}) },
    );
    if (status < 200 || status >= 300 || !body.data) {
      return jsonNoStore(
        { message: body.errors?.[0]?.message || 'Could not update notification.' },
        status >= 400 ? status : 502,
      );
    }

    return jsonNoStore({
      ok: true,
      notification: body.data.notification,
      unread_count: Number(body.data.unread_count ?? 0) || 0,
    });
  } catch {
    return jsonNoStore({ message: 'Could not update notification.' }, 502);
  }
};
