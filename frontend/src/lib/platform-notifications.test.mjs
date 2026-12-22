import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const platformShell = await readFile(
  new URL('../components/PlatformShell.astro', import.meta.url),
  'utf8',
);

test('notification rows expose a destination for full-row navigation', () => {
  assert.match(platformShell, /data-notification-href=/);
  assert.match(platformShell, /window\.location\.assign\(href\)/);
});

test('maps each platform notification to its review page', async () => {
  const notifications = await import('./platform-notifications.ts').catch(() => null);
  assert.ok(notifications, 'the platform notification destination helper should exist');

  assert.equal(
    notifications.platformNotificationHref('restaurant.registered'),
    '/platform-admin/restaurants?status=pending',
  );
  assert.equal(
    notifications.platformNotificationHref('subscription_payment.submitted'),
    '/platform-admin/payments',
  );
  assert.equal(
    notifications.platformNotificationHref('unknown'),
    '/platform-admin',
  );
});
