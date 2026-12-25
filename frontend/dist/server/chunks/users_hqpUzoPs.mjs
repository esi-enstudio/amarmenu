import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/platform/users.ts
var users_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
function safeBack(value) {
	const path = typeof value === "string" ? value : "";
	return path.startsWith("/platform-admin/users") && !path.startsWith("//") && !path.includes("\\") ? path : "/platform-admin/users";
}
function withMessage(path, key, message) {
	return `${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}`;
}
var POST = async ({ request, cookies }) => {
	const form = await request.formData();
	const intent = String(form.get("intent") || "");
	const id = String(form.get("id") || "");
	const returnTo = safeBack(form.get("return_to"));
	const back = (key, message) => redirectTo(withMessage(returnTo, key, message));
	if (intent !== "update_user") return back("error", "Unknown action.");
	if (!id) return back("error", "Missing user.");
	const payload = {};
	if (form.has("status")) payload.status = String(form.get("status") || "");
	if (form.has("is_super_admin")) {
		const raw = String(form.get("is_super_admin") || "");
		payload.is_super_admin = raw === "true" || raw === "1";
	}
	if (Object.keys(payload).length === 0) return back("error", "No changes supplied.");
	const { status, body } = await apiFetch(cookies, `/platform/users/${encodeURIComponent(id)}`, {
		method: "PATCH",
		body: JSON.stringify(payload)
	});
	if (status < 200 || status >= 300) return back("error", body.errors?.[0]?.message || "Could not update user.");
	return back("notice", "User updated.");
};
// \0virtual:astro:page:src/pages/api/platform/users@_@ts
var page = () => users_exports;
export { page };
