import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const helpers = await import('./action-helpers.ts').catch(() => null);
const actionRoute = await readFile(new URL('./action.ts', import.meta.url), 'utf8');

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

test('cancellation BFF payload requires and forwards reason and request source', () => {
  assert.ok(helpers, 'order action helpers are missing');
  assert.deepEqual(helpers.statusUpdateBody(form({
    status: 'cancelled',
    reason: 'Customer requested cancellation.',
    request_source: 'customer_request',
  })), {
    status: 'cancelled',
    reason: 'Customer requested cancellation.',
    request_source: 'customer_request',
  });
});

test('cancellation BFF rejects missing, short, overlong, or unsupported exception fields', () => {
  assert.ok(helpers, 'order action helpers are missing');
  assert.equal(helpers.statusUpdateBody(form({ status: 'cancelled', reason: '', request_source: 'staff_decision' })), null);
  assert.equal(helpers.statusUpdateBody(form({ status: 'cancelled', reason: 'ok', request_source: 'staff_decision' })), null);
  assert.equal(helpers.statusUpdateBody(form({
    status: 'cancelled',
    reason: 'x'.repeat(2001),
    request_source: 'staff_decision',
  })), null);
  assert.equal(helpers.statusUpdateBody(form({
    status: 'cancelled',
    reason: 'Customer requested cancellation.',
    request_source: 'tracking_token',
  })), null);
});

test('non-cancellation order status updates keep their existing minimal payload', () => {
  assert.ok(helpers, 'order action helpers are missing');
  assert.deepEqual(helpers.statusUpdateBody(form({ status: 'preparing' })), { status: 'preparing' });
});

test('the order action route forwards only the helper payload through the server-side API client', () => {
  assert.match(actionRoute, /statusUpdateBody\(form\)/);
  assert.match(actionRoute, /apiFetch\(\s*cookies/);
  assert.match(actionRoute, /method: 'PATCH'/);
  assert.doesNotMatch(actionRoute, /fetch\(['"`]https?:\/\//);
});
