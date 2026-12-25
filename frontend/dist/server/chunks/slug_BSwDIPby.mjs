import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { i as publicApiFetch, r as jsonResponse } from "./api_DrMzr9fs.mjs";
// src/pages/api/auth/slug.ts
var slug_exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
var GET = async ({ request }) => {
	const name = (new URL(request.url).searchParams.get("name") || "").trim();
	const query = name ? `?name=${encodeURIComponent(name)}` : "";
	const { status, body } = await publicApiFetch(`/public/restaurant-slug${query}`);
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/auth/slug@_@ts
var page = () => slug_exports;
export { page };
