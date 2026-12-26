const identifierPattern = /^[A-Za-z0-9-]{1,64}$/;
const reasonSources = new Set(['staff_decision', 'customer_request']);
const consentMethods = new Set(['phone', 'in_person']);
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

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function validReason(reason: string): boolean {
  return reason.length >= 3 && reason.length <= 2000;
}

function validRequestSource(source: string): boolean {
  return reasonSources.has(source);
}

function reasonedBody(form: FormData): Record<string, string> | null {
  const reason = field(form, 'reason');
  const requestSource = field(form, 'request_source');
  if (!validReason(reason) || !validRequestSource(requestSource)) return null;

  return { reason, request_source: requestSource };
}

export function statusUpdateBody(form: FormData): Record<string, string> | null {
  const status = field(form, 'status');
  if (!status) return null;
  if (status !== 'cancelled') return { status };

  const body = reasonedBody(form);
  return body ? { status, ...body } : null;
}

export function actionFor(
  form: FormData,
  restaurantId: string,
  orderId: string,
): WorkflowAction | null {
  if (!identifierPattern.test(restaurantId)) return null;

  const intent = field(form, 'intent');
  const orderScoped = new Set([
    'confirm_order',
    'accept_kitchen',
    'update_kitchen_task',
    'serve_item',
    'reject_order',
    'cancel_order',
    'mark_item_unavailable',
  ]);
  if (orderScoped.has(intent) && !identifierPattern.test(orderId)) return null;

  const orderPath = `/restaurants/${encodeURIComponent(restaurantId)}/orders/${encodeURIComponent(orderId)}`;

  if (intent === 'reject_order' || intent === 'cancel_order') {
    const body = reasonedBody(form);
    if (!body) return null;

    return intent === 'reject_order'
      ? { path: `${orderPath}/reject`, method: 'POST', body }
      : {
          path: `${orderPath}/status`,
          method: 'PATCH',
          body: { status: 'cancelled', ...body },
        };
  }

  if (intent === 'mark_item_unavailable') {
    const itemId = field(form, 'item_id');
    const reason = field(form, 'reason');
    const consentMethod = field(form, 'consent_method');
    if (
      !identifierPattern.test(itemId)
      || !validReason(reason)
      || !consentMethods.has(consentMethod)
    ) {
      return null;
    }

    return {
      path: `${orderPath}/items/${encodeURIComponent(itemId)}/unavailable`,
      method: 'POST',
      body: { reason, consent_method: consentMethod },
    };
  }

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
    if (!identifierPattern.test(itemId) || !Number.isInteger(quantity) || quantity < 1) {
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
