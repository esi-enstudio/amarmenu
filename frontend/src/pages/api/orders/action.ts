import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { stashFormState } from '../../../lib/form-state';
import { statusUpdateBody } from './action-helpers';

const identifierPattern = /^[A-Za-z0-9-]{1,64}$/;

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

export const POST: APIRoute = async ({ request, cookies, session }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const orderId = String(form.get('order_id') || '');
  const status = String(form.get('status') || '');
  const reason = String(form.get('reason') || '');
  const requestSource = String(form.get('request_source') || '');
  const defaultBack = orderId
    ? `/dashboard/orders/${encodeURIComponent(orderId)}?restaurant=${encodeURIComponent(rid)}`
    : `/dashboard/orders?restaurant=${encodeURIComponent(rid)}`;
  const back = safeBack(form.get('back_to'), defaultBack);

  if (intent !== 'update_status') return redirectTo(back);
  if (!identifierPattern.test(rid) || !identifierPattern.test(orderId)) {
    return redirectTo('/dashboard/orders');
  }

  const payload = statusUpdateBody(form);
  const isCancellation = status === 'cancelled';
  const saveCancellationForm = () => {
    if (isCancellation) {
      stashFormState(session, `order_cancel:${rid}:${orderId}`, { reason, request_source: requestSource });
    }
  };
  const withCancellationContext = (path: string, field?: string): string => {
    let target = appendQuery(path, 'error_form', 'cancel');
    if (field) target = appendQuery(target, 'error_field', field);
    return target;
  };

  if (!payload) {
    saveCancellationForm();
    const message = isCancellation
      ? 'Enter a reason between 3 and 2,000 characters and choose a request source.'
      : 'Invalid workflow action.';
    return redirectTo(appendQuery(
      isCancellation ? withCancellationContext(back, reason.trim().length >= 3 ? 'request_source' : 'reason') : back,
      'error',
      message,
    ));
  }

  const { status: responseStatus, body } = await apiFetch(
    cookies,
    `/restaurants/${encodeURIComponent(rid)}/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );

  if (responseStatus < 200 || responseStatus >= 300) {
    saveCancellationForm();
    const firstError = body.errors?.[0];
    const errorField = firstError?.field === 'reason' || firstError?.field === 'request_source'
      ? firstError.field
      : undefined;
    const message = errorField === 'reason'
      ? 'Enter a reason between 3 and 2,000 characters and choose a request source.'
      : errorField === 'request_source'
        ? 'Choose a request source.'
        : firstError?.code === 'invalid_order_cancellation'
          ? 'The order cannot be cancelled after serving, billing, or payment has started.'
          : firstError?.message || 'Could not update order status.';
    return redirectTo(
      appendQuery(
        isCancellation ? withCancellationContext(back, errorField) : back,
        'error',
        message,
      ),
    );
  }

  return redirectTo(appendQuery(back, 'notice', 'Order status updated.'));
};
