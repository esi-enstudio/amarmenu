import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { applyGlobalSecurityHeaders, applySensitiveResponseHeaders } from './security-headers.ts';

const middlewareSource = readFileSync(new URL('../middleware.ts', import.meta.url), 'utf8');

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

test('global security headers are added to normal and error responses', () => {
  for (const status of [200, 404, 500]) {
    const response = new Response(null, { status });
    applyGlobalSecurityHeaders(response.headers, false);

    assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(response.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
    assert.match(response.headers.get('Content-Security-Policy') ?? '', /frame-ancestors 'none'/);
    assert.match(response.headers.get('Permissions-Policy') ?? '', /camera=\(\)/);
    assert.equal(response.headers.get('Strict-Transport-Security'), null);
  }
});

test('global security headers preserve sensitive response referrer policy and add HSTS only on HTTPS', () => {
  const response = new Response(null, { status: 200 });
  applySensitiveResponseHeaders(response.headers);
  applyGlobalSecurityHeaders(response.headers, true);

  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
  assert.match(response.headers.get('Strict-Transport-Security') ?? '', /max-age=31536000/);
});

test('middleware applies global security headers to every response and redirect', () => {
  assert.match(middlewareSource, /applyGlobalSecurityHeaders/);
  assert.match(middlewareSource, /withSecurityHeaders\(context\.redirect/);
  assert.match(middlewareSource, /withSecurityHeaders\(await runWithClientIp/);
});
