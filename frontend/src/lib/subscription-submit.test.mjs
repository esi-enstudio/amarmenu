import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from './i18n.ts';

const subscriptionPage = await readFile(
  new URL('../pages/dashboard/subscription.astro', import.meta.url),
  'utf8',
);

test('subscription payment form exposes a guarded loading state', () => {
  assert.match(subscriptionPage, /data-subscription-payment-form/);
  assert.match(subscriptionPage, /data-submitting-label=/);
  assert.match(subscriptionPage, /lockFormAfterFirstSubmit/);
});

test('translates the payment submission loading label to Bangla', () => {
  assert.equal(
    translate('bn', 'Submitting for verification...'),
    'যাচাইয়ের জন্য জমা হচ্ছে...',
  );
});

test('payment section precedes current plan in visual and reading order', () => {
  const paymentSection = subscriptionPage.indexOf("{t('Submit a payment')}</h2>");
  const currentPlanSection = subscriptionPage.indexOf("{t('Current plan')}</p>");

  assert.ok(
    paymentSection >= 0 && currentPlanSection >= 0 && paymentSection < currentPlanSection,
    'the payment section should come before the current plan section',
  );
});

test('current plan uses a narrower right column', () => {
  assert.ok(
    subscriptionPage.includes('lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'),
    'the right column should be narrower than the payment column',
  );
});

test('locks after one submit, blocks duplicates, and can reset', async () => {
  const submitModule = await import('./form-submit.ts').catch(() => null);
  assert.ok(submitModule, 'the form submission lock helper should be available');

  const form = new EventTarget();
  const button = { disabled: false };
  let loadingUpdates = 0;
  const reset = submitModule.lockFormAfterFirstSubmit(form, button, () => {
    loadingUpdates += 1;
  });

  const firstSubmit = new Event('submit', { cancelable: true });
  form.dispatchEvent(firstSubmit);
  assert.equal(firstSubmit.defaultPrevented, false);
  assert.equal(button.disabled, true);

  const duplicateSubmit = new Event('submit', { cancelable: true });
  form.dispatchEvent(duplicateSubmit);
  assert.equal(duplicateSubmit.defaultPrevented, true);
  assert.equal(loadingUpdates, 1);

  reset();
  assert.equal(button.disabled, false);
  const nextSubmit = new Event('submit', { cancelable: true });
  form.dispatchEvent(nextSubmit);
  assert.equal(nextSubmit.defaultPrevented, false);
  assert.equal(loadingUpdates, 2);
});
