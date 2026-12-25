import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const staffPage = await readFile(new URL('./staff.astro', import.meta.url), 'utf8');
const staffAction = await readFile(new URL('../api/staff/action.ts', import.meta.url), 'utf8');

test('staff list uses server cursor pagination and summary stats', () => {
  assert.match(staffPage, /parseCursorMeta/);
  assert.match(staffPage, /const params = new URLSearchParams\(\{ per_page: '10' \}\);/);
  assert.match(staffPage, /if \(cursor\) params\.set\('cursor', cursor\);/);
  assert.match(staffPage, /\/members\/summary/);
  assert.match(staffPage, /memberSummary\.total_members/);
  assert.match(staffPage, /memberSummary\.active_members/);
  assert.match(staffPage, /<CursorPagination/);
  assert.match(staffPage, /ariaLabel="Staff pagination"/);
  assert.doesNotMatch(staffPage, /activeCount = members\.filter/);
});

test('staff removal uses the shared confirmation modal', () => {
  assert.match(staffPage, /data-confirm-title=\{t\('Remove team member'\)\}/);
  assert.match(staffPage, /data-confirm=\{t\('Remove this member from the restaurant\?'\)\}/);
  assert.match(staffPage, /data-confirm-label=\{t\('Remove'\)\}/);
  assert.match(staffPage, /data-confirm-tone="danger"/);
  assert.doesNotMatch(staffPage, /onsubmit=.*confirm/);
});

test('staff create form preserves values and marks the failing field', () => {
  assert.match(staffAction, /stashFormState\(session, `staff_member:\$\{rid\}`, submittedValues\)/);
  assert.match(staffAction, /body\.errors\?\.\[0\]\?\.field/);
  assert.match(staffPage, /consumeFormState\(Astro\.session, `staff_member:\$\{rid\}`\)/);
  assert.match(staffPage, /value=\{oldValues\.email \?\? ''\}/);
  assert.match(staffPage, /value=\{oldValues\.name \?\? ''\}/);
  assert.match(staffPage, /const submittedRole = oldValues\.role \?\? 'cashier';/);
  assert.match(staffPage, /selected=\{role === submittedRole\}/);
  assert.match(staffPage, /inlineErrorField === 'email'/);
  assert.match(staffPage, /inlineErrorField === 'name'/);
  assert.match(staffPage, /inlineErrorField === 'role'/);
  assert.doesNotMatch(staffAction, /params\.set\(key, value\)/);
  assert.doesNotMatch(staffPage, /sessionStorage/);
});

test('staff page new labels have Bangla translations', () => {
  for (const key of ['Remove team member', 'Staff pagination', 'Could not load staff members.']) {
    assert.notEqual(translate('bn', key), key, `Missing Bangla translation for: ${key}`);
  }
});
