import { a as publicApiFetchResponse, i as publicApiFetch } from "./api_BAf34-OY.mjs";
// src/lib/cart-session.ts
var CART_COOKIE = "amarmenu_cart";
function cartCookieOptions() {
	return {
		httpOnly: true,
		sameSite: "lax",
		secure: true,
		path: "/",
		maxAge: 604800
	};
}
function getCartToken(cookies) {
	return cookies.get("amarmenu_cart")?.value ?? null;
}
function setCartToken(cookies, token) {
	cookies.set(CART_COOKIE, token, cartCookieOptions());
}
function clearCartToken(cookies) {
	cookies.set(CART_COOKIE, "", {
		...cartCookieOptions(),
		maxAge: 0
	});
}
// src/lib/cart-api.ts
async function cartRequest(path, init = {}, token) {
	return publicApiFetch(path, init, token);
}
async function cartRequestWithCookie(path, init = {}, token) {
	const response = await publicApiFetchResponse(path, init, token);
	const cookiePair = (response.headers.get("set-cookie") ?? "").split(";", 1)[0]?.trim() ?? "";
	const cookiePrefix = `${CART_COOKIE}=`;
	const cartToken = cookiePair.startsWith(cookiePrefix) ? cookiePair.slice(cookiePrefix.length) : null;
	const body = await response.json().catch(() => ({
		data: null,
		meta: null,
		errors: [{
			code: "invalid_json",
			message: "Invalid server response."
		}]
	}));
	return {
		status: response.status,
		body,
		cartToken
	};
}
async function deleteCart(slug, token) {
	return cartRequest(`/public/restaurants/${encodeURIComponent(slug)}/cart`, { method: "DELETE" }, token);
}
export { getCartToken as a, clearCartToken as i, cartRequestWithCookie as n, setCartToken as o, deleteCart as r, cartRequest as t };
