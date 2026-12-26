import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { stashFormState } from '../../../lib/form-state';
import { actionFor } from './action-helpers';

const identifierPattern = /^[A-Za-z0-9-]{1,64}$/;
const orderSpecificIntents = new Set([
  'confirm_order',
  'accept_kitchen',
  'update_kitchen_task',
  'serve_item',
  'reject_order',
  'mark_item_unavailable',
]);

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

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export const POST: APIRoute = async ({ request, cookies, session }) => {
  const form = await request.formData();
  const restaurantId = field(form, 'restaurant_id');
  const orderId = field(form, 'order_id');
  const intent = field(form, 'intent');
  const itemId = field(form, 'item_id');
  const fallback = orderId && identifierPattern.test(orderId)
    ? `/dashboard/orders/${encodeURIComponent(orderId)}?restaurant=${encodeURIComponent(restaurantId)}`
    : '/dashboard/orders';
  const back = safeBack(form.get('back_to'), fallback);

  const exceptionForm = intent === 'reject_order'
    ? 'reject'
    : intent === 'mark_item_unavailable' && identifierPattern.test(itemId)
      ? `unavailable:${itemId}`
      : null;
  const submittedValues = {
    reason: String(form.get('reason') ?? ''),
    request_source: field(form, 'request_source'),
    consent_method: field(form, 'consent_method'),
    item_id: itemId,
  };
  const saveExceptionForm = () => {
    if (exceptionForm) {
      stashFormState(
        session,
        `order_exception:${restaurantId}:${orderId}:${exceptionForm}`,
        submittedValues,
      );
    }
  };
  const addExceptionContext = (path: string, errorField?: string): string => {
    if (!exceptionForm) return path;
    let target = appendQuery(path, 'error_form', exceptionForm);
    if (errorField) target = appendQuery(target, 'error_field', errorField);
    return target;
  };

  if (!identifierPattern.test(restaurantId)) {
    return redirectTo('/dashboard/orders?error=Invalid%20restaurant.');
  }

  if (orderSpecificIntents.has(field(form, 'intent')) && !identifierPattern.test(orderId)) {
    return redirectTo(appendQuery(back, 'error', 'Invalid order.'));
  }

  const action = actionFor(form, restaurantId, orderId);
  if (!action) {
    saveExceptionForm();
    const invalidField = submittedValues.reason.trim().length < 3 || submittedValues.reason.length > 2000
      ? 'reason'
      : intent === 'mark_item_unavailable' && !identifierPattern.test(itemId)
        ? 'item_id'
        : intent === 'mark_item_unavailable' && !['phone', 'in_person'].includes(submittedValues.consent_method)
          ? 'consent_method'
          : ['reject_order', 'cancel_order'].includes(intent)
            && !['staff_decision', 'customer_request'].includes(submittedValues.request_source)
            ? 'request_source'
            : undefined;
    const invalidMessage = invalidField === 'reason'
      ? 'Enter a reason between 3 and 2,000 characters and choose a request source.'
      : invalidField === 'request_source'
        ? 'Choose a request source.'
        : invalidField === 'consent_method'
            ? 'Choose a consent method.'
            : invalidField === 'item_id'
              ? 'The selected item is not valid.'
              : 'Invalid workflow action.';
    return redirectTo(appendQuery(
      addExceptionContext(back, invalidField),
      'error',
      invalidMessage,
    ));
  }

  const { status, body } = await apiFetch(cookies, action.path, {
    method: action.method,
    ...(action.body ? { body: JSON.stringify(action.body) } : {}),
  });
  if (status < 200 || status >= 300) {
    saveExceptionForm();
    const firstError = body.errors?.[0];
    const backendField = firstError?.field;
    const errorField = ['reason', 'request_source', 'consent_method', 'item_id'].includes(backendField ?? '')
      ? backendField
      : undefined;
    const validationMessage = errorField === 'reason'
      ? 'Enter a reason between 3 and 2,000 characters and choose a request source.'
      : errorField === 'request_source'
        ? 'Choose a request source.'
        : errorField === 'consent_method'
          ? 'Choose a consent method.'
          : errorField === 'item_id'
            ? 'The selected item is not valid.'
            : undefined;
    const workflowMessage = firstError?.code === 'order_exception_conflict'
      ? 'The item cannot be marked unavailable after kitchen work, billing, payment, or serving has started, or when it is the last active item.'
      : firstError?.code === 'invalid_order_rejection'
        ? 'Only a placed or confirmed order can be rejected.'
        : undefined;
    return redirectTo(
      appendQuery(
        addExceptionContext(back, errorField),
        'error',
        validationMessage || workflowMessage || firstError?.message || 'Could not update order workflow.',
      ),
    );
  }

  return redirectTo(appendQuery(back, 'notice', 'Order workflow updated.'));
};
