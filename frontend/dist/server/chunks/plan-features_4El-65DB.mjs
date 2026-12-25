// src/lib/plan-features.ts
var PLAN_FEATURES = [{
	key: "variable_products",
	label: "Variable products",
	description: "Allow products with sizes and their own prices."
}, {
	key: "product_gallery",
	label: "Product gallery",
	description: "Allow uploading multiple gallery images for each product."
}];
var DEFAULT_PLAN_FEATURES = {
	variable_products: true,
	product_gallery: true
};
function planFeatureEnabled(flags, key) {
	return flags?.[key] ?? DEFAULT_PLAN_FEATURES[key];
}
export { PLAN_FEATURES as n, planFeatureEnabled as r, DEFAULT_PLAN_FEATURES as t };
