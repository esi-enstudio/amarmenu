import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/tables/action.ts
var action_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
var POST = async ({ request, cookies }) => {
	const form = await request.formData();
	const intent = String(form.get("intent") || "");
	const rid = String(form.get("restaurant_id") || "");
	const back = (error) => redirectTo(`/dashboard/tables?restaurant=${encodeURIComponent(rid)}${error ? `&error=${encodeURIComponent(error)}` : ""}`);
	if (!rid) return redirectTo("/dashboard/tables");
	if (intent === "create_table") {
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/tables`, {
			method: "POST",
			body: JSON.stringify({ name: String(form.get("name") || "") })
		});
		if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || "Could not create table.");
		return back();
	}
	if (intent === "update_table") {
		const id = String(form.get("id") || "");
		if (!id) return back("Missing table.");
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/tables/${encodeURIComponent(id)}`, {
			method: "PATCH",
			body: JSON.stringify({
				name: String(form.get("name") || ""),
				is_active: form.get("is_active") === "on"
			})
		});
		if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || "Could not update table.");
		return back();
	}
	if (intent === "delete_table") {
		const id = String(form.get("id") || "");
		if (!id) return back("Missing table.");
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/tables/${encodeURIComponent(id)}`, { method: "DELETE" });
		if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || "Could not delete table.");
		return back();
	}
	return back();
};
// \0virtual:astro:page:src/pages/api/tables/action@_@ts
var page = () => action_exports;
export { page };
