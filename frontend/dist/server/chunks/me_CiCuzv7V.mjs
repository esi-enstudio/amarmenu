import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { r as jsonResponse, t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/api/auth/me.ts
var me_exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
var GET = async ({ cookies }) => {
	const { status, body } = await apiFetch(cookies, "/auth/me");
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/auth/me@_@ts
var page = () => me_exports;
export { page };
