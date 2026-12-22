import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const actionRoute = await readFile(new URL('./action.ts', import.meta.url), 'utf8');

test('menu BFF forwards every selected product image and selected image removals', () => {
  assert.match(actionRoute, /form\.getAll\('images\[\]'\)/);
  assert.match(actionRoute, /payload\.append\('images\[\]', productImage\)/);
  assert.match(actionRoute, /form\.getAll\('remove_images\[\]'\)/);
  assert.match(actionRoute, /payload\.append\('remove_images\[\]', imageId\)/);
});

test('menu BFF stores submitted product fields when product validation fails', () => {
  assert.match(actionRoute, /stashFormState/);
  assert.match(actionRoute, /submittedValues/);
  assert.match(actionRoute, /stashFormState\(session,\s*`menu_product:/);
});

test('menu BFF includes the API validation field in the error redirect', () => {
  assert.match(actionRoute, /error_field/);
  assert.match(actionRoute, /firstError\?\.field/);
});
