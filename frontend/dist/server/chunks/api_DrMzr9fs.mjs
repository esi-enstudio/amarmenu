import { n as getClientIp } from "./request-context_axAMCoqr.mjs";
// src/lib/api.ts
var AUTH_COOKIE = "amarmenu_auth";
function importMetaEnv(name) {
	return (typeof Object.assign({
		"ASSETS_PREFIX": void 0,
		"BASE_URL": "/",
		"DEV": false,
		"MODE": "production",
		"PROD": true,
		"SITE": void 0,
		"SSR": true
	}, { API_BASE_URL: "http://localhost:8081/api/v1" }) === "undefined" ? void 0 : Object.assign({
		"ASSETS_PREFIX": void 0,
		"BASE_URL": "/",
		"DEV": false,
		"MODE": "production",
		"PROD": true,
		"SITE": void 0,
		"SSR": true
	}, { API_BASE_URL: "http://localhost:8081/api/v1" }))?.[name];
}
function apiBase() {
	return process.env.API_BASE_URL || String(importMetaEnv("API_BASE_URL") || "") || "http://localhost:8080/api/v1";
}
function storageAssetUrl(path) {
	const base = apiBase();
	return `${new URL(base).origin}/storage/${path.replace(/^\/+/, "")}`;
}
function authCookieOptions(secure = false) {
	return {
		httpOnly: true,
		sameSite: "lax",
		secure: secure || Boolean(importMetaEnv("PROD")),
		path: "/",
		maxAge: 604800
	};
}
function getAuthToken(cookies) {
	return cookies.get("amarmenu_auth")?.value ?? null;
}
function setAuthToken(cookies, token, secure = false) {
	cookies.set(AUTH_COOKIE, token, authCookieOptions(secure));
}
function clearAuthToken(cookies, secure = false) {
	cookies.set(AUTH_COOKIE, "", {
		...authCookieOptions(secure),
		maxAge: 0
	});
}
async function apiFetch(cookies, path, init = {}) {
	const token = getAuthToken(cookies);
	const headers = new Headers(init.headers);
	headers.set("Accept", "application/json");
	if (!(init.body instanceof FormData) && init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
	if (token) headers.set("Authorization", `Bearer ${token}`);
	const clientIp = getClientIp();
	if (clientIp) headers.set("X-Forwarded-For", clientIp);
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
	const clientIp = getClientIp();
	if (clientIp) headers.set("X-Forwarded-For", clientIp);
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
export { publicApiFetchResponse as a, publicApiFetch as i, clearAuthToken as n, setAuthToken as o, jsonResponse as r, storageAssetUrl as s, apiFetch as t };
