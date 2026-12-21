import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import type { PlatformNotificationsData } from '../../../lib/types';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function jsonNoStore(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function safeNext(raw: string): string {
  const value = raw.trim();
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/platform-admin';
}

export const GET: APIRoute = async ({ cookies, url }) => {
  const requestedLimit = Number(url.searchParams.get('limit') ?? 20);
  const limit = Math.min(50, Math.max(1, Number.isFinite(requestedLimit) ? Math.trunc(requestedLimit) : 20));
  const { status, body } = await apiFetch<PlatformNotificationsData>(
    cookies,
    `/platform/notifications?limit=${limit}`,
  );
  if (status < 200 || status >= 300 || !body.data) {
    return jsonNoStore({ items: [], unread_count: 0 }, status >= 400 ? status : 502);
  }
  return jsonNoStore({
    items: Array.isArray(body.data.items) ? body.data.items : [],
    unread_count: Number(body.data.unread_count ?? 0) || 0,
  });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const notificationId = String(form.get('notification_id') || '');
  const next = safeNext(String(form.get('next') || '/platform-admin'));
  const wantsJson = request.headers.get('accept')?.includes('application/json') ?? false;

  if (intent === 'read_all') {
    const { status, body } = await apiFetch<{ unread_count?: number }>(
      cookies,
      '/platform/notifications/read-all',
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    );
    if (wantsJson) {
      return jsonNoStore(
        { ok: status >= 200 && status < 300, unread_count: Number(body.data?.unread_count ?? 0) || 0 },
        status >= 200 && status < 300 ? 200 : status,
      );
    }
    return redirectTo(next);
  }

  if (intent === 'read' && notificationId) {
    const { status, body } = await apiFetch<{ unread_count?: number }>(
      cookies,
      `/platform/notifications/${encodeURIComponent(notificationId)}/read`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    );
    if (wantsJson) {
      return jsonNoStore(
        { ok: status >= 200 && status < 300, unread_count: Number(body.data?.unread_count ?? 0) || 0 },
        status >= 200 && status < 300 ? 200 : status,
      );
    }
    return redirectTo(next);
  }

  return wantsJson ? jsonNoStore({ ok: false }, 400) : redirectTo(next);
};
