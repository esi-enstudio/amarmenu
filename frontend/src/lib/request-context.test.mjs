import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { apiFetch, publicApiFetch } from './api.ts';
import { loadSession } from './dashboard.ts';
import {
  clientIpFromHeaders,
  normalizeClientIp,
  runWithClientIp,
} from './request-context.ts';

async function withApiServer(handler, callback) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const previousBase = process.env.API_BASE_URL;
  process.env.API_BASE_URL = `http://127.0.0.1:${port}/api/v1`;

  try {
    await callback();
  } finally {
    server.close();
    if (previousBase === undefined) {
      delete process.env.API_BASE_URL;
    } else {
      process.env.API_BASE_URL = previousBase;
    }
  }
}

function json(status, body) {
  return {
    status,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

test('client IP extraction ignores spoofed lists and invalid values', () => {
  assert.equal(normalizeClientIp('203.0.113.7'), '203.0.113.7');
  assert.equal(normalizeClientIp(' 2001:db8::1 '), '2001:db8::1');
  assert.equal(normalizeClientIp('203.0.113.7, 10.0.0.1'), '203.0.113.7');
  assert.equal(normalizeClientIp('not an ip'), null);
  assert.equal(normalizeClientIp(''), null);
  assert.equal(normalizeClientIp(null), null);

  const headers = new Headers({ 'x-forwarded-for': '198.51.100.4', 'x-real-ip': '198.51.100.9' });
  assert.equal(clientIpFromHeaders(headers), '198.51.100.4');
  assert.equal(clientIpFromHeaders(new Headers({ 'x-real-ip': '198.51.100.9' })), '198.51.100.9');
});

test('BFF API requests forward the real client IP to Laravel', async () => {
  const forwardedFor = [];
  await withApiServer(
    (request, response) => {
      forwardedFor.push(request.headers['x-forwarded-for']);
      const { status, headers, body } = json(200, { data: { ok: true }, meta: null, errors: null });
      response.writeHead(status, headers);
      response.end(body);
    },
    async () => {
      const cookies = { get: () => null, set: () => {} };
      await runWithClientIp('203.0.113.7', () => apiFetch(cookies, '/auth/me'));
      await runWithClientIp('203.0.113.8', () => publicApiFetch('/public/menu'));
    },
  );

  assert.deepEqual(forwardedFor, ['203.0.113.7', '203.0.113.8']);
});

test('loadSession clears the auth cookie when the token is expired or revoked', async () => {
  const setCalls = [];
  await withApiServer(
    (_request, response) => {
      const { status, headers, body } = json(401, {
        data: null,
        meta: null,
        errors: [{ code: 'unauthenticated', message: 'Unauthenticated.' }],
      });
      response.writeHead(status, headers);
      response.end(body);
    },
    async () => {
      const cookies = {
        get: (name) => (name === 'amarmenu_auth' ? 'expired-token' : undefined),
        set: (name, value, options) => setCalls.push({ name, value, options }),
      };

      const session = await loadSession(cookies);

      assert.equal(session, null);
      assert.equal(setCalls.length, 1);
      assert.equal(setCalls[0].name, 'amarmenu_auth');
      assert.equal(setCalls[0].value, '');
      assert.equal(setCalls[0].options.maxAge, 0);
      assert.equal(setCalls[0].options.httpOnly, true);
      assert.equal(setCalls[0].options.path, '/');
    },
  );
});
