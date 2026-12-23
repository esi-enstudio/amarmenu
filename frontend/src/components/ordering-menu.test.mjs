import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../lib/i18n.ts';

const orderingPage = await readFile(new URL('./OrderingPage.astro', import.meta.url), 'utf8');
const orderActionRoute = await readFile(
  new URL('../pages/api/order/action.ts', import.meta.url),
  'utf8',
);
const reviewRoute = await readFile(new URL('../pages/api/order/reviews.ts', import.meta.url), 'utf8');

test('restaurant menu view follows the reference menu sections', () => {
  assert.match(orderingPage, /data-menu-search/);
  assert.match(orderingPage, /hero-mesh/);
  assert.match(orderingPage, /data-menu-tab=/);
  assert.match(orderingPage, /data-menu-tab-panel=/);
  assert.match(orderingPage, /data-menu-item/);
  assert.match(orderingPage, /w-\[38%\]/);
  assert.match(orderingPage, /data-cart-bar/);
  assert.match(orderingPage, /t\('View cart →'\)/);
  assert.match(orderingPage, /t\('Powered by AmarMenu'\)/);
});

test('menu categories are tabs with a Popular tab first', () => {
  assert.match(orderingPage, /role="tablist"/);
  assert.match(orderingPage, /role="tab"/);
  assert.match(orderingPage, /role="tabpanel"/);
  assert.match(orderingPage, /id: 'popular', name: t\('Popular'\)/);
  assert.match(orderingPage, /ordered_quantity/);
  assert.match(orderingPage, /activateMenuTab/);
});

test('review dialog opens as a rounded bottom sheet on mobile', () => {
  assert.match(orderingPage, /fixed inset-x-0 bottom-0 top-auto/);
  assert.match(orderingPage, /rounded-t-2xl rounded-b-none/);
  assert.match(orderingPage, /md:rounded-lg/);
  assert.match(orderingPage, /review-sheet-up/);
  assert.match(orderingPage, /prefers-reduced-motion/);
  assert.match(orderingPage, /review-sheet-down/);
  assert.match(orderingPage, /review-dialog-out/);
  assert.match(orderingPage, /is-closing/);
  assert.match(orderingPage, /addEventListener\('cancel'/);
  assert.match(orderingPage, /event\.preventDefault\(\)/);
});

test('restaurant cover banner is full-bleed with square corners', () => {
  assert.match(orderingPage, /<section class="relative h-\[190px\] overflow-hidden rounded-none bg-elevated max-\[420px\]:h-\[145px\]">/);
  assert.doesNotMatch(orderingPage, /rounded-lg border border-hairline bg-elevated max-\[420px\]:h-\[145px\]/);
});

test('product grid is responsive and stars are larger', () => {
  assert.match(orderingPage, /md:grid-cols-2 xl:grid-cols-3/);
  assert.match(orderingPage, /md:flex-col/);
  assert.match(orderingPage, /data-rating-stars/);
  assert.match(orderingPage, /ratingAverage !== null && ratingCount > 0 \? 'text-warning' : 'text-mute'/);
  assert.match(orderingPage, /starsEl\.classList\.toggle\('text-warning', average !== null\)/);
  assert.match(orderingPage, /: '\(0\)'/);
});

test('products show a star rating and a review section', () => {
  assert.match(orderingPage, /data-review-open/);
  assert.match(orderingPage, /data-rating-stars/);
  assert.match(orderingPage, /data-review-dialog/);
  assert.match(orderingPage, /data-review-form/);
  assert.match(orderingPage, /data-review-list/);
  assert.match(orderingPage, /\/api\/order\/reviews/);
  assert.match(reviewRoute, /export const GET/);
  assert.match(reviewRoute, /export const POST/);
  assert.match(reviewRoute, /menu-products\/\$\{encodeURIComponent\(product\)\}\/reviews/);
});

test('average rating number appears before the stars and review count after them', () => {
  const ratingButton = orderingPage.match(/<button[^>]*data-review-open[\s\S]*?<\/button>/)?.[0] ?? '';
  assert.ok(ratingButton.length > 0);
  const averageIndex = ratingButton.indexOf('data-rating-average-text');
  const starsIndex = ratingButton.indexOf('data-rating-stars');
  const summaryIndex = ratingButton.indexOf('data-rating-summary');
  assert.ok(averageIndex > -1 && starsIndex > averageIndex && summaryIndex > starsIndex);
  assert.match(ratingButton, /\(\{ratingAverage !== null && ratingCount > 0 \? ratingCount : 0\}\)/);
  assert.match(orderingPage, /summary\.textContent = `\(\$\{average === null \? 0 : total\}\)`/);
});

test('menu product card keeps price and Add side by side without a quantity field', () => {
  assert.match(orderingPage, /flex flex-nowrap items-center justify-between gap-2/);
  assert.match(orderingPage, /<input type="hidden" name="quantity" value="1" \/>/);
  const addForm = orderingPage.match(/<form[^>]*data-add-form[\s\S]*?<\/form>/)?.[0] ?? '';
  assert.ok(addForm.length > 0);
  assert.doesNotMatch(addForm, /type="number"/);
});

test('menu product price uses the taka symbol before the amount', () => {
  assert.match(orderingPage, /currency === 'BDT' \? '৳' : currency/);
  assert.match(orderingPage, /\{currencyLabel\(product\.currency\)\}\{formatPrice\(product\.price\)\}/);
  assert.doesNotMatch(orderingPage, /\{currencyLabel\(product\.currency\)\} \{formatPrice/);
  assert.match(orderingPage, /data-currency=\{currencyLabel\(product\.currency\)\}/);
});

test('menu product prices hide decimals', () => {
  assert.match(orderingPage, /const formatPrice = /);
  assert.match(orderingPage, /formatPrice\(variant\.price\)/);
  assert.match(orderingPage, /formatVariantPrice\(price\)/);
  assert.match(orderingPage, /String\(Math\.round\(amount\)\)/);
});

test('adding a product to the cart does not reload the page', () => {
  assert.match(orderingPage, /data-add-form/);
  assert.match(orderingPage, /event\.preventDefault\(\)/);
  assert.match(orderingPage, /new FormData\(form\)/);
  assert.match(orderingPage, /Accept: 'application\/json'/);
  assert.match(orderingPage, /data-cart-count/);
  assert.match(orderActionRoute, /wantsJson/);
  assert.match(orderActionRoute, /jsonResponse\(\{ data: response\.body\.data, meta: null, errors: null \}, 200\)/);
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
    'Popular',
    'View reviews',
    'No reviews yet',
    'No reviews yet. Be the first to review.',
    'Rating',
    'Choose a rating',
    'Your review',
    'Submit review',
    'Submitting...',
    'Review submitted.',
    'Could not submit review. Please try again.',
    'Could not load reviews.',
    'Close',
    'Anonymous',
    'Added',
    'Adding...',
    'Could not add item to cart. Please try again.',
  ];
  for (const key of keys) {
    assert.notEqual(translate('bn', key), key, `Missing Bangla translation for: ${key}`);
  }
});
