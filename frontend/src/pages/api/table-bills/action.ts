import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { stashFormState } from '../../../lib/form-state';

const identifierPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function knownErrorField(value: unknown): 'table_id' | 'order_ids' | undefined {
  if (typeof value !== 'string') return undefined;
  if (value === 'table_id') return 'table_id';
  if (value === 'order_ids' || value.startsWith('order_ids.')) return 'order_ids';
  return undefined;
}

function safeBack(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || value.includes('\\')) return fallback;

  try {
    const url = new URL(value, 'http://amarmenu.local');
    if (url.origin === 'http://amarmenu.local' && url.pathname === '/dashboard/bills') {
      const params = new URLSearchParams();
      const allowedKeys = new Set([
        'restaurant',
        'table_id',
        'bill',
        'cursor',
        'tables_cursor',
        'orders_cursor',
      ]);
      for (const [key, entry] of url.searchParams) {
        if (!allowedKeys.has(key) || entry.length > 1024) continue;
        if (['restaurant', 'table_id', 'bill'].includes(key) && !identifierPattern.test(entry)) continue;
        params.set(key, entry);
      }

      const query = params.toString();
      return `${url.pathname}${query ? `?${query}` : ''}${url.hash}`;
    }
  } catch {
    return fallback;
  }

  return fallback;
}

function appendQuery(path: string, key: string, value: string): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

function orderIds(form: FormData): string[] | null {
  const values = form.getAll('order_ids[]');
  if (values.length < 1 || values.length > 100) return null;

  const ids: string[] = [];
  for (const value of values) {
    if (typeof value !== 'string') return null;
    const id = value.trim();
    if (!identifierPattern.test(id)) return null;
    ids.push(id);
  }

  return new Set(ids).size === ids.length ? ids : null;
}

export const POST: APIRoute = async ({ request, cookies, session }) => {
  const form = await request.formData();
  const restaurantId = field(form, 'restaurant_id');
  const fallback = restaurantId && identifierPattern.test(restaurantId)
    ? `/dashboard/bills?restaurant=${encodeURIComponent(restaurantId)}`
    : '/dashboard/bills';
  const back = safeBack(form.get('back_to'), fallback);
  const intent = field(form, 'intent');
  const ids = orderIds(form);
  const tableId = field(form, 'table_id');
  const billId = field(form, 'bill_id');
  const submittedValues = {
    intent,
    table_id: tableId,
    bill_id: billId,
    order_ids: ids?.join(',') ?? '',
  };
  const fail = (message: string, errorField?: 'table_id' | 'order_ids'): Response => {
    if (identifierPattern.test(restaurantId)) {
      stashFormState(session, `table_bill_action:${restaurantId}`, submittedValues);
    }

    const target = appendQuery(back, 'error', message);
    return redirectTo(errorField ? appendQuery(target, 'error_field', errorField) : target);
  };

  if (!identifierPattern.test(restaurantId)) {
    return fail('A valid restaurant is required.');
  }
  if (!ids) {
    return fail('Select one or more eligible orders.', 'order_ids');
  }

  let path: string;
  let payload: Record<string, string | string[]>;
  if (intent === 'create_bill') {
    if (!identifierPattern.test(tableId)) {
      return fail('A valid table is required.', 'table_id');
    }

    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills`;
    payload = { table_id: tableId, order_ids: ids };
  } else if (intent === 'append_orders') {
    if (!identifierPattern.test(billId)) {
      return fail('Choose an open bill.');
    }

    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/${encodeURIComponent(billId)}/orders`;
    payload = { order_ids: ids };
  } else {
    return fail('Invalid bill action.');
  }

  const { status, body } = await apiFetch(cookies, path, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (status < 200 || status >= 300) {
    return fail(
      body.errors?.[0]?.message || 'Could not update the table bill.',
      knownErrorField(body.errors?.[0]?.field),
    );
  }

  return redirectTo(appendQuery(back, 'notice', 'Table bill updated.'));
};
