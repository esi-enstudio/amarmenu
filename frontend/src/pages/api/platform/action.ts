import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function safeBack(value: unknown): string {
  const path = typeof value === 'string' ? value : '';
  return path.startsWith('/platform-admin/restaurants') && !path.startsWith('//') && !path.includes('\\')
    ? path
    : '/platform-admin/restaurants';
}

function withMessage(path: string, key: 'error' | 'notice', message: string): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${key}=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const returnTo = safeBack(form.get('return_to'));
  const back = (key: 'error' | 'notice', message: string) =>
    redirectTo(withMessage(returnTo, key, message));

  if (!rid) return back('error', 'Missing restaurant.');
  if (!['approve', 'reject', 'suspend', 'delete'].includes(intent)) return back('error', 'Unknown action.');

  if (intent === 'delete') {
    const { status, body } = await apiFetch(cookies, `/platform/restaurants/${encodeURIComponent(rid)}`, {
      method: 'DELETE',
    });
    if (status < 200 || status >= 300) return back('error', body.errors?.[0]?.message || 'Could not delete restaurant.');
    return back('notice', 'Restaurant permanently deleted.');
  }

  const { status, body } = await apiFetch(cookies, `/platform/restaurants/${encodeURIComponent(rid)}/${intent}`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  if (status < 200 || status >= 300) return back('error', body.errors?.[0]?.message || 'Could not update restaurant.');

  const notice =
    intent === 'approve'
      ? 'Restaurant approved.'
      : intent === 'reject'
        ? 'Restaurant rejected.'
        : 'Restaurant suspended.';
  return back('notice', notice);
};
