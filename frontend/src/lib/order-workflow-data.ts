import type {
  Order,
  PublicOrderTracking,
  RestaurantTable,
  TableBillEligibleOrder,
  TableBillSummary,
} from './types';

function itemWorkflowSnapshot(item: Order['items'] extends (infer Item)[] | undefined ? Item : never) {
  return {
    id: item.id,
    product_name: item.product_name,
    quantity: item.quantity,
    line_total: item.line_total,
    unavailable: item.unavailable ?? false,
    special_instructions: item.special_instructions ?? null,
    preparation_status: item.preparation_status ?? 'pending',
    served_quantity: item.served_quantity ?? 0,
    serving_status: item.serving_status ?? 'pending',
    kitchen_tasks: (item.kitchen_tasks ?? []).map((task) => ({
      id: task.id,
      station_name: task.station_name,
      status: task.status,
    })),
  };
}

export function workflowOrderSnapshot(orders: readonly Order[]): string {
  return JSON.stringify(orders.map((order) => ({
    id: order.id,
    order_number: order.order_number,
    status: order.status,
    kitchen_status: order.kitchen_status,
    payment_status: order.payment_status,
    fulfillment_type: order.fulfillment_type,
    table: order.table === null
      ? null
      : { id: order.table.id, name: order.table.name, status: order.table.status ?? null },
    customer_name: order.customer_name,
    currency: order.currency,
    subtotal: order.subtotal,
    total: order.total,
    placed_at: order.placed_at,
    items: (order.items ?? []).map(itemWorkflowSnapshot),
  })));
}

export function workflowTableSnapshot(tables: readonly RestaurantTable[]): string {
  return JSON.stringify(tables.map((table) => ({
    id: table.id,
    name: table.name,
    is_active: table.is_active,
    status: table.status,
  })));
}

export function workflowBillSnapshot(
  bills: readonly TableBillSummary[],
  eligibleOrders: readonly TableBillEligibleOrder[] = [],
): string {
  return JSON.stringify({
    bills: bills.map((bill) => ({
      id: bill.id,
      table_id: bill.restaurant_table_id,
      status: bill.status,
      orders_count: bill.orders_count,
      total: bill.total,
      paid_amount: bill.paid_amount,
      due_amount: bill.due_amount,
      updated_at: bill.updated_at,
    })),
    eligible_orders: eligibleOrders.map((order) => ({
      id: order.id,
      status: order.status,
      payment_status: order.payment_status,
      total: order.total,
      placed_at: order.placed_at,
    })),
  });
}

export function workflowPublicOrderSnapshot(order: PublicOrderTracking): string {
  return JSON.stringify({
    order_number: order.order_number,
    status: order.status,
    payment_status: order.payment_status,
    fulfillment_type: order.fulfillment_type,
    table: order.table === null
      ? null
      : { name: order.table.name, code: order.table.code, status: order.table.status ?? null },
    customer_name: order.customer_name,
    currency: order.currency,
    subtotal: order.subtotal,
    total: order.total,
    placed_at: order.placed_at,
    items: order.items.map((item) => ({
      product_name: item.product_name,
      quantity: item.quantity,
      line_total: item.line_total,
      unavailable: item.unavailable ?? false,
      special_instructions: item.special_instructions ?? null,
      preparation_status: item.preparation_status ?? 'pending',
      served_quantity: item.served_quantity ?? 0,
      serving_status: item.serving_status ?? 'pending',
    })),
  });
}
