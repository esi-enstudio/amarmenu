import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function safeBack(value: unknown): string {
  const path = typeof value === 'string' ? value : '';
  return path.startsWith('/platform-admin/payments') && !path.startsWith('//') && !path.includes('\\')
    ? path
    : '/platform-admin/payments';
}

function withMessage(path: string, key: 'error' | 'notice', message: string): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${key}=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const id = String(form.get('id') || '');
  const returnTo = safeBack(form.get('return_to'));
  const back = (key: 'error' | 'notice', message: string) => redirectTo(withMessage(returnTo, key, message));

  if (!id) return back('error', 'Missing payment.');
  if (!['verify_payment', 'reject_payment'].includes(intent)) return back('error', 'Unknown action.');

  if (intent === 'verify_payment') {
    const notes = String(form.get('notes') || '').trim();
    const { status, body } = await apiFetch(cookies, `/platform/payments/${encodeURIComponent(id)}/verify`, {
      method: 'POST',
      body: JSON.stringify(notes ? { notes } : {}),
    });
    if (status < 200 || status >= 300) {
      return back('error', body.errors?.[0]?.message || 'Could not verify payment.');
    }
    return back('notice', 'Payment verified and plan activated.');
  }

  const reason = String(form.get('reason') || '').trim();
  if (!reason) return back('error', 'Please provide a reason for rejection.');
  const { status, body } = await apiFetch(cookies, `/platform/payments/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  if (status < 200 || status >= 300) {
    return back('error', body.errors?.[0]?.message || 'Could not reject payment.');
  }
  return back('notice', 'Payment rejected.');
};
