import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

const routePath = new URL('./user-auth.ts', import.meta.url);
const clientPath = new URL('../../../lib/realtime-client.ts', import.meta.url);

test('staff identity uses presence auth instead of the unsupported Pusher user-auth route', async () => {
  await assert.rejects(access(routePath), { code: 'ENOENT' });

  const client = await readFile(clientPath, 'utf8');
  assert.match(client, /connection\.join\(identityChannel\)/);
  assert.doesNotMatch(client, /userAuthentication|realtime\/user-auth|pusher:signin/);
});
