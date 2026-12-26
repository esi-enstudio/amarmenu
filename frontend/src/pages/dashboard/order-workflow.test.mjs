import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const orderDetail = await readFile(new URL('./orders/[orderId].astro', import.meta.url), 'utf8');
const trackingPage = await readFile(new URL('../orders/[number].astro', import.meta.url), 'utf8');
const dashboardShell = await readFile(new URL('../../components/DashboardShell.astro', import.meta.url), 'utf8');
const orderAction = await readFile(new URL('../api/orders/action.ts', import.meta.url), 'utf8');
const actionHelpers = await readFile(new URL('../api/orders/action-helpers.ts', import.meta.url), 'utf8');
const workflowData = await readFile(new URL('../../lib/order-workflow-data.ts', import.meta.url), 'utf8');
const workflowRoute = await readFile(new URL('../api/orders/workflow.ts', import.meta.url), 'utf8');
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
  assert.match(kitchenPage, /task\.status !== 'ready' && task\.status !== 'cancelled'/);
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
  assert.match(actionHelpers, /confirm_order/);
  assert.match(actionHelpers, /\$\{orderPath\}\/confirm/);
  assert.match(actionHelpers, /\/kitchen\/accept/);
  assert.match(actionHelpers, /kitchen-tasks\/\$\{encodeURIComponent\(taskId\)\}\/status/);
  assert.match(actionHelpers, /items\/\$\{encodeURIComponent\(itemId\)\}\/servings/);
  assert.match(workflowAction, /safeBack/);
});

test('workflow BFF rejects order-scoped actions without a valid order identifier', () => {
  assert.match(workflowRoute, /orderSpecificIntents\.has\(field\(form, 'intent'\)\)/);
  assert.match(workflowAction, /!identifierPattern\.test\(orderId\)/);
});

test('orders BFF forwards status updates and preserves safe return paths', () => {
  assert.match(orderAction, /intent !== 'update_status'/);
  assert.match(orderAction, /method: 'PATCH'/);
  assert.match(orderAction, /\/orders\/\$\{encodeURIComponent\(orderId\)\}\/status/);
  assert.match(orderAction, /Could not update order status\./);
  assert.match(orderAction, /Order status updated\./);
});

test('order exception BFF forms preserve submitted values and identify field errors', () => {
  assert.match(orderAction, /stashFormState\(session/);
  assert.match(workflowRoute, /stashFormState\(\s*session/);
  assert.match(orderAction, /error_field/);
  assert.match(workflowRoute, /error_field/);
  assert.match(orderDetail, /consumeFormState\(Astro\.session/);
  assert.match(orderDetail, /aria-invalid/);
  assert.match(orderDetail, /aria-describedby/);
  assert.match(orderDetail, /name="reason"/);
  assert.match(orderDetail, /cancelValues\.request_source/);
});

test('staff can submit reasoned rejection, cancellation, and unavailable-item actions', () => {
  for (const intent of ['reject_order', 'update_status', 'mark_item_unavailable']) {
    assert.ok(orderDetail.includes(`name="intent" value="${intent}"`), `missing ${intent} form`);
  }
  assert.match(orderDetail, /const canReject =\s*\['owner', 'manager', 'waiter'\]\.includes\(role\)/);
  assert.match(orderDetail, /<FormField/);
  assert.match(orderDetail, /consent_method/);
  assert.match(orderDetail, /data-confirm-tone="danger"/);
  assert.match(orderDetail, /item\.unavailable/);
});

test('public tracking displays adjusted unavailable lines without mutation or private details', () => {
  assert.match(trackingPage, /item\.unavailable/);
  assert.match(trackingPage, /item\.line_total/);
  assert.doesNotMatch(trackingPage, /method="post"/);
  assert.doesNotMatch(trackingPage, /item\.reason|item\.consent_method|item\.actor/);
  assert.match(workflowData, /subtotal: order\.subtotal/);
  assert.match(workflowData, /unavailable: item\.unavailable/);
  assert.match(workflowData, /line_total: item\.line_total/);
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
    'Order workflow updated.',
    'Could not update order status.',
    'Update order status',
    'This order has reached a final status.',
    'Your role can view orders but cannot change their status.',
    'New order alerts and payment updates will appear here.',
    'Orders excluding rejected or cancelled orders',
  ]) {
    assert.notEqual(translate('bn', message), message, message);
  }
});
