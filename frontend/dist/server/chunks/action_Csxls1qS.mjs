import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { n as stashFormState } from "./form-state_B-GDLPS_.mjs";
// src/pages/api/settings/action.ts
var action_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
var POST = async ({ request, cookies, session }) => {
	const form = await request.formData();
	const intent = String(form.get("intent") || "");
	const rid = String(form.get("restaurant_id") || "");
	const back = (error, field, form, notice) => {
		const params = new URLSearchParams({ restaurant: rid });
		if (error) params.set("error", error);
		if (field) params.set("error_field", field);
		if (form) params.set("form", form);
		if (notice) params.set("notice", notice);
		return redirectTo(`/dashboard/settings?${params.toString()}`);
	};
	if (!rid) return redirectTo("/dashboard/settings");
	if (intent === "update_account" || intent === "update_profile") {
		const submittedValues = {
			name: String(form.get("name") ?? ""),
			email: String(form.get("email") ?? ""),
			phone: String(form.get("phone") ?? "")
		};
		const { status, body } = await apiFetch(cookies, "/auth/profile", {
			method: "PATCH",
			body: JSON.stringify({
				name: submittedValues.name.trim(),
				email: submittedValues.email.trim(),
				phone: submittedValues.phone.trim() || null
			})
		});
		if (status < 200 || status >= 300) {
			stashFormState(session, "account_settings", submittedValues);
			const firstError = body.errors?.[0];
			return back(firstError?.message || "Could not update account profile.", firstError?.field, "account");
		}
		return back(void 0, void 0, "account", "account_updated");
	}
	if (intent === "update_restaurant") {
		const submittedValues = {
			name: String(form.get("name") ?? ""),
			description: String(form.get("description") ?? ""),
			phone: String(form.get("phone") ?? ""),
			email: String(form.get("email") ?? ""),
			address: String(form.get("address") ?? ""),
			remove_logo: form.get("remove_logo") === "on" ? "1" : "0",
			remove_cover: form.get("remove_cover") === "on" ? "1" : "0"
		};
		const payload = new FormData();
		payload.set("_method", "PATCH");
		payload.set("name", submittedValues.name);
		payload.set("description", submittedValues.description);
		payload.set("phone", submittedValues.phone);
		payload.set("email", submittedValues.email);
		payload.set("address", submittedValues.address);
		if (submittedValues.remove_logo === "1") payload.set("remove_logo", "1");
		if (submittedValues.remove_cover === "1") payload.set("remove_cover", "1");
		const logo = form.get("logo");
		if (logo instanceof File && logo.size > 0) payload.set("logo", logo);
		const cover = form.get("cover");
		if (cover instanceof File && cover.size > 0) payload.set("cover", cover);
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}`, {
			method: "POST",
			body: payload
		});
		if (status < 200 || status >= 300) {
			stashFormState(session, `restaurant_settings:${rid}`, submittedValues);
			const firstError = body.errors?.[0];
			return back(firstError?.message || "Could not save settings.", firstError?.field, "restaurant");
		}
		return back();
	}
	return back();
};
// \0virtual:astro:page:src/pages/api/settings/action@_@ts
var page = () => action_exports;
export { page };
