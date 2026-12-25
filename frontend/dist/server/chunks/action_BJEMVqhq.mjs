import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { n as stashFormState } from "./form-state_B-GDLPS_.mjs";
// src/pages/api/staff/action.ts
var action_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
function responseErrorMessage(body) {
	if (typeof body !== "object" || body === null) return void 0;
	const payload = body;
	const errors = payload.errors;
	if (Array.isArray(errors)) {
		const message = errors[0]?.message;
		if (typeof message === "string" && message !== "") return message;
	} else if (typeof errors === "object" && errors !== null) {
		const firstError = Object.values(errors)[0];
		if (Array.isArray(firstError) && typeof firstError[0] === "string") return firstError[0];
	}
	return typeof payload.message === "string" && payload.message !== "" ? payload.message : void 0;
}
var POST = async ({ request, cookies, session }) => {
	const form = await request.formData();
	const intent = String(form.get("intent") || "");
	const rid = String(form.get("restaurant_id") || "");
	const back = (error, notice, errorField) => {
		const params = new URLSearchParams({ restaurant: rid });
		if (error) params.set("error", error);
		if (notice) params.set("notice", notice);
		if (errorField) params.set("error_field", errorField);
		return redirectTo(`/dashboard/staff?${params.toString()}`);
	};
	if (!rid) return redirectTo("/dashboard/staff");
	if (intent === "create_member") {
		const submittedValues = {
			email: String(form.get("email") || ""),
			name: String(form.get("name") || ""),
			role: String(form.get("role") || "cashier")
		};
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/members`, {
			method: "POST",
			body: JSON.stringify({
				...submittedValues,
				status: "active"
			})
		});
		if (status < 200 || status >= 300) {
			stashFormState(session, `staff_member:${rid}`, submittedValues);
			return back(responseErrorMessage(body) || `Could not add staff member (HTTP ${status}).`, void 0, body.errors?.[0]?.field);
		}
		return back(void 0, "member_invited");
	}
	if (intent === "update_member") {
		const id = String(form.get("id") || "");
		if (!id) return back("Missing staff member.");
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/members/${encodeURIComponent(id)}`, {
			method: "PATCH",
			body: JSON.stringify({
				role: String(form.get("role") || ""),
				status: String(form.get("status") || "")
			})
		});
		if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || "Could not update staff member.");
		return back();
	}
	if (intent === "delete_member") {
		const id = String(form.get("id") || "");
		if (!id) return back("Missing staff member.");
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/members/${encodeURIComponent(id)}`, { method: "DELETE" });
		if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || "Could not remove staff member.");
		return back();
	}
	return back();
};
// \0virtual:astro:page:src/pages/api/staff/action@_@ts
var page = () => action_exports;
export { page };
