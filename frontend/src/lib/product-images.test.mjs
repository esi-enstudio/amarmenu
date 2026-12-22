import assert from 'node:assert/strict';
import test from 'node:test';

const imageModule = await import('./product-images.js').catch(() => ({}));

function getCountProductImages() {
  assert.equal(typeof imageModule.countProductImages, 'function', 'countProductImages should be available');
  return imageModule.countProductImages;
}

function getExceedsProductImageLimit() {
  assert.equal(
    typeof imageModule.exceedsProductImageLimit,
    'function',
    'exceedsProductImageLimit should be available',
  );
  return imageModule.exceedsProductImageLimit;
}

test('replacing an existing main image does not increase the product image count', () => {
  const countProductImages = getCountProductImages();

  assert.deepEqual(
    countProductImages({
      existingImageCount: 3,
      existingMainImage: true,
      removeMainImage: false,
      removedGalleryImages: 0,
      hasSelectedMainImage: true,
      selectedGalleryImages: 0,
    }),
    { totalCount: 3, addedCount: 0 },
  );
});

test('removing the current main image and selecting another keeps the count accurate', () => {
  const countProductImages = getCountProductImages();

  assert.deepEqual(
    countProductImages({
      existingImageCount: 3,
      existingMainImage: true,
      removeMainImage: true,
      removedGalleryImages: 1,
      hasSelectedMainImage: true,
      selectedGalleryImages: 1,
    }),
    { totalCount: 3, addedCount: 2 },
  );
});

test('new main and gallery selections count toward the same quota', () => {
  const countProductImages = getCountProductImages();

  assert.deepEqual(
    countProductImages({
      existingImageCount: 0,
      existingMainImage: false,
      removeMainImage: false,
      removedGalleryImages: 0,
      hasSelectedMainImage: true,
      selectedGalleryImages: 4,
    }),
    { totalCount: 5, addedCount: 5 },
  );
});

test('removing an existing main image without replacement reduces the count', () => {
  const countProductImages = getCountProductImages();

  assert.deepEqual(
    countProductImages({
      existingImageCount: 3,
      existingMainImage: true,
      removeMainImage: true,
      removedGalleryImages: 0,
      hasSelectedMainImage: false,
      selectedGalleryImages: 0,
    }),
    { totalCount: 2, addedCount: 0 },
  );
});

test('combined image selections exceeding the plan limit are rejected', () => {
  const exceedsProductImageLimit = getExceedsProductImageLimit();

  assert.equal(exceedsProductImageLimit({ totalCount: 6, addedCount: 6 }, 5), true);
});

test('replacing a main image at the plan limit remains allowed', () => {
  const exceedsProductImageLimit = getExceedsProductImageLimit();

  assert.equal(exceedsProductImageLimit({ totalCount: 5, addedCount: 0 }, 5), false);
});

test('existing over-limit images do not block edits that add no images', () => {
  const exceedsProductImageLimit = getExceedsProductImageLimit();

  assert.equal(exceedsProductImageLimit({ totalCount: 6, addedCount: 0 }, 5), false);
});
