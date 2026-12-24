import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const routePath = new URL('./auth.ts', import.meta.url);
const route = await readFile(routePath, 'utf8').catch(() => '');

test('channel auth BFF validates origin and fixed Pusher inputs before forwarding', () => {
  assert.match(route, /headers\.get\('origin'\)/);
  assert.match(route, /url\.origin/);
  assert.match(route, /socket_id/);
  assert.match(route, /channel_name/);
  assert.match(route, /apiFetch/);
  assert.match(route, /apiFetch<unknown>\(cookies,\s*'\/broadcasting\/auth'/);
  assert.doesNotMatch(route, /payload\.(path|host)/);
});
