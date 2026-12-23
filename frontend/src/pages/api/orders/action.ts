import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function safeBack(value: unknown, fallback: string): string {
  const path = typeof value === 'string' ? value : '';
  if (path.startsWith('/dashboard/') && !path.startsWith('//') && !path.includes('\\')) return path;
  return fallback;
}

function appendQuery(path: string, key: string, value: string): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const orderId = String(form.get('order_id') || '');
  const status = String(form.get('status') || '');
  const defaultBack = orderId
    ? `/dashboard/orders/${encodeURIComponent(orderId)}?restaurant=${encodeURIComponent(rid)}`
    : `/dashboard/orders?restaurant=${encodeURIComponent(rid)}`;
  const back = safeBack(form.get('back_to'), defaultBack);

  if (intent !== 'update_status') return redirectTo(back);
  if (!rid || !orderId) return redirectTo('/dashboard/orders');

  const { status: responseStatus, body } = await apiFetch(
    cookies,
    `/restaurants/${encodeURIComponent(rid)}/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  );

  if (responseStatus < 200 || responseStatus >= 300) {
    return redirectTo(
      appendQuery(back, 'error', body.errors?.[0]?.message || 'Could not update order status.'),
    );
  }

  return redirectTo(appendQuery(back, 'notice', 'Order status updated.'));
};
