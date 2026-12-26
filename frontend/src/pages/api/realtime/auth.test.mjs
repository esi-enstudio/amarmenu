import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const routePath = new URL('./auth.ts', import.meta.url);
const route = await readFile(routePath, 'utf8').catch(() => '');

test('channel auth BFF validates origin and allowlisted private/presence channels before forwarding', () => {
  assert.match(route, /isSameOriginRequest\(request,\s*url,\s*process\.env\.APP_ORIGIN\)/);
  assert.match(route, /isStaffChannel\(payload\.channel_name\)/);
  assert.match(route, /socket_id/);
  assert.match(route, /channel_name/);
  assert.match(route, /apiFetch/);
  assert.match(route, /apiFetch<unknown>\(cookies,\s*'\/broadcasting\/auth'/);
  assert.doesNotMatch(route, /payload\.(path|host)/);
});
