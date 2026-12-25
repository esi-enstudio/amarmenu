import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/dashboard/orders-count.ts
var orders_count_exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
function jsonNoStore(data, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
}
var GET = async ({ cookies, url }) => {
	const restaurantId = url.searchParams.get("restaurant")?.trim() ?? "";
	if (!restaurantId) return jsonNoStore({ message: "A restaurant is required." }, 400);
	try {
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(restaurantId)}/orders/summary`);
		if (status < 200 || status >= 300 || !body.data) return jsonNoStore({ message: body.errors?.[0]?.message || "Could not load order count." }, status >= 400 ? status : 502);
		return jsonNoStore({ placed_count: Number(body.data.placed_count ?? 0) || 0 });
	} catch {
		return jsonNoStore({ message: "Could not load order count." }, 502);
	}
};
// \0virtual:astro:page:src/pages/api/dashboard/orders-count@_@ts
var page = () => orders_count_exports;
export { page };
