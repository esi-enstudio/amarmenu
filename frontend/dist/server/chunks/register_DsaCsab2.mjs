import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { o as setAuthToken, r as jsonResponse, t as apiFetch } from "./api_DrMzr9fs.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
// src/pages/api/auth/register.ts
var register_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
var POST = async ({ request, cookies }) => {
	const payload = await request.json().catch(() => ({}));
	const { status, body } = await apiFetch(cookies, "/auth/register", {
		method: "POST",
		body: JSON.stringify(payload)
	});
	if (status === 201 && body.data?.token) {
		setAuthToken(cookies, body.data.token, isSecureRequest(request));
		return jsonResponse({
			data: {
				user: body.data.user,
				restaurant: body.data.restaurant
			},
			meta: null,
			errors: null
		}, 201);
	}
	return jsonResponse(body, status);
};
// \0virtual:astro:page:src/pages/api/auth/register@_@ts
var page = () => register_exports;
export { page };
