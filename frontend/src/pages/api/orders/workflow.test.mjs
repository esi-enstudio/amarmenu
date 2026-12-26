import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const helpers = await import('./action-helpers.ts').catch(() => null);
const workflowRoute = await readFile(new URL('./workflow.ts', import.meta.url), 'utf8');

const restaurantId = 'restaurant-123';
const orderId = 'order-456';

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function actionFor(...args) {
  assert.ok(helpers, 'order action helpers are missing');
  return helpers.actionFor(...args);
}

test('reject intent forwards a required reason to the tenant-scoped reject endpoint', () => {
  assert.deepEqual(actionFor(form({
    intent: 'reject_order',
    reason: 'The restaurant cannot fulfill this order.',
    request_source: 'staff_decision',
  }), restaurantId, orderId), {
    path: '/restaurants/restaurant-123/orders/order-456/reject',
    method: 'POST',
    body: {
      reason: 'The restaurant cannot fulfill this order.',
      request_source: 'staff_decision',
    },
  });
});

test('cancellation intent forwards its reason and request source to the status endpoint', () => {
  assert.deepEqual(actionFor(form({
    intent: 'cancel_order',
    reason: 'Customer requested cancellation.',
    request_source: 'customer_request',
  }), restaurantId, orderId), {
    path: '/restaurants/restaurant-123/orders/order-456/status',
    method: 'PATCH',
    body: {
      status: 'cancelled',
      reason: 'Customer requested cancellation.',
      request_source: 'customer_request',
    },
  });
});

test('unavailable-item intent validates item, reason, and consent before same-origin forwarding', () => {
  assert.deepEqual(actionFor(form({
    intent: 'mark_item_unavailable',
    item_id: 'item-789',
    reason: 'Customer confirmed item unavailable.',
    consent_method: 'phone',
  }), restaurantId, orderId), {
    path: '/restaurants/restaurant-123/orders/order-456/items/item-789/unavailable',
    method: 'POST',
    body: {
      reason: 'Customer confirmed item unavailable.',
      consent_method: 'phone',
    },
  });

  assert.equal(actionFor(form({
    intent: 'mark_item_unavailable',
    item_id: 'item/../other',
    reason: 'Customer confirmed item unavailable.',
    consent_method: 'phone',
  }), restaurantId, orderId), null);
});

test('exception intents reject missing reasons, invalid sources, and invalid consent', () => {
  assert.equal(actionFor(form({
    intent: 'reject_order',
    reason: ' ',
    request_source: 'staff_decision',
  }), restaurantId, orderId), null);
  assert.equal(actionFor(form({
    intent: 'cancel_order',
    reason: 'Customer requested cancellation.',
    request_source: 'unknown',
  }), restaurantId, orderId), null);
  assert.equal(actionFor(form({
    intent: 'mark_item_unavailable',
    item_id: 'item-789',
    reason: 'Customer confirmed item unavailable.',
    consent_method: 'sms',
  }), restaurantId, orderId), null);
  assert.equal(actionFor(form({
    intent: 'reject_order',
    reason: 'Customer requested rejection.',
    request_source: 'staff_decision',
  }), 'restaurant/other', orderId), null);
  assert.equal(actionFor(form({
    intent: 'cancel_order',
    reason: 'Customer requested cancellation.',
    request_source: 'staff_decision',
  }), restaurantId, 'order/other'), null);
  assert.equal(actionFor(form({
    intent: 'approve_refund',
  }), restaurantId, orderId), null);
});

test('workflow route sends only allowlisted actions through the server-side API client', () => {
  assert.match(workflowRoute, /actionFor\(form, restaurantId, orderId\)/);
  assert.match(workflowRoute, /apiFetch\(\s*cookies,\s*action\.path/);
  assert.doesNotMatch(workflowRoute, /fetch\(['"`]https?:\/\//);
});
