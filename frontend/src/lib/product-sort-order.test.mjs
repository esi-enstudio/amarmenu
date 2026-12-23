import assert from 'node:assert/strict';
import test from 'node:test';
import { nextProductSortOrder } from './product-sort-order.ts';

test('next product display order starts at 1 when there are no products', () => {
  assert.equal(nextProductSortOrder([]), 1);
});

test('next product display order increments past the highest existing order', () => {
  assert.equal(nextProductSortOrder([{ sort_order: 0 }, { sort_order: 3 }, { sort_order: 7 }]), 8);
});
