import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { a as publicApiFetchResponse } from "./api_BAf34-OY.mjs";
// src/pages/api/public/tables/[code]/qr.ts
var qr_exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
var GET = async ({ params }) => {
	const code = params.code ?? "";
	const upstream = await publicApiFetchResponse(`/public/tables/${encodeURIComponent(code)}/qr`);
	const contentType = upstream.headers.get("content-type");
	const headers = contentType ? { "Content-Type": contentType } : void 0;
	return new Response(upstream.body, {
		status: upstream.status,
		headers
	});
};
// \0virtual:astro:page:src/pages/api/public/tables/[code]/qr@_@ts
var page = () => qr_exports;
export { page };
