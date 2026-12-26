import assert from 'node:assert/strict';
import test from 'node:test';
import { isSameOriginRequest } from './realtime-auth.ts';

test('accepts the configured HTTPS origin behind an HTTP reverse proxy', () => {
  const request = new Request('http://localhost:8444/api/realtime/auth', {
    method: 'POST',
    headers: { Origin: 'https://localhost:8444' },
  });

  assert.equal(
    isSameOriginRequest(request, new URL(request.url), 'https://localhost:8444'),
    true,
  );
});

test('rejects an unconfigured origin when a public origin is configured', () => {
  const request = new Request('http://localhost:8444/api/realtime/auth', {
    method: 'POST',
    headers: { Origin: 'https://attacker.example.test' },
  });

  assert.equal(
    isSameOriginRequest(request, new URL(request.url), 'https://localhost:8444'),
    false,
  );
});

test('falls back to the request URL origin for direct local development', () => {
  const request = new Request('http://localhost:4321/api/realtime/auth', {
    method: 'POST',
    headers: { Origin: 'http://localhost:4321' },
  });

  assert.equal(isSameOriginRequest(request, new URL(request.url), undefined), true);
});
