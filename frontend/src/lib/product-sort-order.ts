import type { Product } from './types';

export function nextProductSortOrder(products: Pick<Product, 'sort_order'>[]): number {
  const highest = products.reduce(
    (current, product) => Math.max(current, product.sort_order ?? 0),
    0,
  );

  return highest + 1;
}
