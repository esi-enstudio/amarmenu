import assert from 'node:assert/strict';
import test from 'node:test';
import { consumeFormState, stashFormState } from './form-state.ts';
import { translate } from './i18n.ts';
import {
  canSavePaymentAccounts,
  filterSettingsInput,
  getPaymentInstructionsStatus,
} from './platform-settings.ts';

const emptyValues = {
  bkash_number: '',
  nagad_number: '',
  bank_name: '',
  bank_account_name: '',
  bank_account_number: '',
  bank_branch: '',
  routing_number: '',
  payment_instructions: '',
};

function createSession() {
  const values = new Map();
  return {
    async get(key) {
      return values.get(key);
    },
    set(key, value) {
      values.set(key, value);
    },
    delete(key) {
      values.delete(key);
    },
  };
}

test('disables saving when current and submitted payment accounts are empty', () => {
  assert.equal(canSavePaymentAccounts(emptyValues, emptyValues), false);
});

test('treats whitespace-only payment account values as empty', () => {
  assert.equal(
    canSavePaymentAccounts(emptyValues, { ...emptyValues, bank_name: '   ' }),
    false,
  );
});

test('allows saving when clearing previously configured payment accounts', () => {
  assert.equal(
    canSavePaymentAccounts({ ...emptyValues, bkash_number: '01711111111' }, emptyValues),
    true,
  );
});

test('allows saving when a payment account is entered', () => {
  assert.equal(
    canSavePaymentAccounts(emptyValues, { ...emptyValues, bank_name: 'City Bank' }),
    true,
  );
});

test('allows saving when a routing number is entered', () => {
  assert.equal(
    canSavePaymentAccounts(emptyValues, { ...emptyValues, routing_number: '012345678' }),
    true,
  );
});

test('removes non-digit characters from numeric settings fields', () => {
  assert.equal(filterSettingsInput('01ab 2-3', 'digits'), '0123');
});

test('keeps only uppercase letters in currency settings', () => {
  assert.equal(filterSettingsInput('bD1 T', 'letters'), 'BDT');
});

test('translates bKash and Nagad validation messages to Bangla', () => {
  assert.equal(
    translate('bn', 'bKash number must be exactly 11 digits.'),
    'বিকাশ নম্বরটি ঠিক ১১ সংখ্যার হতে হবে।',
  );
  assert.equal(
    translate('bn', 'Nagad number must be exactly 11 digits.'),
    'নগদ নম্বরটি ঠিক ১১ সংখ্যার হতে হবে।',
  );
});

test('restores long Unicode form values from server-side state after a redirect', async () => {
  const session = createSession();
  const submittedValues = {
    bank_name: 'City Bank',
    bkash_number: '01712345678',
    payment_instructions: 'পেমেন্ট নির্দেশনা '.repeat(400),
  };

  stashFormState(session, 'platform_settings', submittedValues);

  assert.deepEqual(
    await consumeFormState(session, 'platform_settings'),
    submittedValues,
  );
  assert.deepEqual(await consumeFormState(session, 'platform_settings'), {});
});

test('tracks the instruction count at and beyond the 2000-character limit', () => {
  assert.deepEqual(getPaymentInstructionsStatus('a'.repeat(2000)), {
    count: 2000,
    exceeded: false,
  });
  assert.deepEqual(getPaymentInstructionsStatus('a'.repeat(2001)), {
    count: 2001,
    exceeded: true,
  });
});

test('counts Unicode code points as characters', () => {
  assert.deepEqual(getPaymentInstructionsStatus('পে😀'), {
    count: 3,
    exceeded: false,
  });
});
