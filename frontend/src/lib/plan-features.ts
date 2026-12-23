export type PlanFeatureKey = 'variable_products' | 'product_gallery';

export type PlanFeatureDefinition = {
  key: PlanFeatureKey;
  label: string;
  description: string;
};

export const PLAN_FEATURES: PlanFeatureDefinition[] = [
  {
    key: 'variable_products',
    label: 'Variable products',
    description: 'Allow products with sizes and their own prices.',
  },
  {
    key: 'product_gallery',
    label: 'Product gallery',
    description: 'Allow uploading multiple gallery images for each product.',
  },
];

export const DEFAULT_PLAN_FEATURES: Record<PlanFeatureKey, boolean> = {
  variable_products: true,
  product_gallery: true,
};

export function planFeatureEnabled(
  flags: Record<string, boolean> | undefined,
  key: PlanFeatureKey,
): boolean {
  return flags?.[key] ?? DEFAULT_PLAN_FEATURES[key];
}
