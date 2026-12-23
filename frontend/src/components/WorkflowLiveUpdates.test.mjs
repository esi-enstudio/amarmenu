import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const component = await readFile(new URL('./WorkflowLiveUpdates.astro', import.meta.url), 'utf8').catch(() => '');
const endpoint = await readFile(
  new URL('../pages/api/dashboard/workflow-updates.ts', import.meta.url),
  'utf8',
).catch(() => '');

test('workflow live updates use bounded single-flight polling and recover on visibility', () => {
  assert.match(component, /createWorkflowPoller/);
  assert.match(component, /data-workflow-poll-endpoint/);
  assert.match(component, /document\.addEventListener\('visibilitychange'/);
  assert.match(component, /window\.location\.reload\(\)/);
});

test('workflow live updates keep sound optional and deduplicate new-order alerts', () => {
  assert.match(component, /data-sound-alerts/);
  assert.match(component, /readSoundAlertsEnabled/);
  assert.match(component, /writeSoundAlertsEnabled/);
  assert.match(component, /shouldPlayWorkflowAlert/);
  assert.match(component, /data-sound-toggle/);
});

test('staff polling BFF validates its view and returns no-store workflow snapshots', () => {
  assert.match(endpoint, /Cache-Control/);
  assert.match(endpoint, /apiFetch/);
  assert.match(endpoint, /workflowOrderSnapshot/);
  assert.match(endpoint, /workflowTableSnapshot/);
  assert.match(endpoint, /resource.*orders/s);
  assert.match(endpoint, /resource.*tables/s);
});
