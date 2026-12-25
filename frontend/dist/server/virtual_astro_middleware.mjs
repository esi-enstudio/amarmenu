import { pt as defineMiddleware, t as sequence } from "./chunks/sequence_ClS7mU7k.mjs";
import { r as runWithClientIp, t as clientIpFromHeaders } from "./chunks/request-context_axAMCoqr.mjs";
import { r as isSecureRequest, t as applyGlobalSecurityHeaders } from "./chunks/security-headers_5FwvwnQq.mjs";
// src/middleware.ts
var AUTH_COOKIE = "amarmenu_auth";
var onRequest$1 = defineMiddleware(async (context, next) => {
	const token = context.cookies.get(AUTH_COOKIE)?.value;
	const { pathname } = context.url;
	const clientIp = clientIpFromHeaders(context.request.headers);
	const secure = isSecureRequest(context.request);
	const withSecurityHeaders = (response) => {
		applyGlobalSecurityHeaders(response.headers, secure);
		return response;
	};
	if ((pathname.startsWith("/dashboard") || pathname.startsWith("/platform-admin")) && !token) {
		const url = new URL("/login", context.url);
		url.searchParams.set("next", pathname + context.url.search);
		return withSecurityHeaders(context.redirect(url.pathname + url.search));
	}
	if ((pathname === "/login" || pathname === "/register") && token) return withSecurityHeaders(context.redirect("/dashboard"));
	return withSecurityHeaders(await runWithClientIp(clientIp, () => next()));
});
// \0virtual:astro:middleware
var onRequest = sequence(onRequest$1);
export { onRequest };
