import assert from 'node:assert/strict';
import test from 'node:test';

const polling = await import('./workflow-polling.ts').catch(() => null);

test('workflow polling backs off exponentially and caps the retry interval', () => {
  assert.ok(polling, 'workflow polling utilities are missing');
  assert.deepEqual(
    [1, 2, 3, 4].map((failures) => polling.workflowRetryDelay(5_000, 30_000, failures)),
    [10_000, 20_000, 30_000, 30_000],
  );
});

test('workflow polling shares one in-flight request between concurrent callers', async () => {
  assert.ok(polling, 'workflow polling utilities are missing');
  let resolveFetch;
  let calls = 0;
  const poller = polling.createWorkflowPoller(
    () => {
      calls += 1;
      return new Promise((resolve) => {
        resolveFetch = resolve;
      });
    },
    () => {},
  );

  const first = poller.pollNow();
  const second = poller.pollNow();
  assert.equal(calls, 1);
  resolveFetch({ status: 'ok' });
  await Promise.all([first, second]);
  assert.equal(calls, 1);
});

test('workflow alerts respect sound preference and deduplicate event IDs', () => {
  assert.ok(polling, 'workflow polling utilities are missing');
  const deduper = polling.createEventDeduper(['initial-order']);

  assert.equal(polling.shouldPlayWorkflowAlert(true, 'initial-order', deduper), false);
  assert.equal(polling.shouldPlayWorkflowAlert(false, 'new-order', deduper), false);
  assert.equal(polling.shouldPlayWorkflowAlert(true, 'new-order', deduper), false);
  assert.equal(polling.shouldPlayWorkflowAlert(true, 'next-order', deduper), true);
  assert.equal(polling.shouldPlayWorkflowAlert(true, 'next-order', deduper), false);
});

test('sound alert IDs remain deduplicated after more than 256 later orders', () => {
  assert.ok(polling, 'workflow polling utilities are missing');
  const deduper = polling.createEventDeduper(['old-order'], null);

  for (let index = 0; index < 300; index += 1) {
    assert.equal(polling.shouldPlayWorkflowAlert(true, `new-order-${index}`, deduper), true);
  }

  assert.equal(polling.shouldPlayWorkflowAlert(true, 'old-order', deduper), false);
});

test('workflow sound preference persists the user selection', () => {
  assert.ok(polling, 'workflow polling utilities are missing');
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  assert.equal(polling.readSoundAlertsEnabled(storage), false);
  polling.writeSoundAlertsEnabled(storage, true);
  assert.equal(polling.readSoundAlertsEnabled(storage), true);
  polling.writeSoundAlertsEnabled(storage, false);
  assert.equal(polling.readSoundAlertsEnabled(storage), false);
});
