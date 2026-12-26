import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const routePath = new URL('./user-auth.ts', import.meta.url);
const route = await readFile(routePath, 'utf8').catch(() => '');

test('user auth BFF validates same-origin socket authentication and forwards only to Laravel', () => {
  assert.match(route, /isSameOriginRequest\(request,\s*url,\s*process\.env\.APP_ORIGIN\)/);
  assert.match(route, /socket_id/);
  assert.match(route, /apiFetch/);
  assert.match(route, /realtime\/user-auth/);
  assert.doesNotMatch(route, /token/);
});
