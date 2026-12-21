import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function safeNext(raw: string): string {
  const value = raw.trim();
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/platform-admin';
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const notificationId = String(form.get('notification_id') || '');
  const next = safeNext(String(form.get('next') || '/platform-admin'));

  if (intent === 'read_all') {
    await apiFetch(cookies, '/platform/notifications/read-all', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return redirectTo(next);
  }

  if (intent === 'read' && notificationId) {
    await apiFetch(cookies, `/platform/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return redirectTo(next);
  }

  return redirectTo(next);
};
