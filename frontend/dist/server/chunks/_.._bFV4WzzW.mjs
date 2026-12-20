import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { r as jsonResponse, t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/api/backend/[...path].ts
var ____path__exports = /* @__PURE__ */ __exportAll({
	DELETE: () => DELETE,
	GET: () => GET,
	PATCH: () => PATCH,
	POST: () => POST,
	PUT: () => PUT
});
var handler = async ({ params, request, url, cookies }) => {
	const target = `/${params.path || ""}${url.search}`;
	const method = request.method.toUpperCase();
	const headers = new Headers();
	const contentType = request.headers.get("content-type");
	if (contentType) headers.set("Content-Type", contentType);
	const init = {
		method,
		headers
	};
	if (!["GET", "HEAD"].includes(method)) init.body = await request.arrayBuffer();
	const { status, body } = await apiFetch(cookies, target, init);
	return jsonResponse(body, status);
};
var GET = handler;
var POST = handler;
var PATCH = handler;
var PUT = handler;
var DELETE = handler;
// \0virtual:astro:page:src/pages/api/backend/[...path]@_@ts
var page = () => ____path__exports;
export { page };
