import assert from 'node:assert/strict';
import test from 'node:test';
import { nextProductSortOrder } from './product-sort-order.ts';

test('next product display order starts at 1 when no products exist', () => {
  assert.equal(nextProductSortOrder(0), 1);
});

test('next product display order increments past the highest existing order', () => {
  assert.equal(nextProductSortOrder(7), 8);
});
