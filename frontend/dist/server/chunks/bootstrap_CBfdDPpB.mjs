import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { a as getCartToken, i as clearCartToken, n as cartRequestWithCookie, o as setCartToken, r as deleteCart } from "./cart-api_Dy9ZMWIb.mjs";
import { r as jsonResponse } from "./api_DrMzr9fs.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
// src/pages/api/cart/bootstrap.ts
var bootstrap_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function errorResponse(status, code, message) {
	return jsonResponse({
		data: null,
		meta: null,
		errors: [{
			code,
			message
		}]
	}, status);
}
function sanitizeTokenFields(value) {
	if (Array.isArray(value)) return value.map(sanitizeTokenFields);
	if (typeof value !== "object" || value === null) return value;
	return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "token").map(([key, item]) => [key, sanitizeTokenFields(item)]));
}
function isValidRequest(value) {
	if (typeof value !== "object" || value === null) return false;
	const body = value;
	if (typeof body.slug !== "string" || !/^[A-Za-z0-9-]+$/.test(body.slug) || body.fulfillment_type !== "dine_in" && body.fulfillment_type !== "takeaway") return false;
	if (body.fulfillment_type === "dine_in") return typeof body.table_code === "string" && body.table_code.length > 0 && body.table_code.length <= 8;
	return body.table_code === void 0;
}
function cartMismatch(body) {
	return body.errors?.some((error) => error.code === "cart_context_mismatch") ?? false;
}
var POST = async ({ request, cookies }) => {
	let input;
	try {
		input = await request.json();
	} catch {
		return errorResponse(400, "invalid_request", "A valid JSON request is required.");
	}
	if (!isValidRequest(input)) return errorResponse(400, "invalid_request", "A valid restaurant and ordering context are required.");
	const { slug, fulfillment_type: fulfillmentType, table_code: tableCode } = input;
	const payload = {
		fulfillment_type: fulfillmentType,
		...fulfillmentType === "dine_in" ? { table_code: tableCode } : {}
	};
	const path = `/public/restaurants/${encodeURIComponent(slug)}/cart`;
	const token = getCartToken(cookies);
	const secure = isSecureRequest(request);
	try {
		let response = await cartRequestWithCookie(path, {
			method: "POST",
			body: JSON.stringify(payload)
		}, token);
		if (response.status === 409 && cartMismatch(response.body)) {
			clearCartToken(cookies, secure);
			if (token) {
				const deleted = await deleteCart(slug, token);
				if (deleted.status !== 404 && (deleted.status < 200 || deleted.status >= 300)) return errorResponse(502, "cart_cleanup_failed", "The previous cart could not be cleared. Please try again.");
			}
			response = await cartRequestWithCookie(path, {
				method: "POST",
				body: JSON.stringify(payload)
			});
		}
		if (response.status >= 200 && response.status < 300 && response.cartToken) setCartToken(cookies, response.cartToken, secure);
		return jsonResponse(sanitizeTokenFields(response.body), response.status);
	} catch {
		return errorResponse(502, "upstream_unavailable", "Could not prepare your cart. Please try again.");
	}
};
// \0virtual:astro:page:src/pages/api/cart/bootstrap@_@ts
var page = () => bootstrap_exports;
export { page };
