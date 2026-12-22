import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const uiSource = await readFile(new URL('./ui.ts', import.meta.url), 'utf8');
const buttonPrimaryClass = uiSource.match(
  /export const buttonPrimaryClass =\s*'([^']+)';/,
)?.[1];

test('primary buttons expose pointer and animated press feedback', () => {
  assert.ok(buttonPrimaryClass);
  assert.match(buttonPrimaryClass, /cursor-pointer/);
  assert.match(buttonPrimaryClass, /transition-\[background-color,scale\]/);
  assert.match(buttonPrimaryClass, /motion-safe:active:scale-\[0\.98\]/);
});
