import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/dashboard/notifications.ts
var notifications_exports = /* @__PURE__ */ __exportAll({
	GET: () => GET,
	POST: () => POST
});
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
		const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(restaurantId)}/notifications`);
		if (status < 200 || status >= 300 || !body.data) return jsonNoStore({ message: body.errors?.[0]?.message || "Could not load notifications." }, status >= 400 ? status : 502);
		return jsonNoStore({
			items: Array.isArray(body.data.items) ? body.data.items : [],
			unread_count: Number(body.data.unread_count ?? 0) || 0
		});
	} catch {
		return jsonNoStore({ message: "Could not load notifications." }, 502);
	}
};
var POST = async ({ cookies, request }) => {
	let payload;
	try {
		payload = await request.json();
	} catch {
		return jsonNoStore({ message: "Invalid notification request." }, 400);
	}
	const restaurantId = typeof payload.restaurant_id === "string" ? payload.restaurant_id.trim() : "";
	const intent = typeof payload.intent === "string" ? payload.intent : "";
	const notificationId = typeof payload.notification_id === "string" ? payload.notification_id.trim() : "";
	if (!restaurantId) return jsonNoStore({ message: "A restaurant is required." }, 400);
	let path = `/restaurants/${encodeURIComponent(restaurantId)}/notifications`;
	if (intent === "read_all") path += "/read-all";
	else if (intent === "read" && notificationId) path += `/${encodeURIComponent(notificationId)}/read`;
	else return jsonNoStore({ message: "Invalid notification request." }, 400);
	try {
		const { status, body } = await apiFetch(cookies, path, {
			method: "POST",
			body: JSON.stringify({})
		});
		if (status < 200 || status >= 300 || !body.data) return jsonNoStore({ message: body.errors?.[0]?.message || "Could not update notification." }, status >= 400 ? status : 502);
		return jsonNoStore({
			ok: true,
			notification: body.data.notification,
			unread_count: Number(body.data.unread_count ?? 0) || 0
		});
	} catch {
		return jsonNoStore({ message: "Could not update notification." }, 502);
	}
};
// \0virtual:astro:page:src/pages/api/dashboard/notifications@_@ts
var page = () => notifications_exports;
export { page };
