import assert from 'node:assert/strict';
import test from 'node:test';
import { applySensitiveResponseHeaders } from './security-headers.ts';

test('sensitive response headers apply without changing successful or error statuses', () => {
  for (const status of [200, 404]) {
    const response = new Response(null, { status });
    applySensitiveResponseHeaders(response.headers);

    assert.equal(response.status, status);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  }
});
