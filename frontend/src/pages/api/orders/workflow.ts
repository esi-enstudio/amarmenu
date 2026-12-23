import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

const identifierPattern = /^[A-Za-z0-9-]{1,64}$/;
const orderSpecificIntents = new Set([
  'confirm_order',
  'accept_kitchen',
  'update_kitchen_task',
  'serve_item',
]);
const kitchenStatuses = new Set(['preparing', 'ready']);
const tableStatuses = new Set([
  'available',
  'occupied',
  'bill_requested',
  'payment_pending',
  'cleaning',
]);

type WorkflowAction = {
  path: string;
  method: 'POST' | 'PATCH';
  body?: Record<string, string | number>;
};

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

function actionFor(form: FormData, restaurantId: string, orderId: string): WorkflowAction | null {
  const intent = field(form, 'intent');
  const orderPath = `/restaurants/${encodeURIComponent(restaurantId)}/orders/${encodeURIComponent(orderId)}`;

  if (intent === 'confirm_order') {
    return { path: `${orderPath}/confirm`, method: 'POST' };
  }
  if (intent === 'accept_kitchen') {
    return { path: `${orderPath}/kitchen/accept`, method: 'POST' };
  }
  if (intent === 'update_kitchen_task') {
    const taskId = field(form, 'task_id');
    const status = field(form, 'status');
    if (!identifierPattern.test(taskId) || !kitchenStatuses.has(status)) return null;

    return {
      path: `${orderPath}/kitchen-tasks/${encodeURIComponent(taskId)}/status`,
      method: 'PATCH',
      body: { status },
    };
  }
  if (intent === 'serve_item') {
    const itemId = field(form, 'item_id');
    const quantity = Number(field(form, 'quantity'));
    if (
      !identifierPattern.test(itemId)
      || !Number.isInteger(quantity)
      || quantity < 1
    ) {
      return null;
    }

    return {
      path: `${orderPath}/items/${encodeURIComponent(itemId)}/servings`,
      method: 'POST',
      body: { quantity },
    };
  }
  if (intent === 'update_table_status') {
    const tableId = field(form, 'table_id');
    const status = field(form, 'status');
    if (!identifierPattern.test(tableId) || !tableStatuses.has(status)) return null;

    return {
      path: `/restaurants/${encodeURIComponent(restaurantId)}/tables/${encodeURIComponent(tableId)}/status`,
      method: 'PATCH',
      body: { status },
    };
  }

  return null;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const restaurantId = field(form, 'restaurant_id');
  const orderId = field(form, 'order_id');
  const fallback = orderId && identifierPattern.test(orderId)
    ? `/dashboard/orders/${encodeURIComponent(orderId)}?restaurant=${encodeURIComponent(restaurantId)}`
    : '/dashboard/orders';
  const back = safeBack(form.get('back_to'), fallback);

  if (!identifierPattern.test(restaurantId)) {
    return redirectTo('/dashboard/orders?error=Invalid%20restaurant.');
  }

  if (orderSpecificIntents.has(field(form, 'intent')) && !identifierPattern.test(orderId)) {
    return redirectTo(appendQuery(back, 'error', 'Invalid order.'));
  }

  const action = actionFor(form, restaurantId, orderId);
  if (!action) {
    return redirectTo(appendQuery(back, 'error', 'Invalid workflow action.'));
  }

  const { status, body } = await apiFetch(cookies, action.path, {
    method: action.method,
    ...(action.body ? { body: JSON.stringify(action.body) } : {}),
  });
  if (status < 200 || status >= 300) {
    return redirectTo(
      appendQuery(back, 'error', body.errors?.[0]?.message || 'Could not update order workflow.'),
    );
  }

  return redirectTo(appendQuery(back, 'notice', 'Order workflow updated.'));
};
