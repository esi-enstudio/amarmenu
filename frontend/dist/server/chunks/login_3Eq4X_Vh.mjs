import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { o as setAuthToken, r as jsonResponse, t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/api/auth/login.ts
var login_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
var POST = async ({ request, cookies }) => {
	const payload = await request.json().catch(() => ({}));
	const { status, body } = await apiFetch(cookies, "/auth/login", {
		method: "POST",
		body: JSON.stringify(payload)
	});
	if (status === 200 && body.data?.token) {
		setAuthToken(cookies, body.data.token);
		return jsonResponse({
			data: { user: body.data.user },
			meta: null,
			errors: null
		}, 200);
	}
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/auth/login@_@ts
var page = () => login_exports;
export { page };
