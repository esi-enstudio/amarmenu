import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { a as getCartToken, i as clearCartToken, t as cartRequest } from "./cart-api_D3I4iCKH.mjs";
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
function cartItemPath(slug, productId) {
	return `/public/restaurants/${encodeURIComponent(slug)}/cart/items/${encodeURIComponent(productId)}`;
}
var POST = async ({ request, cookies }) => {
	let form;
	try {
		form = await request.formData();
	} catch {
		return redirectTo("/");
	}
	const intent = formString(form, "intent");
	let context;
	try {
		context = orderingContext(form);
	} catch (error) {
		return redirectWithError("/", error instanceof Error ? error.message : "Invalid ordering context.");
	}
	const token = getCartToken(cookies);
	const ensureToken = () => {
		if (token) return null;
		clearCartToken(cookies);
		return redirectTo(context.pagePath);
	};
	const handleCartFailure = (response, fallback) => {
		if (response.status === 409 || response.status === 404) {
			clearCartToken(cookies);
			return redirectTo(context.pagePath);
		}
		if (response.status < 200 || response.status >= 300) return redirectWithError(context.pagePath, errorMessage(response.body, fallback));
		return null;
	};
	try {
		if (intent === "add") {
			const missing = ensureToken();
			if (missing) return missing;
			const productId = formString(form, "product_id");
			const quantity = parseQuantity(form);
			if (!productId) return redirectWithError(context.pagePath, "Missing product.");
			if (quantity === null) return redirectWithError(context.pagePath, "Quantity must be between 1 and 50.");
			return handleCartFailure(await cartRequest(`/public/restaurants/${encodeURIComponent(context.slug)}/cart/items`, {
				method: "POST",
				body: JSON.stringify({
					product_id: productId,
					quantity
				})
			}, token), "Could not update your cart.") ?? redirectTo(context.pagePath);
		}
		if (intent === "update") {
			const missing = ensureToken();
			if (missing) return missing;
			const productId = formString(form, "product_id");
			const quantity = parseQuantity(form);
			if (!productId) return redirectWithError(context.pagePath, "Missing product.");
			if (quantity === null) return redirectWithError(context.pagePath, "Quantity must be between 1 and 50.");
			return handleCartFailure(await cartRequest(cartItemPath(context.slug, productId), {
				method: "PATCH",
				body: JSON.stringify({ quantity })
			}, token), "Could not update your cart.") ?? redirectTo(context.pagePath);
		}
		if (intent === "remove") {
			const missing = ensureToken();
			if (missing) return missing;
			const productId = formString(form, "product_id");
			if (!productId) return redirectWithError(context.pagePath, "Missing product.");
			return handleCartFailure(await cartRequest(cartItemPath(context.slug, productId), { method: "DELETE" }, token), "Could not update your cart.") ?? redirectTo(context.pagePath);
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
			if (!order?.order_number || !order.tracking_token) return redirectWithError(context.pagePath, errorMessage(response.body, "Could not place your order."));
			clearCartToken(cookies);
			return redirectTo(`/orders/${encodeURIComponent(order.order_number)}?token=${encodeURIComponent(order.tracking_token)}`);
		}
	} catch {
		return redirectWithError(context.pagePath, intent === "place" ? "Could not place your order. Please try again." : "Could not update your cart. Please try again.");
	}
	return redirectTo(context.pagePath);
};
// \0virtual:astro:page:src/pages/api/order/action@_@ts
var page = () => action_exports;
export { page };
