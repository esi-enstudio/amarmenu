import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const trackingRoute = await readFile(new URL('./tracking.ts', import.meta.url), 'utf8');

test('tracking JSON BFF applies sensitive headers to successful and error responses', () => {
  assert.match(trackingRoute, /applySensitiveResponseHeaders\(response\.headers\)/);
  assert.match(trackingRoute, /'Cache-Control': 'no-store'/);
});
