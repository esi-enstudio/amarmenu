import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const component = await readFile(new URL('./WorkflowLiveUpdates.astro', import.meta.url), 'utf8').catch(() => '');
const endpoint = await readFile(
  new URL('../pages/api/dashboard/workflow-updates.ts', import.meta.url),
  'utf8',
).catch(() => '');
const trackingPage = await readFile(
  new URL('../pages/orders/[number].astro', import.meta.url),
  'utf8',
).catch(() => '');
const i18n = await import('../lib/i18n.ts').catch(() => null);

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

test('staff realtime starts only after polling and disconnects without changing customer tracking', () => {
  const pollerStart = component.indexOf('poller.start()');
  const realtimeImport = component.indexOf("import('../lib/realtime-client')");
  assert.ok(pollerStart >= 0);
  assert.ok(realtimeImport > pollerStart);
  assert.match(component, /restaurantId\?: string/);
  assert.match(component, /audience\?:[^;]+reports/);
  assert.match(component, /createEventDeduper\(initialOrderIds, null\)/);
  assert.match(component, /poller\.pollNow\(\)/);
  assert.match(component, /window\.addEventListener\('pagehide'[\s\S]*disconnect/);
  assert.match(component, /data-realtime-connecting/);
  assert.match(component, /data-realtime-connected/);
  assert.match(component, /data-realtime-unavailable/);
  const trackingComponent = trackingPage.match(/<WorkflowLiveUpdates[\s\S]*?\/>/)?.[0] ?? '';
  assert.match(trackingComponent, /endpoint=/);
  assert.doesNotMatch(trackingComponent, /restaurantId=|audience=/);
});

test('all live update and sound UI messages have Bangla translations', () => {
  assert.ok(i18n, 'translation module is missing');
  const messages = [
    'Live updates are active.',
    'Live updates are temporarily unavailable. Retrying automatically.',
    'The live update response was invalid.',
    'Connecting to live updates…',
    'Live connection connected.',
    'Live connection unavailable. Polling continues.',
    'Live connection authorization failed. Polling continues.',
    'Sound preference could not be saved.',
    'Sound alert could not be played.',
    'Enable sound alerts',
    'Disable sound alerts',
  ];

  for (const message of messages) {
    assert.notEqual(i18n.translate('bn', message), message, `${message} has no Bangla translation`);
  }
});

test('staff polling BFF validates its view and returns no-store workflow snapshots', () => {
  assert.match(endpoint, /Cache-Control/);
  assert.match(endpoint, /apiFetch/);
  assert.match(endpoint, /workflowOrderSnapshot/);
  assert.match(endpoint, /workflowTableSnapshot/);
  assert.match(endpoint, /resource.*orders/s);
  assert.match(endpoint, /resource.*tables/s);
  assert.match(endpoint, /resource.*reports/s);
  assert.match(endpoint, /reports\/financial-summary/);
});
