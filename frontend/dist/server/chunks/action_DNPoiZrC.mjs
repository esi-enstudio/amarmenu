import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/api/menu/action.ts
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
	const back = (error) => redirectTo(`/dashboard/menu?restaurant=${encodeURIComponent(rid)}${error ? `&error=${encodeURIComponent(error)}` : ""}`);
	if (!rid) return redirectTo("/dashboard/menu");
	if (intent === "create_category") {
		const { status, body } = await apiFetch(cookies, `/restaurants/${rid}/menu-categories`, {
			method: "POST",
			body: JSON.stringify({
				name: String(form.get("name") || ""),
				description: String(form.get("description") || "") || null,
				sort_order: Number(form.get("sort_order") || 0),
				is_active: form.get("is_active") === "on"
			})
		});
		if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || "Could not create category.");
		return back();
	}
	if (intent === "create_product") {
		const payload = new FormData();
		payload.set("menu_category_id", String(form.get("menu_category_id") || ""));
		payload.set("name", String(form.get("name") || ""));
		payload.set("description", String(form.get("description") || "") || "");
		payload.set("price", String(form.get("price") || ""));
		payload.set("sort_order", String(form.get("sort_order") || 0));
		payload.set("is_available", form.get("is_available") === "on" ? "1" : "0");
		const image = form.get("image");
		if (image instanceof File && image.size > 0) payload.set("image", image);
		const { status, body } = await apiFetch(cookies, `/restaurants/${rid}/menu-products`, {
			method: "POST",
			body: payload
		});
		if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || "Could not create product.");
		return back();
	}
	if (intent === "delete_category") {
		const id = String(form.get("id") || "");
		await apiFetch(cookies, `/restaurants/${rid}/menu-categories/${id}`, { method: "DELETE" });
		return back();
	}
	if (intent === "delete_product") {
		const id = String(form.get("id") || "");
		await apiFetch(cookies, `/restaurants/${rid}/menu-products/${id}`, { method: "DELETE" });
		return back();
	}
	return back();
};
// \0virtual:astro:page:src/pages/api/menu/action@_@ts
var page = () => action_exports;
export { page };
