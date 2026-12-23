import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const tablePage = await readFile(new URL('./tables.astro', import.meta.url), 'utf8');
const trackingPage = await readFile(new URL('../orders/[number].astro', import.meta.url), 'utf8');
const ordersPage = await readFile(new URL('./orders.astro', import.meta.url), 'utf8');
const kitchenPage = await readFile(new URL('./kitchen.astro', import.meta.url), 'utf8');
const servingPage = await readFile(new URL('./serving.astro', import.meta.url), 'utf8');
const orderDetailPage = await readFile(new URL('./orders/[orderId].astro', import.meta.url), 'utf8');
const uiHelpers = await readFile(new URL('../../lib/ui.ts', import.meta.url), 'utf8');
const trackingRoute = await readFile(new URL('../api/orders/tracking.ts', import.meta.url), 'utf8').catch(() => '');

test('table dashboard paginates, polls and exposes guarded table workflow statuses', () => {
  assert.match(tablePage, /const perPage = 20/);
  assert.match(tablePage, /params\.set\('cursor', cursor\)/);
  assert.match(tablePage, /<CursorPagination/);
  assert.match(tablePage, /<WorkflowLiveUpdates/);
  assert.match(tablePage, /name="intent" value="update_table_status"/);
  assert.match(tablePage, /data-confirm-tone="danger"/);
  assert.doesNotMatch(tablePage, /onsubmit=.*confirm\(/);
  assert.match(tablePage, /'owner', 'manager', 'waiter'\]\.includes\(role\)/);
  for (const status of ['available', 'occupied', 'bill_requested', 'payment_pending', 'cleaning']) {
    assert.ok(tablePage.includes(`'${status}'`), `missing table status ${status}`);
  }
});

test('customer tracking polls token-scoped updates and displays item-level progress', () => {
  assert.match(trackingPage, /WorkflowLiveUpdates/);
  assert.match(trackingPage, /workflowPublicOrderSnapshot/);
  assert.match(trackingPage, /item\.preparation_status/);
  assert.match(trackingPage, /item\.serving_status/);
  assert.match(trackingPage, /item\.served_quantity/);
  assert.match(trackingPage, /api\/orders\/tracking/);
  assert.match(trackingRoute, /public\/orders\/\$\{encodeURIComponent\(orderNumber\)\}/);
  assert.match(trackingRoute, /Cache-Control/);
  assert.doesNotMatch(trackingRoute, /tracking_token\s*:/);
});

test('staff order dashboard polls with opt-in sound and offers every order status filter', () => {
  assert.match(ordersPage, /<WorkflowLiveUpdates/);
  assert.match(ordersPage, /alertNewOrders/);
  for (const status of ['placed', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'rejected', 'cancelled']) {
    assert.ok(ordersPage.includes(`'${status}'`), `missing order status ${status}`);
  }
});

test('order progress labels cover confirmation and terminal outcomes', () => {
  assert.match(uiHelpers, /status === 'confirmed'\) return 'Confirmed'/);
  assert.match(uiHelpers, /status === 'completed'\) return 'Completed'/);
  assert.match(uiHelpers, /status === 'rejected'\) return 'Rejected'/);
});

test('new workflow labels have Bangla translations', () => {
  for (const message of [
    'Kitchen Display System',
    'Waiter serving',
    'Ready to serve',
    'Quantity to serve',
    'Mark quantity served',
    'Table operations',
    'available',
    'occupied',
    'bill requested',
    'payment pending',
    'cleaning',
    'partially_served',
    'Confirmed',
    'Completed',
    'Rejected',
  ]) {
    assert.notEqual(translate('bn', message), message, message);
  }
});

test('all literal workflow page labels have Bangla translations', () => {
  const missing = [];
  for (const source of [tablePage, trackingPage, ordersPage, kitchenPage, servingPage, orderDetailPage]) {
    for (const [, message] of source.matchAll(/\bt\('([^']+)'\)/g)) {
      if (translate('bn', message) === message) missing.push(message);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});
