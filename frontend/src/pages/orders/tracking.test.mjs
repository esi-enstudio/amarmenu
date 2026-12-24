import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseOrderTrackingReturnPath, safeOrderReturnPath } from '../../lib/navigation.ts';
import { translate } from '../../lib/i18n.ts';

const trackingPage = await readFile(new URL('./[number].astro', import.meta.url), 'utf8');
const receiptPage = await readFile(new URL('./[number]/receipt.astro', import.meta.url), 'utf8');
const orderingPage = await readFile(
  new URL('../../components/OrderingPage.astro', import.meta.url),
  'utf8',
);

test('order tracking links back to the restaurant menu with a return path', () => {
  assert.match(trackingPage, /restaurant_slug/);
  assert.match(trackingPage, /return_to=\$\{encodeURIComponent\(trackingPath\)\}/);
  assert.match(trackingPage, /`\/t\/\$\{encodeURIComponent\(order\.table\.code\)\}`/);
  assert.match(trackingPage, /`\/order\/\$\{encodeURIComponent\(order\.restaurant_slug\)\}`/);
  assert.match(trackingPage, /t\('Browse menu'\)/);
});

test('menu ordering page shows a back link only for safe order tracking return paths', () => {
  assert.match(orderingPage, /Astro\.url\.searchParams\.get\('return_to'\)/);
  assert.match(orderingPage, /safeOrderReturnPath\(returnParam\)/);
  assert.match(orderingPage, /t\('Back to order tracking'\)/);
  assert.match(orderingPage, /withReturnTo/);
  assert.match(orderingPage, /return_to=\$\{encodeURIComponent\(returnTo\)\}/);
  assert.equal(safeOrderReturnPath('/orders/AM-1?token=abc'), '/orders/AM-1?token=abc');
  assert.equal(safeOrderReturnPath('https://evil.example/orders/AM-1'), undefined);
  assert.equal(safeOrderReturnPath('//evil.example/orders/AM-1'), undefined);
  assert.equal(safeOrderReturnPath('/dashboard'), undefined);
  assert.equal(safeOrderReturnPath(null), undefined);
  assert.deepEqual(parseOrderTrackingReturnPath('/orders/AM-1?token=abc'), {
    path: '/orders/AM-1?token=abc',
    orderNumber: 'AM-1',
    token: 'abc',
  });
  assert.equal(parseOrderTrackingReturnPath('/orders/AM-1'), null);
});

test('back link is hidden once the order is served', () => {
  assert.match(orderingPage, /orderBody\.data\?\.status === 'served'/);
  assert.match(orderingPage, /returnTo = undefined/);
});

test('tracking and receipt pages apply sensitive response headers', () => {
  assert.match(trackingPage, /applySensitiveResponseHeaders\(Astro\.response\.headers\)/);
  assert.match(receiptPage, /applySensitiveResponseHeaders\(Astro\.response\.headers\)/);
});

test('order tracking back link is translated to Bangla', () => {
  assert.notEqual(
    translate('bn', 'Back to order tracking'),
    'Back to order tracking',
  );
});
