import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { i as publicApiFetch, r as jsonResponse } from "./api_DrMzr9fs.mjs";
// src/pages/api/auth/availability.ts
var availability_exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
var GET = async ({ request }) => {
	const url = new URL(request.url);
	const params = new URLSearchParams();
	const email = (url.searchParams.get("email") || "").trim();
	const phone = (url.searchParams.get("phone") || "").trim();
	if (email) params.set("email", email);
	if (phone) params.set("phone", phone);
	const query = params.toString();
	const { status, body } = await publicApiFetch(`/public/account-availability${query ? `?${query}` : ""}`);
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/auth/availability@_@ts
var page = () => availability_exports;
export { page };
