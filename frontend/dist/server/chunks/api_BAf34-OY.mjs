// src/lib/api.ts
var AUTH_COOKIE = "amarmenu_auth";
function apiBase() {
	return process.env.API_BASE_URL || "http://localhost:8081/api/v1";
}
function authCookieOptions() {
	return {
		httpOnly: true,
		sameSite: "lax",
		secure: true,
		path: "/",
		maxAge: 604800
	};
}
function getAuthToken(cookies) {
	return cookies.get("amarmenu_auth")?.value ?? null;
}
function setAuthToken(cookies, token) {
	cookies.set(AUTH_COOKIE, token, authCookieOptions());
}
function clearAuthToken(cookies) {
	cookies.set(AUTH_COOKIE, "", {
		...authCookieOptions(),
		maxAge: 0
	});
}
async function apiFetch(cookies, path, init = {}) {
	const token = getAuthToken(cookies);
	const headers = new Headers(init.headers);
	headers.set("Accept", "application/json");
	if (!(init.body instanceof FormData) && init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
	if (token) headers.set("Authorization", `Bearer ${token}`);
	const res = await fetch(`${apiBase()}${path}`, {
		...init,
		headers,
		cache: "no-store"
	});
	const body = await res.json().catch(() => ({
		data: null,
		meta: null,
		errors: [{
			code: "invalid_json",
			message: "Invalid server response."
		}]
	}));
	return {
		status: res.status,
		body
	};
}
async function publicApiFetchResponse(path, init = {}, cartToken) {
	const headers = new Headers(init.headers);
	headers.set("Accept", "application/json");
	if (!(init.body instanceof FormData) && init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
	if (cartToken) headers.set("X-Cart-Token", cartToken);
	return fetch(`${apiBase()}${path}`, {
		...init,
		headers,
		cache: "no-store"
	});
}
async function publicApiFetch(path, init = {}, cartToken) {
	const res = await publicApiFetchResponse(path, init, cartToken);
	const body = await res.json().catch(() => ({
		data: null,
		meta: null,
		errors: [{
			code: "invalid_json",
			message: "Invalid server response."
		}]
	}));
	return {
		status: res.status,
		body
	};
}
function jsonResponse(data, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" }
	});
}
export { publicApiFetchResponse as a, publicApiFetch as i, clearAuthToken as n, setAuthToken as o, jsonResponse as r, apiFetch as t };
