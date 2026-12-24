import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const billPage = await readFile(new URL('./bills.astro', import.meta.url), 'utf8').catch(() => '');
const dashboardShell = await readFile(new URL('../../components/DashboardShell.astro', import.meta.url), 'utf8');
const billAction = await readFile(new URL('../api/table-bills/action.ts', import.meta.url), 'utf8').catch(() => '');
const workflowUpdates = await readFile(new URL('../api/dashboard/workflow-updates.ts', import.meta.url), 'utf8');
const workflowData = await readFile(new URL('../../lib/order-workflow-data.ts', import.meta.url), 'utf8');
const billTypes = await readFile(new URL('../../lib/types.ts', import.meta.url), 'utf8');

test('cashier bills workspace is limited to Owner, Manager and Cashier roles', () => {
  assert.match(billPage, /'owner', 'manager', 'cashier'\]\.includes\(role\)/);
  assert.match(dashboardShell, /'owner', 'manager', 'cashier'\]\.includes\(role\)/);
  assert.match(dashboardShell, /key: 'bills', label: 'Bills'/);
});

test('bill workspace uses server-side pagination, selection, and polling', () => {
  assert.match(billPage, /CursorPagination/);
  assert.match(billPage, /eligible-orders/);
  assert.match(billPage, /table-bills\/\$\{encodeURIComponent\(selectedBillId\)\}\/orders/);
  assert.match(billPage, /selectedBillOrders\.map/);
  assert.match(billPage, /cursorKey="bill_orders_cursor"/);
  assert.match(billPage, /name="intent" value="create_bill"/);
  assert.match(billPage, /name="intent" value="append_orders"/);
  assert.match(billPage, /WorkflowLiveUpdates/);
  assert.match(billPage, /workflowBillSnapshot/);
  assert.match(workflowUpdates, /resource === 'bills'/);
  assert.match(workflowData, /workflowBillSnapshot/);
  assert.match(billTypes, /export type TableBill/);
  assert.match(billTypes, /paid_amount: string/);
  assert.match(billTypes, /due_amount: string/);
});

test('bill BFF accepts only safe create and append actions and keeps tenant auth server-side', () => {
  assert.match(billAction, /create_bill/);
  assert.match(billAction, /append_orders/);
  assert.match(billAction, /safeBack/);
  assert.match(billAction, /identifierPattern/);
  assert.match(billAction, /apiFetch/);
  assert.doesNotMatch(billAction, /fetch\(\s*['"`]https?:\/\//);
});

test('bill action failures preserve submitted table, bill, and order selections for correction', () => {
  assert.match(billAction, /stashFormState\(session, formKey, submittedValues\)/);
  assert.match(billAction, /table_bill_action:\$\{restaurantId\}/);
  assert.match(billAction, /order_ids: ids\?\.join\(','\)/);
  assert.match(billAction, /knownErrorField/);
  assert.match(billPage, /consumeFormState\(Astro\.session, `table_bill_action:\$\{rid\}`\)/);
  assert.match(billAction, /counter_payment_action:\$\{restaurantId\}/);
  assert.match(billPage, /consumeFormState\(Astro\.session, `counter_payment_action:\$\{rid\}`\)/);
  assert.match(billAction, /allocation_amount_\$\{orderId\}/);
  assert.match(billPage, /selectedOrderIds\.has\(order\.id\)/);
  assert.match(billPage, /aria-invalid={showCreateOrderFieldError \? 'true' : undefined}/);
  assert.match(billPage, /searchParams\.delete\(key\)/);
});

test('bill polling snapshot includes eligible orders as well as bill changes', () => {
  assert.match(workflowUpdates, /table-bills\/eligible-orders/);
  assert.match(workflowData, /eligible_orders:/);
  assert.match(billPage, /orders_cursor/);
});

test('phase 4 billing workspace supports manual payments and approval-gated refunds', () => {
  assert.match(billPage, /canRecordPayments/);
  assert.match(billPage, /canApproveRefunds/);
  assert.match(billPage, /canRecordRefunds/);
  assert.match(billPage, /name="intent" value="record_payment"/);
  assert.match(billPage, /name="intent" value="request_refund"/);
  assert.match(billPage, /name="intent" value="approve_refund"/);
  assert.match(billPage, /name="intent" value="record_refund"/);
  assert.match(billPage, /name="intent" value="reject_refund"/);
  assert.match(billPage, /name="intent" value="record_adjustment"/);
  assert.match(billPage, /Approved refund is awaiting manual payment\./);
  assert.match(billAction, /record_payment/);
  assert.match(billAction, /request_refund/);
  assert.match(billAction, /record_refund/);
  assert.match(billAction, /Idempotency-Key/);
  assert.match(billAction, /approve_refund/);
  assert.match(billAction, /reject_refund/);
  assert.match(billAction, /record_adjustment/);
});

test('all bill workspace labels have Bangla translations', () => {
  const missing = [];
  for (const [, message] of billPage.matchAll(/\bt\('([^']+)'\)/g)) {
    if (translate('bn', message) === message) missing.push(message);
  }
  if (translate('bn', 'Bill order pages') === 'Bill order pages') missing.push('Bill order pages');
  for (const message of [
    'Record manual refund',
    'Approved refund is awaiting manual payment.',
    'Refund recorded.',
  ]) {
    if (translate('bn', message) === message) missing.push(message);
  }
  assert.deepEqual([...new Set(missing)], []);
});
