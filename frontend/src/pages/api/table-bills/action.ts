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

function knownErrorField(
  value: unknown,
  selectedPaymentOrders: string[] = [],
  intent = '',
): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (value === 'table_id') return 'table_id';
  if (value === 'order_ids' || value.startsWith('order_ids.')) return 'order_ids';
  if (value === 'method') return 'payment_method';
  if (value === 'amount') {
    if (intent === 'request_refund') return 'refund_amount';
    if (intent === 'record_adjustment') return 'adjustment_amount';
    return 'payment_amount';
  }
  if (value === 'reason') {
    if (intent === 'request_refund') return 'refund_reason';
    if (intent === 'record_adjustment') return 'adjustment_reason';
    if (intent === 'reject_refund') return 'decision_reason';
  }
  const allocationMatch = /^allocations\.(\d+)\.amount$/.exec(value);
  if (allocationMatch) {
    const orderId = selectedPaymentOrders[Number(allocationMatch[1])];
    if (orderId && identifierPattern.test(orderId)) return `allocation_amount_${orderId}`;
  }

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
        'bill_orders_cursor',
        'payments_cursor',
        'refunds_cursor',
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

function paymentOrderIds(form: FormData): string[] | null {
  const values = form.getAll('payment_order_ids[]');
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

function validAmount(value: string): boolean {
  return /^\d{1,10}(?:\.\d{1,2})?$/.test(value) && /[1-9]/.test(value);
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
  const selectedPaymentOrders = paymentOrderIds(form) ?? [];
  const submittedValues: Record<string, string> = {
    intent,
    table_id: tableId,
    bill_id: billId,
    order_ids: ids?.join(',') ?? '',
  };
  const stateKey = `counter_payment_action:${restaurantId}`;
  const fail = (message: string, errorField?: string): Response => {
    if (identifierPattern.test(restaurantId)) {
      const formKey = ['create_bill', 'append_orders'].includes(intent)
        ? `table_bill_action:${restaurantId}`
        : stateKey;
      stashFormState(session, formKey, submittedValues);
    }

    const target = appendQuery(back, 'error', message);
    return redirectTo(errorField ? appendQuery(target, 'error_field', errorField) : target);
  };

  if (!identifierPattern.test(restaurantId)) {
    return fail('A valid restaurant is required.');
  }

  let path: string;
  let payload: Record<string, unknown>;
  let requestHeaders: HeadersInit | undefined;
  let successMessage = 'Table bill updated.';
  if (intent === 'create_bill') {
    if (!ids) return fail('Select one or more eligible orders.', 'order_ids');
    if (!identifierPattern.test(tableId)) {
      return fail('A valid table is required.', 'table_id');
    }

    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills`;
    payload = { table_id: tableId, order_ids: ids };
  } else if (intent === 'append_orders') {
    if (!ids) return fail('Select one or more eligible orders.', 'order_ids');
    if (!identifierPattern.test(billId)) {
      return fail('Choose an open bill.');
    }

    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/${encodeURIComponent(billId)}/orders`;
    payload = { order_ids: ids };
  } else if (intent === 'record_payment') {
    const method = field(form, 'payment_method');
    const amount = field(form, 'amount');
    const paymentIds = paymentOrderIds(form);
    const idempotencyKey = field(form, 'idempotency_key');
    for (const orderId of paymentIds ?? []) {
      submittedValues[`allocation_amount_${orderId}`] = field(form, `allocation_amount_${orderId}`);
    }
    Object.assign(submittedValues, {
      payment_method: method,
      amount,
      payment_order_ids: paymentIds?.join(',') ?? '',
      idempotency_key: idempotencyKey,
      reference: field(form, 'reference'),
      notes: field(form, 'notes'),
    });
    if (!identifierPattern.test(billId)) return fail('Choose an open bill.');
    if (!['cash', 'bkash', 'nagad', 'card', 'other'].includes(method)) {
      return fail('Select a payment method.', 'payment_method');
    }
    if (!validAmount(amount)) return fail('A valid payment amount is required.', 'payment_amount');
    if (!paymentIds) {
      return fail('Select at least one order and enter its allocation amount.');
    }
    const allocations: Array<{ order_id: string; amount: string }> = [];
    for (const orderId of paymentIds) {
      const allocationAmount = field(form, `allocation_amount_${orderId}`);
      if (!validAmount(allocationAmount)) {
        return fail('Select at least one order and enter its allocation amount.', `allocation_amount_${orderId}`);
      }
      allocations.push({ order_id: orderId, amount: allocationAmount });
    }
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(idempotencyKey)) {
      return fail('A valid Idempotency-Key header is required.');
    }
    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/${encodeURIComponent(billId)}/payments`;
    payload = {
      method,
      amount,
      allocations,
      reference: field(form, 'reference'),
      notes: field(form, 'notes'),
    };
    requestHeaders = { 'Idempotency-Key': idempotencyKey };
    successMessage = 'Counter payment recorded.';
  } else if (intent === 'request_refund') {
    const allocationId = field(form, 'payment_allocation_id');
    const amount = field(form, 'amount');
    const reason = field(form, 'reason');
    const idempotencyKey = field(form, 'idempotency_key');
    Object.assign(submittedValues, {
      payment_allocation_id: allocationId,
      amount,
      reason,
      idempotency_key: idempotencyKey,
    });
    if (!identifierPattern.test(billId) || !identifierPattern.test(allocationId)) {
      return fail('Choose an open bill.');
    }
    if (!validAmount(amount)) return fail('A valid refund amount and reason are required.', 'refund_amount');
    if (reason.length < 3) return fail('A valid refund amount and reason are required.', 'refund_reason');
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(idempotencyKey)) {
      return fail('A valid Idempotency-Key header is required.');
    }
    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/${encodeURIComponent(billId)}/refund-requests`;
    payload = { payment_allocation_id: allocationId, amount, reason };
    requestHeaders = { 'Idempotency-Key': idempotencyKey };
    successMessage = 'Refund request submitted.';
  } else if (intent === 'approve_refund' || intent === 'reject_refund' || intent === 'record_refund') {
    const refundRequestId = field(form, 'refund_request_id');
    const reason = field(form, 'reason');
    Object.assign(submittedValues, { refund_request_id: refundRequestId, reason });
    if (!identifierPattern.test(billId) || !identifierPattern.test(refundRequestId)) {
      return fail('Choose an open bill.');
    }
    if (intent === 'reject_refund' && reason.length < 3) {
      return fail('Enter a reason for this decision.', 'decision_reason');
    }
    const action = intent === 'approve_refund' ? 'approve' : intent === 'reject_refund' ? 'reject' : 'record';
    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/${encodeURIComponent(billId)}/refund-requests/${encodeURIComponent(refundRequestId)}/${action}`;
    payload = intent === 'reject_refund' ? { reason } : {};
    successMessage = intent === 'approve_refund'
      ? 'Refund approved.'
      : intent === 'reject_refund'
        ? 'Refund rejected.'
        : 'Refund recorded.';
  } else if (intent === 'record_adjustment') {
    const paymentId = field(form, 'payment_id');
    const allocationId = field(form, 'payment_allocation_id');
    const amount = field(form, 'amount');
    const reason = field(form, 'reason');
    const idempotencyKey = field(form, 'idempotency_key');
    Object.assign(submittedValues, {
      payment_id: paymentId,
      payment_allocation_id: allocationId,
      amount,
      reason,
      idempotency_key: idempotencyKey,
    });
    if (!identifierPattern.test(billId) || !identifierPattern.test(paymentId) || !identifierPattern.test(allocationId)) {
      return fail('Choose an open bill.');
    }
    if (!validAmount(amount)) return fail('A valid adjustment amount and reason are required.', 'adjustment_amount');
    if (reason.length < 3) return fail('A valid adjustment amount and reason are required.', 'adjustment_reason');
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(idempotencyKey)) {
      return fail('A valid Idempotency-Key header is required.');
    }
    path = `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/${encodeURIComponent(billId)}/payments/${encodeURIComponent(paymentId)}/adjustments`;
    payload = { payment_allocation_id: allocationId, amount, reason };
    requestHeaders = { 'Idempotency-Key': idempotencyKey };
    successMessage = 'Payment adjustment recorded.';
  } else {
    return fail('Invalid bill action.');
  }

  const { status, body } = await apiFetch(cookies, path, {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: requestHeaders,
  });
  if (status < 200 || status >= 300) {
    return fail(
      body.errors?.[0]?.message || 'Could not update the table bill.',
      knownErrorField(body.errors?.[0]?.field, selectedPaymentOrders, intent),
    );
  }

  return redirectTo(appendQuery(back, 'notice', successMessage));
};
