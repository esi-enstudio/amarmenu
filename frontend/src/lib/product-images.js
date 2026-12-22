/**
 * @param {{
 *   existingImageCount: number;
 *   existingMainImage: boolean;
 *   removeMainImage: boolean;
 *   removedGalleryImages: number;
 *   hasSelectedMainImage: boolean;
 *   selectedGalleryImages: number;
 * }} selection
 * @returns {{ totalCount: number; addedCount: number }}
 */
export function countProductImages(selection) {
  const existingImageCount = Math.max(0, Math.trunc(selection.existingImageCount));
  const removedGalleryImages = Math.max(0, Math.trunc(selection.removedGalleryImages));
  const selectedGalleryImages = Math.max(0, Math.trunc(selection.selectedGalleryImages));
  const removedMainImage = selection.existingMainImage && selection.removeMainImage ? 1 : 0;
  const removedCount = Math.min(existingImageCount, removedMainImage + removedGalleryImages);
  const retainedCount = existingImageCount - removedCount;
  const addedMainImage =
    selection.hasSelectedMainImage && (!selection.existingMainImage || selection.removeMainImage) ? 1 : 0;
  const addedCount = addedMainImage + selectedGalleryImages;

  return {
    totalCount: retainedCount + addedCount,
    addedCount,
  };
}

/**
 * @param {{ totalCount: number; addedCount: number }} imageCounts
 * @param {number} maxImages
 */
export function exceedsProductImageLimit(imageCounts, maxImages) {
  return imageCounts.addedCount > 0 && imageCounts.totalCount > maxImages;
}
