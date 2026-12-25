import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/platform/action.ts
var action_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
function safeBack(value) {
	const path = typeof value === "string" ? value : "";
	return path.startsWith("/platform-admin/restaurants") && !path.startsWith("//") && !path.includes("\\") ? path : "/platform-admin/restaurants";
}
function withMessage(path, key, message) {
	return `${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}`;
}
var POST = async ({ request, cookies }) => {
	const form = await request.formData();
	const intent = String(form.get("intent") || "");
	const rid = String(form.get("restaurant_id") || "");
	const returnTo = safeBack(form.get("return_to"));
	const back = (key, message) => redirectTo(withMessage(returnTo, key, message));
	if (!rid) return back("error", "Missing restaurant.");
	if (![
		"approve",
		"reject",
		"suspend",
		"delete"
	].includes(intent)) return back("error", "Unknown action.");
	if (intent === "delete") {
		const { status, body } = await apiFetch(cookies, `/platform/restaurants/${encodeURIComponent(rid)}`, { method: "DELETE" });
		if (status < 200 || status >= 300) return back("error", body.errors?.[0]?.message || "Could not delete restaurant.");
		return back("notice", "Restaurant permanently deleted.");
	}
	const { status, body } = await apiFetch(cookies, `/platform/restaurants/${encodeURIComponent(rid)}/${intent}`, {
		method: "POST",
		body: JSON.stringify({})
	});
	if (status < 200 || status >= 300) return back("error", body.errors?.[0]?.message || "Could not update restaurant.");
	return back("notice", intent === "approve" ? "Restaurant approved." : intent === "reject" ? "Restaurant rejected." : "Restaurant suspended.");
};
// \0virtual:astro:page:src/pages/api/platform/action@_@ts
var page = () => action_exports;
export { page };
