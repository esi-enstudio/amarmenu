import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const modalSource = await readFile(new URL('./ConfirmModal.astro', import.meta.url), 'utf8');
const confirmActions = [...modalSource.matchAll(/<button\b([^>]*)>/gs)]
  .filter(([, attributes]) => attributes.includes('data-confirm-submit'));

test('confirmation modal renders only one confirmation action', () => {
  assert.equal(confirmActions.length, 1);
});
