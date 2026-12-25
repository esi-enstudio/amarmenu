import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { r as jsonResponse, t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/auth/forgot-password.ts
var forgot_password_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
var POST = async ({ request, cookies }) => {
	const payload = await request.json().catch(() => ({}));
	const { status, body } = await apiFetch(cookies, "/auth/forgot-password", {
		method: "POST",
		body: JSON.stringify(payload)
	});
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/auth/forgot-password@_@ts
var page = () => forgot_password_exports;
export { page };
