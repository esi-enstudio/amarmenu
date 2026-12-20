import { lt as defineMiddleware, t as sequence } from "./chunks/sequence_BJk_S_TY.mjs";
// src/middleware.ts
var AUTH_COOKIE = "amarmenu_auth";
var onRequest$1 = defineMiddleware(async (context, next) => {
	const token = context.cookies.get(AUTH_COOKIE)?.value;
	const { pathname } = context.url;
	if ((pathname.startsWith("/dashboard") || pathname.startsWith("/platform-admin")) && !token) {
		const url = new URL("/login", context.url);
		url.searchParams.set("next", pathname + context.url.search);
		return context.redirect(url.pathname + url.search);
	}
	if ((pathname === "/login" || pathname === "/register") && token) return context.redirect("/dashboard");
	return next();
});
// \0virtual:astro:middleware
var onRequest = sequence(onRequest$1);
export { onRequest };
