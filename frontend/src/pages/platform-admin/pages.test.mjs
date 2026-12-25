import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const usersPage = await readFile(new URL('./users.astro', import.meta.url), 'utf8');
const auditLogsPage = await readFile(new URL('./audit-logs.astro', import.meta.url), 'utf8');
const restaurantsPage = await readFile(new URL('./restaurants.astro', import.meta.url), 'utf8');
const overviewPage = await readFile(new URL('./index.astro', import.meta.url), 'utf8');
const dashboardLib = await readFile(new URL('../../lib/dashboard.ts', import.meta.url), 'utf8');

test('platform users page filters by waiter and uses cursor pagination', () => {
  assert.match(usersPage, /\{ value: 'waiter', label: 'Waiter' \}/);
  assert.match(usersPage, /const params = new URLSearchParams\(\{ per_page: '20' \}\);/);
  assert.match(usersPage, /if \(cursor\) params\.set\('cursor', cursor\);/);
  assert.match(usersPage, /parseCursorMeta/);
  assert.match(usersPage, /<CursorPagination/);
  assert.match(usersPage, /ariaLabel="User pagination"/);
  assert.doesNotMatch(usersPage, /pageParam/);
  assert.doesNotMatch(usersPage, /totalPages/);
  assert.doesNotMatch(usersPage, /buildQuery/);
  assert.doesNotMatch(usersPage, /meta\.current_page/);
});

test('platform audit logs page uses cursor pagination without page totals', () => {
  assert.match(auditLogsPage, /const params = new URLSearchParams\(\{ per_page: '25' \}\);/);
  assert.match(auditLogsPage, /if \(cursor\) params\.set\('cursor', cursor\);/);
  assert.match(auditLogsPage, /parseCursorMeta/);
  assert.match(auditLogsPage, /<CursorPagination/);
  assert.match(auditLogsPage, /ariaLabel="Audit log pagination"/);
  assert.doesNotMatch(auditLogsPage, /pageParam/);
  assert.doesNotMatch(auditLogsPage, /totalPages/);
  assert.doesNotMatch(auditLogsPage, /buildQuery/);
  assert.doesNotMatch(auditLogsPage, /meta\.current_page/);
});

test('platform restaurants page uses server status filtering and cursor pagination', () => {
  assert.match(restaurantsPage, /apiFetch<Restaurant\[\]>\(Astro\.cookies, `\/restaurants\?\$\{params\.toString\(\)\}`\)/);
  assert.match(restaurantsPage, /if \(statusFilter\) params\.set\('status', statusFilter\);/);
  assert.match(restaurantsPage, /if \(cursor\) params\.set\('cursor', cursor\);/);
  assert.match(restaurantsPage, /apiFetch<PlatformOverview>\(Astro\.cookies, '\/platform\/overview'\)/);
  assert.match(restaurantsPage, /parseCursorMeta/);
  assert.match(restaurantsPage, /<CursorPagination/);
  assert.match(restaurantsPage, /ariaLabel="Restaurant pagination"/);
  assert.doesNotMatch(restaurantsPage, /fetchAllRestaurants/);
  assert.doesNotMatch(restaurantsPage, /const filtered =/);
});

test('platform overview uses the aggregate overview endpoint', () => {
  assert.match(overviewPage, /apiFetch<PlatformOverview>\(Astro\.cookies, '\/platform\/overview'\)/);
  assert.match(overviewPage, /overview\?\.restaurant_counts/);
  assert.match(overviewPage, /overview\?\.pending_payments/);
  assert.match(overviewPage, /overview\?\.active_plans/);
  assert.match(overviewPage, /overview\?\.total_users/);
  assert.match(overviewPage, /overview\?\.recent_restaurants/);
  assert.doesNotMatch(overviewPage, /fetchAllRestaurants/);
  assert.doesNotMatch(overviewPage, /include_total/);
  assert.doesNotMatch(overviewPage, /apiFetch<SubscriptionPlan\[\]>/);
  assert.doesNotMatch(overviewPage, /\/platform\/users\?/);
  assert.doesNotMatch(dashboardLib, /fetchAllRestaurants/);
});

test('new platform pagination labels have Bangla translations', () => {
  for (const key of [
    'User pagination',
    'Audit log pagination',
    'Restaurant pagination',
    'Users on this page',
    'Could not load platform overview.',
    'Could not load restaurants.',
  ]) {
    assert.notEqual(translate('bn', key), key, `Missing Bangla translation for: ${key}`);
  }
});
