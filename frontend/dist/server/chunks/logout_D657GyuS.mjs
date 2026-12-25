import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { n as clearAuthToken, r as jsonResponse, t as apiFetch } from "./api_DrMzr9fs.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
// src/pages/api/auth/logout.ts
var logout_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
var POST = async ({ request, cookies }) => {
	const { status, body } = await apiFetch(cookies, "/auth/logout", { method: "POST" });
	clearAuthToken(cookies, isSecureRequest(request));
	if ((request.headers.get("accept") || "").includes("text/html")) return new Response(null, {
		status: 303,
		headers: { Location: "/" }
	});
	return jsonResponse(status >= 200 && status < 300 ? body : {
		data: { logged_out: true },
		meta: null,
		errors: null
	}, 200);
};
// \0virtual:astro:page:src/pages/api/auth/logout@_@ts
var page = () => logout_exports;
export { page };
