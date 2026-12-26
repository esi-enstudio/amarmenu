import assert from 'node:assert/strict';
import test from 'node:test';
import * as realtimeAuth from './realtime-auth.ts';

test('accepts the configured HTTPS origin behind an HTTP reverse proxy', () => {
  const request = new Request('http://localhost:8444/api/realtime/auth', {
    method: 'POST',
    headers: { Origin: 'https://localhost:8444' },
  });

  assert.equal(
    realtimeAuth.isSameOriginRequest(request, new URL(request.url), 'https://localhost:8444'),
    true,
  );
});

test('rejects an unconfigured origin when a public origin is configured', () => {
  const request = new Request('http://localhost:8444/api/realtime/auth', {
    method: 'POST',
    headers: { Origin: 'https://attacker.example.test' },
  });

  assert.equal(
    realtimeAuth.isSameOriginRequest(request, new URL(request.url), 'https://localhost:8444'),
    false,
  );
});

test('falls back to the request URL origin for direct local development', () => {
  const request = new Request('http://localhost:4321/api/realtime/auth', {
    method: 'POST',
    headers: { Origin: 'http://localhost:4321' },
  });

  assert.equal(realtimeAuth.isSameOriginRequest(request, new URL(request.url), undefined), true);
});

test('staff realtime auth accepts only private restaurant and user-specific presence channels', () => {
  assert.equal(typeof realtimeAuth.isStaffChannel, 'function');

  assert.equal(
    realtimeAuth.isStaffChannel(`private-restaurants.${'00000000-0000-4000-8000-000000000001'}.kitchen`),
    true,
  );
  assert.equal(
    realtimeAuth.isStaffChannel(`presence-staff-sockets.${'00000000-0000-4000-8000-000000000002'}`),
    true,
  );
  assert.equal(realtimeAuth.isStaffChannel('presence-staff-sockets.not-a-uuid'), false);
  assert.equal(
    realtimeAuth.isStaffChannel(`presence-staff-sockets.${'00000000-0000-4000-8000-000000000002'}.other`),
    false,
  );
  assert.equal(realtimeAuth.isStaffChannel('presence-arbitrary-room'), false);
});
