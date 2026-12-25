import { a as publicApiFetchResponse, i as publicApiFetch } from "./api_DrMzr9fs.mjs";
// src/lib/cart-session.ts
var CART_COOKIE = "amarmenu_cart";
function cartCookieOptions(secure = false) {
	return {
		httpOnly: true,
		sameSite: "lax",
		secure: secure || Boolean(typeof Object.assign({
			"ASSETS_PREFIX": void 0,
			"BASE_URL": "/",
			"DEV": false,
			"MODE": "production",
			"PROD": true,
			"SITE": void 0,
			"SSR": true
		}, {}) !== "undefined" && Object.assign({
			"ASSETS_PREFIX": void 0,
			"BASE_URL": "/",
			"DEV": false,
			"MODE": "production",
			"PROD": true,
			"SITE": void 0,
			"SSR": true
		}, {}).PROD),
		path: "/",
		maxAge: 604800
	};
}
function getCartToken(cookies) {
	return cookies.get("amarmenu_cart")?.value ?? null;
}
function setCartToken(cookies, token, secure = false) {
	cookies.set(CART_COOKIE, token, cartCookieOptions(secure));
}
function clearCartToken(cookies, secure = false) {
	cookies.set(CART_COOKIE, "", {
		...cartCookieOptions(secure),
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
