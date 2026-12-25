import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { r as realtimeAuthResponse, t as isPusherSocketId } from "./realtime-auth_BhTBLJJc.mjs";
// src/pages/api/realtime/user-auth.ts
var user_auth_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
var POST = async ({ request, cookies, url }) => {
	if (request.headers.get("origin") !== url.origin) return realtimeAuthResponse({
		data: null,
		meta: null,
		errors: [{
			code: "forbidden",
			message: "A same-origin request is required."
		}]
	}, 403);
	if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return realtimeAuthResponse({
		data: null,
		meta: null,
		errors: [{
			code: "unsupported_media_type",
			message: "A JSON request is required."
		}]
	}, 415);
	let payload;
	try {
		payload = await request.json();
	} catch (error) {
		if (error instanceof SyntaxError || error instanceof TypeError) return realtimeAuthResponse({
			data: null,
			meta: null,
			errors: [{
				code: "invalid_request",
				message: "The authentication request is invalid."
			}]
		}, 400);
		throw error;
	}
	if (!isRecord(payload) || Object.keys(payload).length !== 1 || !isPusherSocketId(payload.socket_id)) return realtimeAuthResponse({
		data: null,
		meta: null,
		errors: [{
			code: "invalid_request",
			message: "The authentication request is invalid."
		}]
	}, 400);
	try {
		const { status, body } = await apiFetch(cookies, "/realtime/user-auth", {
			method: "POST",
			body: JSON.stringify({ socket_id: payload.socket_id })
		});
		return realtimeAuthResponse(body, status);
	} catch (error) {
		if (error instanceof TypeError) return realtimeAuthResponse({
			data: null,
			meta: null,
			errors: [{
				code: "upstream_unavailable",
				message: "Realtime authorization is unavailable."
			}]
		}, 502);
		throw error;
	}
};
// \0virtual:astro:page:src/pages/api/realtime/user-auth@_@ts
var page = () => user_auth_exports;
export { page };
