import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const actionRoute = await readFile(new URL('./action.ts', import.meta.url), 'utf8');

test('settings BFF forwards restaurant logo and cover uploads as multipart data', () => {
  assert.match(actionRoute, /payload\.set\('logo', logo\)/);
  assert.match(actionRoute, /payload\.set\('cover', cover\)/);
  assert.match(actionRoute, /payload\.set\('_method', 'PATCH'\)/);
});

test('settings BFF stores submitted profile fields when validation fails', () => {
  assert.match(actionRoute, /stashFormState\(session,\s*`restaurant_settings:\$\{rid\}`/);
  assert.match(actionRoute, /submittedValues/);
  assert.match(actionRoute, /error_field/);
});

test('dashboard settings form supports multipart branding uploads and previews', async () => {
  const settingsPage = await readFile(new URL('../../dashboard/settings.astro', import.meta.url), 'utf8');
  assert.match(settingsPage, /enctype="multipart\/form-data"/);
  assert.match(settingsPage, /name="logo"/);
  assert.match(settingsPage, /name="cover"/);
  assert.match(settingsPage, /name="remove_logo"/);
  assert.match(settingsPage, /name="remove_cover"/);
});
