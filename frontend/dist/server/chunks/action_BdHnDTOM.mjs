import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { n as stashFormState } from "./form-state_B-GDLPS_.mjs";
// src/pages/api/billing/action.ts
var action_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
function safeBack(value, fallback) {
	const path = typeof value === "string" ? value : "";
	return path.startsWith("/dashboard/subscription") && !path.startsWith("//") && !path.includes("\\") ? path : fallback;
}
function withMessage(path, key, message, field) {
	const separator = path.includes("?") ? "&" : "?";
	const params = new URLSearchParams({ [key]: message });
	if (key === "error" && field) params.set("error_field", field);
	return `${path}${separator}${params.toString()}`;
}
var POST = async ({ request, cookies, session }) => {
	const form = await request.formData();
	const intent = String(form.get("intent") || "");
	const rid = String(form.get("restaurant_id") || "");
	const fallback = `/dashboard/subscription${rid ? `?restaurant=${encodeURIComponent(rid)}` : ""}`;
	const returnTo = safeBack(form.get("return_to"), fallback);
	const back = (key, message, field) => redirectTo(withMessage(returnTo, key, message, field));
	if (!rid) return back("error", "Missing restaurant.");
	if (intent !== "submit_payment") return back("error", "Unknown action.");
	const submittedValues = {
		subscription_plan_id: String(form.get("subscription_plan_id") || ""),
		method: String(form.get("method") || ""),
		amount: String(form.get("amount") || "").trim(),
		transaction_id: String(form.get("transaction_id") || "").trim(),
		sender_reference: String(form.get("sender_reference") || "").trim(),
		notes: String(form.get("notes") || "").trim()
	};
	const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/subscription/payments`, {
		method: "POST",
		body: JSON.stringify({
			subscription_plan_id: submittedValues.subscription_plan_id,
			method: submittedValues.method,
			amount: Number(submittedValues.amount || "0"),
			transaction_id: submittedValues.transaction_id,
			sender_reference: submittedValues.sender_reference,
			notes: submittedValues.notes || null
		})
	});
	if (status < 200 || status >= 300) {
		stashFormState(session, `subscription_payment:${rid}`, submittedValues);
		const firstError = body.errors?.[0];
		return back("error", firstError?.message || "Could not submit payment.", firstError?.field);
	}
	return back("notice", "Payment submitted for review.");
};
// \0virtual:astro:page:src/pages/api/billing/action@_@ts
var page = () => action_exports;
export { page };
