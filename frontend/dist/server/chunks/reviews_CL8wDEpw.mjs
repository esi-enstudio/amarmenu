import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { i as publicApiFetch, r as jsonResponse } from "./api_DrMzr9fs.mjs";
// src/pages/api/order/reviews.ts
var reviews_exports = /* @__PURE__ */ __exportAll({
	GET: () => GET,
	POST: () => POST
});
var slugPattern = /^[A-Za-z0-9-]+$/;
var productPattern = /^[A-Za-z0-9-]+$/;
function validationError(message, field, status = 422) {
	return jsonResponse({
		data: null,
		meta: null,
		errors: [{
			code: "validation_error",
			message,
			field
		}]
	}, status);
}
function reviewsPath(slug, product) {
	return `/public/restaurants/${encodeURIComponent(slug)}/menu-products/${encodeURIComponent(product)}/reviews`;
}
var GET = async ({ url }) => {
	const slug = url.searchParams.get("slug") ?? "";
	const product = url.searchParams.get("product") ?? "";
	const cursor = url.searchParams.get("cursor");
	const perPage = url.searchParams.get("per_page");
	if (!slugPattern.test(slug) || !productPattern.test(product)) return validationError("Invalid review request.", "product");
	const query = new URLSearchParams();
	if (cursor) query.set("cursor", cursor);
	if (perPage) query.set("per_page", perPage);
	const suffix = query.size > 0 ? `?${query.toString()}` : "";
	const { status, body } = await publicApiFetch(`${reviewsPath(slug, product)}${suffix}`);
	return jsonResponse(body, status);
};
var POST = async ({ request }) => {
	let payload;
	try {
		const parsed = await request.json();
		if (typeof parsed !== "object" || parsed === null) return validationError("Invalid review request.", "product", 400);
		payload = parsed;
	} catch {
		return validationError("Invalid review request.", "product", 400);
	}
	const slug = typeof payload.slug === "string" ? payload.slug.trim() : "";
	const product = typeof payload.product === "string" ? payload.product.trim() : "";
	if (!slugPattern.test(slug) || !productPattern.test(product)) return validationError("Invalid review request.", "product");
	const rating = typeof payload.rating === "number" ? payload.rating : Number(payload.rating);
	const reviewerName = typeof payload.reviewer_name === "string" ? payload.reviewer_name.trim() : "";
	const comment = typeof payload.comment === "string" ? payload.comment.trim() : "";
	const { status, body } = await publicApiFetch(reviewsPath(slug, product), {
		method: "POST",
		body: JSON.stringify({
			rating,
			reviewer_name: reviewerName === "" ? null : reviewerName,
			comment: comment === "" ? null : comment
		})
	});
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/order/reviews@_@ts
var page = () => reviews_exports;
export { page };
