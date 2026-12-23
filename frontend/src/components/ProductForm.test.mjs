import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const productForm = await readFile(new URL('./ProductForm.astro', import.meta.url), 'utf8');

test('product images input supports the plan quota and multiple files', () => {
  assert.match(productForm, /name="image"/);
  assert.match(productForm, /name="images\[\]"/);
  assert.match(productForm, /type="file"/);
  assert.match(productForm, /\bmultiple\b/);
  assert.match(productForm, /maxImagesPerProduct/);
});

test('product form separates existing and newly selected image previews', () => {
  assert.match(productForm, /data-main-image-preview/);
  assert.match(productForm, /data-gallery-image-preview/);
  assert.match(productForm, /data-selected-main-preview/);
  assert.match(productForm, /data-selected-gallery-preview/);
  assert.match(productForm, /URL\.createObjectURL/);
  assert.match(productForm, /URL\.revokeObjectURL/);
});

test('selected preview images can be removed before upload', () => {
  assert.match(productForm, /data-remove-image-label/);
  assert.match(productForm, /removeSelectedFile/);
  assert.match(productForm, /new DataTransfer\(\)/);
  assert.match(productForm, /removeButton\.addEventListener\('click'/);
});

test('newly selected gallery images are added to the existing selection', () => {
  assert.match(productForm, /selectedFiles\.get\(galleryImageInput\)/);
  assert.match(productForm, /\[\.\.\.previousFiles, \.\.\.addedFiles\]/);
});

test('duplicate selected images are skipped before upload', () => {
  assert.match(productForm, /data-duplicate-image-message/);
  assert.match(productForm, /data-image-duplicate-error/);
  assert.match(productForm, /const fileKey = \(file: File\)/);
  assert.match(productForm, /seenKeys\.has\(key\)/);
});

test('main and gallery image previews appear below their upload fields', () => {
  const mainInputIndex = productForm.indexOf('name="image"');
  const mainPreviewIndex = productForm.indexOf('data-main-image-preview');
  const galleryInputIndex = productForm.indexOf('name="images[]"');
  const galleryPreviewIndex = productForm.indexOf('data-gallery-image-preview');

  assert.ok(mainPreviewIndex > mainInputIndex);
  assert.ok(galleryPreviewIndex > galleryInputIndex);
});

test('image upload controls only reference field error ids when an error is rendered', () => {
  assert.match(productForm, /aria-describedby=\{fieldError\('image'\)\s*\?/);
  assert.match(productForm, /aria-describedby=\{isGalleryImageFieldError\s*\?/);
});

test('product form restores submitted values after validation errors', () => {
  for (const field of ['name', 'menu_category_id', 'price', 'description', 'sort_order', 'is_available']) {
    assert.match(productForm, new RegExp(`oldValues\\.${field}`));
  }
});

test('product form associates validation messages with the failing field', () => {
  assert.match(productForm, /errorField/);
  assert.match(productForm, /product-price-error/);
  assert.match(productForm, /aria-invalid/);
  assert.match(productForm, /formError/);
});

test('product form supports variable products with at least two editable sizes', () => {
  assert.match(productForm, /data-variable-toggle/);
  assert.match(productForm, /data-variants-panel/);
  assert.match(productForm, /data-variant-template/);
  assert.match(productForm, /variants\[\$\{index\}\]\[name\]/);
  assert.match(productForm, /variants\[\$\{index\}\]\[price\]/);
  assert.match(productForm, /getVariantRows\(\)\.length > 2/);
  assert.match(productForm, /oldValues\.variants_json/);
});

test('product form hides plan-gated variable and gallery controls', () => {
  assert.match(productForm, /allowVariableProducts/);
  assert.match(productForm, /allowProductGallery/);
  assert.match(productForm, /hidden=\{!canUseVariableProducts\}/);
  assert.match(productForm, /hidden=\{!canUseProductGallery\}/);
});

test('product form uses the next display order for new products', () => {
  assert.match(productForm, /defaultSortOrder/);
  assert.match(productForm, /oldValues\.sort_order \?\? product\?\.sort_order \?\? defaultSortOrder/);
});
