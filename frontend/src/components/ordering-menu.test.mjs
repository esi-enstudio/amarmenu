import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { translate } from '../lib/i18n.ts';

const orderingPage = await readFile(new URL('./OrderingPage.astro', import.meta.url), 'utf8');
const productDrawer = await readFile(new URL('./ProductDrawer.astro', import.meta.url), 'utf8');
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

test('review rating picker shows golden full and half stars for 1.5 through 4.5', () => {
  assert.match(orderingPage, /\[1, 2, 3, 4, 5\]\.map\(\(star\)/);
  assert.match(orderingPage, /const halfValue = star - 0\.5;/);
  assert.match(orderingPage, /data-rating-choice=\{halfValue\}/);
  assert.match(orderingPage, /data-rating-choice=\{star\}/);
  assert.match(orderingPage, /text-warning\/35">☆/);
  assert.match(orderingPage, /data-rating-star-fill[\s\S]*?text-warning/);
  assert.match(orderingPage, /clipPath = `inset\(0 \$\{Math\.round\(\(1 - fraction\) \* 100\)\}% 0 0\)`/);
  assert.match(orderingPage, /rating: ratingValue/);
  assert.doesNotMatch(orderingPage, /<option value="4\.5">/);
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

test('menu product card keeps price and Add side by side and opens the product drawer', () => {
  assert.match(orderingPage, /flex flex-nowrap items-center justify-between gap-2/);
  assert.match(orderingPage, /data-product-open/);
  assert.match(orderingPage, /data-product-variable=\{product\.is_variable \? '1' : '0'\}/);
  assert.match(orderingPage, /data-variants=\{JSON\.stringify\(/);
  assert.doesNotMatch(orderingPage, /data-add-form/);
  assert.doesNotMatch(orderingPage, /data-variant-select/);
  assert.doesNotMatch(orderingPage, /name="variant_id"/);
  const cardAdd = orderingPage.match(/<button[^>]*data-product-open[\s\S]*?<\/button>/)?.[0] ?? '';
  assert.ok(cardAdd.length > 0);
  assert.doesNotMatch(cardAdd, /type="number"/);
});

test('menu product price uses the taka symbol before the amount', () => {
  assert.match(orderingPage, /currency === 'BDT' \? '৳' : currency/);
  assert.match(orderingPage, /\{currencyLabel\(product\.currency\)\}\{formatPrice\(product\.price\)\}/);
  assert.doesNotMatch(orderingPage, /\{currencyLabel\(product\.currency\)\} \{formatPrice/);
  assert.match(orderingPage, /data-currency=\{currencyLabel\(product\.currency\)\}/);
});

test('menu product prices hide decimals', () => {
  assert.match(orderingPage, /const formatPrice = /);
  assert.match(productDrawer, /formatPrice\(variant\.price\)/);
  assert.match(productDrawer, /formatPrice\(basePrice\)/);
  assert.match(orderingPage, /String\(Math\.round\(amount\)\)/);
});

test('product drawer is reusable and handles quantity, variants, and drawer action order', () => {
  assert.match(orderingPage, /<ProductDrawer slug=\{slug\} fulfillmentType=\{fulfillmentType\} tableCode=\{tableCode\} \/>/);
  assert.match(productDrawer, /<dialog/);
  assert.match(productDrawer, /data-product-drawer/);
  assert.match(productDrawer, /name="variant_id"/);
  assert.match(productDrawer, /data-product-drawer-variant-field/);
  assert.match(productDrawer, /data-product-drawer-decrease/);
  assert.match(productDrawer, /data-product-drawer-increase/);
  assert.match(productDrawer, /data-product-drawer-qty/);
  assert.match(productDrawer, /data-product-drawer-submit/);
  const variantIndex = productDrawer.indexOf('data-product-drawer-variant-field');
  const quantityIndex = productDrawer.indexOf('data-product-drawer-decrease');
  const actionIndex = productDrawer.indexOf('data-product-drawer-submit');
  assert.ok(variantIndex > -1 && quantityIndex > variantIndex && actionIndex > quantityIndex);
  assert.match(productDrawer, /showModal\(\)/);
  assert.match(productDrawer, /is-closing/);
  assert.match(productDrawer, /prefers-reduced-motion/);
});

test('adding a product from the drawer does not reload the page', () => {
  assert.match(productDrawer, /event\.preventDefault\(\)/);
  assert.match(productDrawer, /new FormData\(form\)/);
  assert.match(productDrawer, /Accept: 'application\/json'/);
  assert.match(productDrawer, /data-cart-count/);
  assert.match(productDrawer, /data-cart-link-count/);
  assert.match(productDrawer, /Could not add item to cart\. Please try again\./);
  assert.match(orderActionRoute, /wantsJson/);
  assert.match(orderActionRoute, /jsonResponse\(\{ data: response\.body\.data, meta: null, errors: null \}, 200\)/);
});

test('cart and checkout pages omit the step strip and hide the active cart link on mobile', () => {
  assert.doesNotMatch(orderingPage, /grid-cols-3 gap-2 text-xs/);
  assert.doesNotMatch(orderingPage, /currentStepIndex/);
  const cartHeaderLink = orderingPage.match(/<a\s+href=\{cartPath\}[\s\S]*?<\/a>/)?.[0] ?? '';
  assert.ok(cartHeaderLink.length > 0);
  assert.match(cartHeaderLink, /hidden bg-hairline-soft font-medium text-ink sm:inline-flex/);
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
    'Please choose a size.',
  ];
  for (const key of keys) {
    assert.notEqual(translate('bn', key), key, `Missing Bangla translation for: ${key}`);
  }
});
