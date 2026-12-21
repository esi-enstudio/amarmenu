import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function safeBack(value: unknown, fallback: string): string {
  const path = typeof value === 'string' ? value : '';
  return path.startsWith('/dashboard/subscription') && !path.startsWith('//') && !path.includes('\\')
    ? path
    : fallback;
}

function withMessage(path: string, key: 'error' | 'notice', message: string): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${key}=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const fallback = `/dashboard/subscription${rid ? `?restaurant=${encodeURIComponent(rid)}` : ''}`;
  const returnTo = safeBack(form.get('return_to'), fallback);
  const back = (key: 'error' | 'notice', message: string) => redirectTo(withMessage(returnTo, key, message));

  if (!rid) return back('error', 'Missing restaurant.');
  if (intent !== 'submit_payment') return back('error', 'Unknown action.');

  const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/subscription/payments`, {
    method: 'POST',
    body: JSON.stringify({
      subscription_plan_id: String(form.get('subscription_plan_id') || ''),
      method: String(form.get('method') || ''),
      amount: Number(String(form.get('amount') || '0').trim() || 0),
      transaction_id: String(form.get('transaction_id') || '').trim(),
      sender_reference: String(form.get('sender_reference') || '').trim(),
      notes: String(form.get('notes') || '').trim() || null,
    }),
  });

  if (status < 200 || status >= 300) {
    return back('error', body.errors?.[0]?.message || 'Could not submit payment.');
  }

  return back('notice', 'Payment submitted for review.');
};
