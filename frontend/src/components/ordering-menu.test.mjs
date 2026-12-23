import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../lib/i18n.ts';

const orderingPage = await readFile(new URL('./OrderingPage.astro', import.meta.url), 'utf8');

test('restaurant menu view follows the reference menu sections', () => {
  assert.match(orderingPage, /data-menu-search/);
  assert.match(orderingPage, /hero-mesh/);
  assert.match(orderingPage, /data-menu-category-link/);
  assert.match(orderingPage, /data-menu-item/);
  assert.match(orderingPage, /w-\[38%\]/);
  assert.match(orderingPage, /data-menu-category-section/);
  assert.match(orderingPage, /data-cart-bar/);
  assert.match(orderingPage, /t\('View cart →'\)/);
  assert.match(orderingPage, /t\('Powered by AmarMenu'\)/);
});

test('restaurant menu search filters menu items and shows an empty state', () => {
  assert.match(orderingPage, /data-menu-empty/);
  assert.match(orderingPage, /addEventListener\('input'/);
  assert.match(orderingPage, /dataset\.searchText/);
});

test('new restaurant menu strings are translated to Bangla', () => {
  const keys = [
    'Search dishes...',
    'Menu categories',
    'Ordering open',
    'items in cart',
    'View cart →',
    'No dishes match your search.',
  ];
  for (const key of keys) {
    assert.notEqual(translate('bn', key), key, `Missing Bangla translation for: ${key}`);
  }
});
