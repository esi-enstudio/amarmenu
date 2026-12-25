import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const overviewPage = await readFile(new URL('./index.astro', import.meta.url), 'utf8');

test('dashboard overview uses server aggregate endpoints instead of the first orders page', () => {
  assert.match(overviewPage, /\/restaurants\/\$\{encodeURIComponent\(rid\)\}\/orders\/overview/);
  assert.match(overviewPage, /\/restaurants\/\$\{encodeURIComponent\(rid\)\}\/menu-categories\/summary/);
  assert.match(overviewPage, /\/restaurants\/\$\{encodeURIComponent\(rid\)\}\/menu-products\/summary/);
  assert.match(overviewPage, /overview\?\.today_orders/);
  assert.match(overviewPage, /overview\?\.total_orders/);
  assert.match(overviewPage, /overview\?\.today_revenue/);
  assert.match(overviewPage, /overview\?\.average_order_value/);
  assert.match(overviewPage, /overview\?\.pending_count/);
  assert.match(overviewPage, /overview\?\.status_counts/);
  assert.match(overviewPage, /overview\?\.day_counts/);
  assert.doesNotMatch(overviewPage, /orders\.filter\(/);
  assert.doesNotMatch(overviewPage, /apiFetch<Category\[\]>/);
  assert.doesNotMatch(overviewPage, /\/restaurants\/\$\{encodeURIComponent\(rid\)\}\/orders`/);
  assert.doesNotMatch(overviewPage, /\/restaurants\/\$\{encodeURIComponent\(rid\)\}\/menu-categories`/);
});

test('dashboard workflow live updates keep the recent orders snapshot and ids', () => {
  assert.match(overviewPage, /orders = overview\.recent_orders \?\? \[\];/);
  assert.match(overviewPage, /const workflowSnapshot = workflowOrderSnapshot\(orders\);/);
  assert.match(overviewPage, /<WorkflowLiveUpdates/);
  assert.match(overviewPage, /initialSnapshot=\{workflowSnapshot\}/);
  assert.match(overviewPage, /initialOrderIds=\{orders\.map\(\(order\) => order\.id\)\}/);
  assert.match(overviewPage, /resource=orders&restaurant=/);
});
