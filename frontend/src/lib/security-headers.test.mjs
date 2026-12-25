import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  applyGlobalSecurityHeaders,
  applySensitiveResponseHeaders,
  isSecureRequest,
  THEME_SCRIPT_HASH,
} from './security-headers.ts';

const middlewareSource = readFileSync(new URL('../middleware.ts', import.meta.url), 'utf8');
const layoutSource = readFileSync(new URL('../layouts/Layout.astro', import.meta.url), 'utf8');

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

test('CSP allows only the exact inline theme script and same-origin connections', () => {
  const inlineScript = layoutSource.match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(inlineScript, 'Layout.astro must contain the single inline script');
  const expectedHash = `'sha256-${createHash('sha256').update(inlineScript, 'utf8').digest('base64')}'`;
  assert.equal(THEME_SCRIPT_HASH, expectedHash);

  const response = new Response(null, { status: 200 });
  applyGlobalSecurityHeaders(response.headers, false);
  const csp = response.headers.get('Content-Security-Policy') ?? '';

  assert.match(csp, /script-src 'self' 'sha256-[^']+='/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
  assert.match(csp, /connect-src 'self';/);
  assert.doesNotMatch(csp, /connect-src[^;]*wss?:/);
  assert.match(csp, /img-src 'self' data: blob:;/);
  assert.equal(layoutSource.match(/<script is:inline>/g)?.length, 1);
});

test('secure request detection honors HTTPS and trusted forwarded protocol', () => {
  assert.equal(isSecureRequest(new Request('https://amarmenu.test/')), true);
  assert.equal(isSecureRequest(new Request('http://amarmenu.test/', {
    headers: { 'x-forwarded-proto': 'https' },
  })), true);
  assert.equal(isSecureRequest(new Request('http://amarmenu.test/', {
    headers: { 'x-forwarded-proto': 'http' },
  })), false);
  assert.equal(isSecureRequest(new Request('http://amarmenu.test/')), false);
});
