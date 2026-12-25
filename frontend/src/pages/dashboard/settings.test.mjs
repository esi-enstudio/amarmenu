import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const settingsPage = await readFile(new URL('./settings.astro', import.meta.url), 'utf8');
const settingsAction = await readFile(new URL('../api/settings/action.ts', import.meta.url), 'utf8');

test('settings BFF updates the account profile through the profile endpoint', () => {
  assert.match(settingsAction, /intent === 'update_account'/);
  assert.match(settingsAction, /apiFetch\(cookies, '\/auth\/profile'/);
  assert.match(settingsAction, /method: 'PATCH'/);
  assert.match(settingsAction, /stashFormState\(session, 'account_settings', submittedValues\)/);
  assert.match(settingsAction, /firstError\?\.field/);
  assert.match(settingsAction, /'account'/);
  assert.match(settingsAction, /account_updated/);
});

test('settings page renders an editable account profile form with preserved values', () => {
  assert.match(settingsPage, /value="update_account"/);
  assert.match(settingsPage, /consumeFormState\(Astro\.session, 'account_settings'\)/);
  assert.match(settingsPage, /name="name"[\s\S]*?value=\{accountValues\.name\}/);
  assert.match(settingsPage, /name="email"[\s\S]*?type="email"[\s\S]*?required[\s\S]*?value=\{accountValues\.email\}/);
  assert.match(settingsPage, /name="phone"[\s\S]*?value=\{accountValues\.phone\}/);
  assert.match(settingsPage, /accountFieldError\('name'\)/);
  assert.match(settingsPage, /accountFieldError\('email'\)/);
  assert.match(settingsPage, /accountFieldError\('phone'\)/);
  assert.match(settingsPage, /Account profile updated\./);
  assert.doesNotMatch(settingsPage, /Profile editing for your account is not available yet\./);
  assert.doesNotMatch(settingsPage, /Toggleable ordering switches are planned for a later phase\./);
});

test('settings profile and ordering copy have Bangla translations', () => {
  for (const key of [
    'Account profile updated.',
    'Save account details',
    'Update the name, email and phone on your account.',
    '11 digits, e.g. 01700000000.',
    'Dine-in QR ordering is available for active tables, and takeaway ordering is available for active products. Availability is managed from the Tables and Menu sections; per-restaurant switches are not available in this release.',
  ]) {
    assert.notEqual(translate('bn', key), key, `Missing Bangla translation for: ${key}`);
  }
});
