import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const orderDetail = await readFile(new URL('./orders/[orderId].astro', import.meta.url), 'utf8');
const dashboardShell = await readFile(new URL('../../components/DashboardShell.astro', import.meta.url), 'utf8');
const orderAction = await readFile(new URL('../api/orders/action.ts', import.meta.url), 'utf8');
const ordersCountRoute = await readFile(new URL('../api/dashboard/orders-count.ts', import.meta.url), 'utf8');

test('order details expose valid status transitions with confirmation for cancellation', () => {
  assert.match(orderDetail, /statusActionsByStatus/);
  assert.match(orderDetail, /label: 'Start preparing'/);
  assert.match(orderDetail, /label: 'Mark ready'/);
  assert.match(orderDetail, /label: 'Mark served'/);
  assert.match(orderDetail, /label: 'Cancel order'/);
  assert.match(orderDetail, /action="\/api\/orders\/action"/);
  assert.match(orderDetail, /name="intent" value="update_status"/);
  assert.match(orderDetail, /data-confirm-tone=\{action\.status === 'cancelled' \? 'danger' : undefined\}/);
  assert.doesNotMatch(orderDetail, /This screen is read-only for now/);
});

test('orders BFF forwards status updates and preserves safe return paths', () => {
  assert.match(orderAction, /intent !== 'update_status'/);
  assert.match(orderAction, /method: 'PATCH'/);
  assert.match(orderAction, /\/orders\/\$\{encodeURIComponent\(orderId\)\}\/status/);
  assert.match(orderAction, /Could not update order status\./);
  assert.match(orderAction, /Order status updated\./);
});

test('dashboard sidebar Orders badge polls the order summary endpoint', () => {
  assert.match(dashboardShell, /fetchPlacedOrderCount/);
  assert.match(dashboardShell, /data-orders-count-endpoint/);
  assert.match(dashboardShell, /data-orders-count-badge/);
  assert.match(dashboardShell, /\/api\/dashboard\/orders-count\?restaurant=/);
  assert.match(dashboardShell, /window\.setInterval/);
  assert.match(ordersCountRoute, /orders\/summary/);
  assert.match(ordersCountRoute, /'Cache-Control': 'no-store'/);
  assert.match(ordersCountRoute, /placed_count/);
});

test('owner notifications render order alerts with order detail links', () => {
  assert.match(dashboardShell, /item\.type === 'order\.placed'/);
  assert.match(dashboardShell, /New order alerts and payment updates will appear here\./);
  assert.match(dashboardShell, /dashboard\/orders\/\$\{encodeURIComponent\(item\.order_id\)\}/);
  assert.match(dashboardShell, /orderNotificationDescription/);
});

test('new order workflow strings are translated to Bangla', () => {
  for (const message of [
    'New order',
    'Start preparing',
    'Mark ready',
    'Mark served',
    'Cancel order',
    'Cancel this order? This action cannot be undone.',
    'Order status updated.',
    'Could not update order status.',
    'Update order status',
    'This order has reached a final status.',
    'Your role can view orders but cannot change their status.',
    'New order alerts and payment updates will appear here.',
  ]) {
    assert.notEqual(translate('bn', message), message, message);
  }
});
