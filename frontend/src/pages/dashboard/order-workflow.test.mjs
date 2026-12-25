import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const orderDetail = await readFile(new URL('./orders/[orderId].astro', import.meta.url), 'utf8');
const dashboardShell = await readFile(new URL('../../components/DashboardShell.astro', import.meta.url), 'utf8');
const orderAction = await readFile(new URL('../api/orders/action.ts', import.meta.url), 'utf8');
const ordersCountRoute = await readFile(new URL('../api/dashboard/orders-count.ts', import.meta.url), 'utf8');
const kitchenPage = await readFile(new URL('./kitchen.astro', import.meta.url), 'utf8').catch(() => '');
const servingPage = await readFile(new URL('./serving.astro', import.meta.url), 'utf8').catch(() => '');
const workflowAction = await readFile(new URL('../api/orders/workflow.ts', import.meta.url), 'utf8').catch(() => '');

test('order confirmation and kitchen acceptance remain separate actions', () => {
  assert.match(orderDetail, /name="intent" value="confirm_order"/);
  assert.match(orderDetail, /name="intent" value="accept_kitchen"/);
  assert.match(orderDetail, /kitchen_status/);
  assert.doesNotMatch(orderDetail, /statusActionsByStatus/);
});

test('opening the order detail page marks the order opened through an explicit POST action', () => {
  assert.match(orderDetail, /orders\/\$\{encodeURIComponent\(orderId\)\}\/open/);
  assert.match(orderDetail, /method: 'POST'/);
});

test('Kitchen Display supports kitchen-role acceptance and item-task preparation', () => {
  assert.match(kitchenPage, /'owner', 'manager', 'kitchen'\]\.includes\(role\)/);
  assert.match(kitchenPage, /name="intent" value="accept_kitchen"/);
  assert.match(kitchenPage, /name="intent" value="update_kitchen_task"/);
  assert.match(kitchenPage, /task\.station_name/);
  assert.match(kitchenPage, /special_instructions/);
});

test('waiter serving supports partial item quantities and role-gated actions', () => {
  assert.match(servingPage, /'owner', 'manager', 'waiter'/);
  assert.match(servingPage, /name="intent" value="serve_item"/);
  assert.match(servingPage, /max=\{remainingQuantity\}/);
  assert.match(servingPage, /served_quantity/);
  assert.match(servingPage, /item\.serving_status \?\? 'pending'/);
});

test('workflow BFF maps authorized UI intents to explicit tenant-scoped API actions', () => {
  assert.match(workflowAction, /confirm_order/);
  assert.match(workflowAction, /\$\{orderPath\}\/confirm/);
  assert.match(workflowAction, /\/kitchen\/accept/);
  assert.match(workflowAction, /kitchen-tasks\/\$\{encodeURIComponent\(taskId\)\}\/status/);
  assert.match(workflowAction, /items\/\$\{encodeURIComponent\(itemId\)\}\/servings/);
  assert.match(workflowAction, /safeBack/);
});

test('workflow BFF rejects order-scoped actions without a valid order identifier', () => {
  assert.match(workflowAction, /orderSpecificIntents\.has\(field\(form, 'intent'\)\)/);
  assert.match(workflowAction, /!identifierPattern\.test\(orderId\)/);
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
