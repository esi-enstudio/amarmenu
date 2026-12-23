export function nextProductSortOrder(maxSortOrder: number): number {
  return Math.max(0, maxSortOrder) + 1;
}
