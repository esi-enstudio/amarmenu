import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { n as clearAuthToken, r as jsonResponse, t as apiFetch } from "./api_DrMzr9fs.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
// src/pages/api/auth/me.ts
var me_exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
var GET = async ({ request, cookies }) => {
	const { status, body } = await apiFetch(cookies, "/auth/me");
	if (status === 401) clearAuthToken(cookies, isSecureRequest(request));
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/auth/me@_@ts
var page = () => me_exports;
export { page };
