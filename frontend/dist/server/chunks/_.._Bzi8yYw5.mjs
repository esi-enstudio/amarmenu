import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { s as storageAssetUrl } from "./api_DrMzr9fs.mjs";
// src/pages/storage/[...path].ts
var ____path__exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
var SAFE_PATH = /^[A-Za-z0-9._/-]+$/;
var GET = async ({ params }) => {
	const path = (params.path ?? "").replace(/^\/+/, "");
	if (!path || path.includes("..") || !SAFE_PATH.test(path)) return new Response("Not found", { status: 404 });
	try {
		const res = await fetch(storageAssetUrl(path));
		if (!res.ok) return new Response("Not found", { status: res.status === 404 ? 404 : 502 });
		const body = await res.arrayBuffer();
		return new Response(body, {
			status: 200,
			headers: {
				"Content-Type": res.headers.get("content-type") ?? "application/octet-stream",
				"Cache-Control": "public, max-age=31536000, immutable"
			}
		});
	} catch {
		return new Response("Not found", { status: 404 });
	}
};
// \0virtual:astro:page:src/pages/storage/[...path]@_@ts
var page = () => ____path__exports;
export { page };
