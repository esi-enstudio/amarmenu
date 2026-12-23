import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../../lib/i18n.ts';

const productList = await readFile(new URL('./products.astro', import.meta.url), 'utf8');
const productNew = await readFile(new URL('./products/new.astro', import.meta.url), 'utf8');
const productEdit = await readFile(new URL('./products/[id].astro', import.meta.url), 'utf8');

test('product list falls back to an image from the gallery', () => {
  assert.match(
    productList,
    /product\.image_path\s*\?\?\s*product\.images\?\.find\(\(image\) => image\.is_primary\)\?\.image_path\s*\?\?\s*product\.images\?\.\[0\]\?\.image_path/,
  );
});

test('product edit form uses the full dashboard content width', () => {
  assert.match(productEdit, /<div class="mt-6 w-full">/);
  assert.doesNotMatch(productEdit, /max-w-\[850px\]/);
});

test('product create and edit pages pass plan feature flags to the product form', () => {
  for (const page of [productNew, productEdit]) {
    assert.match(page, /allowVariableProducts=/);
    assert.match(page, /allowProductGallery=/);
  }
});

test('product create page prefills display order with the next sort order', () => {
  assert.match(productNew, /nextProductSortOrder/);
  assert.match(productNew, /defaultSortOrder=\{nextSortOrder\}/);
});

test('product deletion uses the shared confirmation modal', () => {
  assert.match(productList, /data-confirm-title=\{t\('Delete product'\)\}/);
  assert.match(
    productList,
    /data-confirm=\{t\('Delete \{name\}\? This action cannot be undone\.'\)\.replace\('\{name\}', product\.name\)\}/,
  );
  assert.match(productList, /data-confirm-label=\{t\('Delete'\)\}/);
  assert.match(productList, /data-confirm-tone="danger"/);
  assert.doesNotMatch(productList, /onsubmit=.*confirm/);
});

test('product deletion uses the small destructive action button', () => {
  assert.match(productList, /class=\{buttonSmallDangerClass\}/);
});

test('product deletion confirmation translates its product name to Bangla', () => {
  assert.equal(
    translate('bn', 'Delete {name}? This action cannot be undone.').replace('{name}', 'Burger'),
    '“Burger” মুছে ফেলবেন? এই কাজটি আর ফিরিয়ে আনা যাবে না।',
  );
});

test('product list shows each product average rating with its review count', () => {
  assert.match(productList, /\{t\('Avg\. rating'\)\}/);
  assert.match(productList, /product\.rating_average != null && \(product\.rating_count \?\? 0\) > 0/);
  assert.match(productList, /Number\(product\.rating_average\)\.toFixed\(1\)/);
  assert.match(productList, /aria-hidden="true" class="text-\[11px\] text-warning">★/);
  assert.equal(translate('bn', 'Avg. rating'), 'গড় রেটিং');
});

test('product list opens product reviews in a translated dialog', () => {
  assert.match(productList, /<dialog/);
  assert.match(productList, /data-review-open/);
  assert.match(productList, /dialog\.showModal\(\)/);
  assert.match(productList, /fetch\(`\/api\/menu\/reviews\?/);
  assert.match(productList, /meta\.next_cursor/);
  assert.match(productList, /review\.reviewer_name\?\.trim\(\)/);
  assert.match(productList, /review\.comment\?\.trim\(\)/);
  assert.equal(translate('bn', 'View'), 'দেখুন');
  assert.equal(
    translate('bn', 'View reviews for {name}').replace('{name}', 'Burger'),
    'Burger-এর রিভিউ দেখুন',
  );
  assert.equal(translate('bn', 'Could not load product reviews.'), 'পণ্যের রিভিউ লোড করা যায়নি।');
  assert.equal(translate('bn', 'Product reviews'), 'পণ্যের রিভিউ');
});

test('product list uses server cursor pagination and does not show a product count', () => {
  assert.match(productList, /<CursorPagination/);
  assert.match(productList, /per_page: '10'/);
  assert.match(productList, /menu_category_id: categoryFilter/);
  assert.doesNotMatch(productList, /id="product-count"/);
  assert.doesNotMatch(productList, /applyFilters/);
  assert.equal(translate('bn', 'Products pagination'), 'পণ্যের পেজিনেশন');
});
