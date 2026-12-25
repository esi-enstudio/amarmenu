import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { r as jsonResponse } from "./api_DrMzr9fs.mjs";
import { a as getCartToken, i as clearCartToken, t as cartRequest } from "./cart-api_Dy9ZMWIb.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
// src/pages/api/order/action.ts
var action_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function formString(form, key) {
	const value = form.get(key);
	return typeof value === "string" ? value.trim() : "";
}
function orderingContext(form) {
	const slug = formString(form, "slug");
	if (!/^[A-Za-z0-9-]+$/.test(slug)) throw new Error("Invalid restaurant.");
	const fulfillmentType = formString(form, "fulfillment_type");
	if (fulfillmentType === "takeaway") return {
		slug,
		fulfillmentType,
		pagePath: `/order/${encodeURIComponent(slug)}`
	};
	if (fulfillmentType === "dine_in") {
		const tableCode = formString(form, "table_code");
		if (!tableCode || tableCode.length > 8 || /[/\\\u0000-\u001f]/.test(tableCode)) throw new Error("Invalid table.");
		return {
			slug,
			fulfillmentType,
			tableCode,
			pagePath: `/t/${encodeURIComponent(tableCode)}`
		};
	}
	throw new Error("Invalid ordering context.");
}
function parseStage(form) {
	const stage = formString(form, "stage");
	return stage === "cart" || stage === "checkout" ? stage : "menu";
}
function stagePath(context, stage) {
	return stage === "menu" ? context.pagePath : `${context.pagePath}/${stage}`;
}
function parseQuantity(form) {
	const value = Number(formString(form, "quantity"));
	if (!Number.isInteger(value) || value < 1 || value > 50) return null;
	return value;
}
function errorMessage(body, fallback) {
	return body.errors?.[0]?.message || fallback;
}
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
function redirectWithError(pagePath, message) {
	return redirectTo(`${pagePath}?error=${encodeURIComponent(message)}`);
}
function cartItemPath(slug, itemId) {
	return `/public/restaurants/${encodeURIComponent(slug)}/cart/items/${encodeURIComponent(itemId)}`;
}
var POST = async ({ request, cookies }) => {
	let form;
	try {
		form = await request.formData();
	} catch {
		return redirectTo("/");
	}
	const intent = formString(form, "intent");
	const secure = isSecureRequest(request);
	const wantsJson = (intent === "add" || intent === "update") && (request.headers.get("accept") ?? "").includes("application/json");
	const jsonError = (message, status, code = "validation_error") => jsonResponse({
		data: null,
		meta: null,
		errors: [{
			code,
			message
		}]
	}, status);
	let context;
	try {
		context = orderingContext(form);
	} catch (error) {
		const message = error instanceof Error ? error.message : "Invalid ordering context.";
		return wantsJson ? jsonError(message, 422) : redirectWithError("/", message);
	}
	const stage = parseStage(form);
	const pagePath = stagePath(context, stage);
	const token = getCartToken(cookies);
	const ensureToken = () => {
		if (token) return null;
		clearCartToken(cookies, secure);
		return wantsJson ? jsonError("Your cart was reset. Please try adding the item again.", 409, "cart_required") : redirectTo(pagePath);
	};
	const handleCartFailure = (response, fallback) => {
		if (response.status === 409 || response.status === 404) {
			clearCartToken(cookies, secure);
			return redirectTo(context.pagePath);
		}
		if (response.status < 200 || response.status >= 300) return redirectWithError(pagePath, errorMessage(response.body, fallback));
		return null;
	};
	try {
		if (intent === "add") {
			const missing = ensureToken();
			if (missing) return missing;
			const productId = formString(form, "product_id");
			const variantId = formString(form, "variant_id");
			const quantity = parseQuantity(form);
			if (!productId) return wantsJson ? jsonError("Missing product.", 422) : redirectWithError(pagePath, "Missing product.");
			if (quantity === null) {
				const message = "Quantity must be between 1 and 50.";
				return wantsJson ? jsonError(message, 422) : redirectWithError(pagePath, message);
			}
			const payload = {
				product_id: productId,
				quantity,
				...variantId ? { variant_id: variantId } : {}
			};
			const response = await cartRequest(`/public/restaurants/${encodeURIComponent(context.slug)}/cart/items`, {
				method: "POST",
				body: JSON.stringify(payload)
			}, token);
			if (wantsJson) {
				if (response.status === 409 || response.status === 404) {
					clearCartToken(cookies, secure);
					return jsonResponse(response.body, response.status);
				}
				if (response.status < 200 || response.status >= 300) return jsonResponse(response.body, response.status);
				return jsonResponse({
					data: response.body.data,
					meta: null,
					errors: null
				}, 200);
			}
			return handleCartFailure(response, "Could not update your cart.") ?? redirectTo(pagePath);
		}
		if (intent === "update") {
			const missing = ensureToken();
			if (missing) return missing;
			const itemId = formString(form, "cart_item_id") || formString(form, "product_id");
			const quantity = parseQuantity(form);
			if (!itemId) return wantsJson ? jsonError("Missing cart item.", 422) : redirectWithError(pagePath, "Missing cart item.");
			if (quantity === null) {
				const message = "Quantity must be between 1 and 50.";
				return wantsJson ? jsonError(message, 422) : redirectWithError(pagePath, message);
			}
			const response = await cartRequest(cartItemPath(context.slug, itemId), {
				method: "PATCH",
				body: JSON.stringify({ quantity })
			}, token);
			if (wantsJson) {
				if (response.status === 409 || response.status === 404) {
					clearCartToken(cookies, secure);
					return jsonResponse(response.body, response.status);
				}
				if (response.status < 200 || response.status >= 300) return jsonResponse(response.body, response.status);
				return jsonResponse({
					data: response.body.data,
					meta: null,
					errors: null
				}, 200);
			}
			return handleCartFailure(response, "Could not update your cart.") ?? redirectTo(pagePath);
		}
		if (intent === "remove") {
			const missing = ensureToken();
			if (missing) return missing;
			const itemId = formString(form, "cart_item_id") || formString(form, "product_id");
			if (!itemId) return redirectWithError(pagePath, "Missing cart item.");
			return handleCartFailure(await cartRequest(cartItemPath(context.slug, itemId), { method: "DELETE" }, token), "Could not update your cart.") ?? redirectTo(pagePath);
		}
		if (intent === "place") {
			const missing = ensureToken();
			if (missing) return missing;
			const payload = {
				customer_name: formString(form, "customer_name") || null,
				customer_phone: formString(form, "customer_phone") || null,
				note: formString(form, "note") || null
			};
			const response = await cartRequest(`/public/restaurants/${encodeURIComponent(context.slug)}/orders`, {
				method: "POST",
				body: JSON.stringify(payload)
			}, token);
			const failure = handleCartFailure(response, "Could not place your order.");
			if (failure) return failure;
			const order = response.body.data;
			if (!order?.order_number || !order.tracking_token) return redirectWithError(pagePath, errorMessage(response.body, "Could not place your order."));
			clearCartToken(cookies, secure);
			return redirectTo(`/orders/${encodeURIComponent(order.order_number)}?token=${encodeURIComponent(order.tracking_token)}`);
		}
	} catch {
		const message = intent === "place" ? "Could not place your order. Please try again." : "Could not update your cart. Please try again.";
		return wantsJson ? jsonError(message, 500, "server_error") : redirectWithError(pagePath, message);
	}
	return redirectTo(pagePath);
};
// \0virtual:astro:page:src/pages/api/order/action@_@ts
var page = () => action_exports;
export { page };
