import assert from 'node:assert/strict';
import test from 'node:test';

const workflowData = await import('./order-workflow-data.ts').catch(() => null);

test('staff workflow snapshots include progress while excluding tracking credentials', () => {
  assert.ok(workflowData, 'workflow data projection is missing');
  const order = {
    id: 'order-1',
    order_number: 'ORD-1',
    tracking_token: 'private-tracking-token',
    status: 'preparing',
    kitchen_status: 'accepted',
    payment_status: 'unpaid',
    fulfillment_type: 'dine_in',
    table: { id: 'table-1', name: 'Table 1', status: 'occupied' },
    customer_name: 'Guest',
    currency: 'BDT',
    total: '620.00',
    placed_at: '2026-12-23T12:00:00.000Z',
    items: [{
      id: 'item-1',
      product_name: 'Burger',
      quantity: 2,
      special_instructions: 'Less spicy',
      preparation_status: 'preparing',
      served_quantity: 1,
      serving_status: 'partially_served',
      kitchen_tasks: [{ id: 'task-1', station_name: 'General Kitchen', status: 'preparing' }],
    }],
  };

  const snapshot = JSON.parse(workflowData.workflowOrderSnapshot([order]));
  assert.equal(snapshot[0].status, 'preparing');
  assert.equal(snapshot[0].items[0].served_quantity, 1);
  assert.equal(snapshot[0].items[0].kitchen_tasks[0].status, 'preparing');
  assert.equal(JSON.stringify(snapshot).includes('private-tracking-token'), false);
});

test('public tracking snapshots include payment and item progress changes', () => {
  assert.ok(workflowData, 'workflow data projection is missing');
  const order = {
    order_number: 'ORD-2',
    status: 'ready',
    payment_status: 'unpaid',
    fulfillment_type: 'dine_in',
    table: { name: 'Table 2', code: 'table02', status: 'occupied' },
    customer_name: 'Guest',
    currency: 'BDT',
    total: '250.00',
    placed_at: '2026-12-23T12:00:00.000Z',
    items: [{
      id: 'item-2',
      product_name: 'Coffee',
      quantity: 2,
      special_instructions: null,
      preparation_status: 'ready',
      served_quantity: 1,
      serving_status: 'partially_served',
      kitchen_tasks: [{ id: 'task-2', station_name: 'Beverage', status: 'ready' }],
    }],
  };

  const first = workflowData.workflowPublicOrderSnapshot(order);
  const second = workflowData.workflowPublicOrderSnapshot({
    ...order,
    items: [{ ...order.items[0], served_quantity: 2, serving_status: 'served' }],
  });
  assert.notEqual(first, second);
  assert.equal(first.includes('tracking_token'), false);
  assert.equal(first.includes('task-2'), false);
  assert.equal(first.includes('Beverage'), false);
});

test('public tracking snapshots refresh when an item becomes unavailable and order totals change', () => {
  const order = {
    order_number: 'ORD-3',
    status: 'confirmed',
    payment_status: 'unpaid',
    fulfillment_type: 'takeaway',
    table: null,
    customer_name: 'Guest',
    currency: 'BDT',
    subtotal: '30.00',
    total: '30.00',
    placed_at: '2026-12-23T12:00:00.000Z',
    items: [{
      id: 'item-3',
      product_name: 'Curry',
      quantity: 1,
      line_total: '10.00',
      unavailable: false,
      preparation_status: 'pending',
      served_quantity: 0,
      serving_status: 'pending',
    }],
  };

  const availableSnapshot = JSON.parse(workflowData.workflowPublicOrderSnapshot(order));
  const unavailableSnapshot = JSON.parse(workflowData.workflowPublicOrderSnapshot({
    ...order,
    subtotal: '20.00',
    total: '20.00',
    items: [{
      ...order.items[0],
      line_total: '0.00',
      unavailable: true,
      preparation_status: 'unavailable',
      serving_status: 'unavailable',
    }],
  }));

  assert.notEqual(JSON.stringify(availableSnapshot), JSON.stringify(unavailableSnapshot));
  assert.equal(unavailableSnapshot.subtotal, '20.00');
  assert.equal(unavailableSnapshot.total, '20.00');
  assert.equal(unavailableSnapshot.items[0].unavailable, true);
  assert.equal(unavailableSnapshot.items[0].line_total, '0.00');
  assert.equal(JSON.stringify(unavailableSnapshot).includes('reason'), false);
  assert.equal(JSON.stringify(unavailableSnapshot).includes('consent_method'), false);
});
