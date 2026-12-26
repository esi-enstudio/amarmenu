import assert from 'node:assert/strict';
import test from 'node:test';
import { isSecureCookie } from './cookie-security.ts';

test('HTTPS staging origins use Secure cookies while Astro runs in development mode', () => {
  assert.equal(isSecureCookie('https://staging.example.test', false), true);
});

test('HTTP local development origins can use non-Secure cookies', () => {
  assert.equal(isSecureCookie('http://localhost:8081', false), false);
});

test('production cookies remain Secure when the configured origin is missing', () => {
  assert.equal(isSecureCookie(undefined, true), true);
});
