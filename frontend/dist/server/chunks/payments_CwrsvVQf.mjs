import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/platform/payments.ts
var payments_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
function safeBack(value) {
	const path = typeof value === "string" ? value : "";
	return path.startsWith("/platform-admin/payments") && !path.startsWith("//") && !path.includes("\\") ? path : "/platform-admin/payments";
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
	if (!id) return back("error", "Missing payment.");
	if (!["verify_payment", "reject_payment"].includes(intent)) return back("error", "Unknown action.");
	if (intent === "verify_payment") {
		const notes = String(form.get("notes") || "").trim();
		const { status, body } = await apiFetch(cookies, `/platform/payments/${encodeURIComponent(id)}/verify`, {
			method: "POST",
			body: JSON.stringify(notes ? { notes } : {})
		});
		if (status < 200 || status >= 300) return back("error", body.errors?.[0]?.message || "Could not verify payment.");
		return back("notice", "Payment verified and plan activated.");
	}
	const reason = String(form.get("reason") || "").trim();
	if (!reason) return back("error", "Please provide a reason for rejection.");
	const { status, body } = await apiFetch(cookies, `/platform/payments/${encodeURIComponent(id)}/reject`, {
		method: "POST",
		body: JSON.stringify({ reason })
	});
	if (status < 200 || status >= 300) return back("error", body.errors?.[0]?.message || "Could not reject payment.");
	return back("notice", "Payment rejected.");
};
// \0virtual:astro:page:src/pages/api/platform/payments@_@ts
var page = () => payments_exports;
export { page };
