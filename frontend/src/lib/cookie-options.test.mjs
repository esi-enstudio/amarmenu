import assert from 'node:assert/strict';
import test from 'node:test';
import { authCookieOptions } from './api.ts';
import { cartCookieOptions } from './cart-session.ts';

test('auth and cart cookies are Secure for HTTPS requests', () => {
  for (const options of [authCookieOptions(true), cartCookieOptions(true)]) {
    assert.equal(options.secure, true);
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, 'lax');
    assert.equal(options.path, '/');
  }
});

test('auth and cart cookies are not Secure for plain HTTP outside production builds', () => {
  assert.equal(authCookieOptions(false).secure, false);
  assert.equal(cartCookieOptions(false).secure, false);
});
