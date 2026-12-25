import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/api/orders/workflow.ts
var workflow_exports = /* @__PURE__ */ __exportAll({ POST: () => POST });
var identifierPattern = /^[A-Za-z0-9-]{1,64}$/;
var orderSpecificIntents = /* @__PURE__ */ new Set([
	"confirm_order",
	"accept_kitchen",
	"update_kitchen_task",
	"serve_item"
]);
var kitchenStatuses = /* @__PURE__ */ new Set(["preparing", "ready"]);
var tableStatuses = /* @__PURE__ */ new Set([
	"available",
	"occupied",
	"bill_requested",
	"payment_pending",
	"cleaning"
]);
function redirectTo(path) {
	return new Response(null, {
		status: 303,
		headers: { Location: path }
	});
}
function safeBack(value, fallback) {
	const path = typeof value === "string" ? value : "";
	if (path.startsWith("/dashboard/") && !path.startsWith("//") && !path.includes("\\")) return path;
	return fallback;
}
function appendQuery(path, key, value) {
	return `${path}${path.includes("?") ? "&" : "?"}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}
function field(form, name) {
	const value = form.get(name);
	return typeof value === "string" ? value.trim() : "";
}
function actionFor(form, restaurantId, orderId) {
	const intent = field(form, "intent");
	const orderPath = `/restaurants/${encodeURIComponent(restaurantId)}/orders/${encodeURIComponent(orderId)}`;
	if (intent === "confirm_order") return {
		path: `${orderPath}/confirm`,
		method: "POST"
	};
	if (intent === "accept_kitchen") return {
		path: `${orderPath}/kitchen/accept`,
		method: "POST"
	};
	if (intent === "update_kitchen_task") {
		const taskId = field(form, "task_id");
		const status = field(form, "status");
		if (!identifierPattern.test(taskId) || !kitchenStatuses.has(status)) return null;
		return {
			path: `${orderPath}/kitchen-tasks/${encodeURIComponent(taskId)}/status`,
			method: "PATCH",
			body: { status }
		};
	}
	if (intent === "serve_item") {
		const itemId = field(form, "item_id");
		const quantity = Number(field(form, "quantity"));
		if (!identifierPattern.test(itemId) || !Number.isInteger(quantity) || quantity < 1) return null;
		return {
			path: `${orderPath}/items/${encodeURIComponent(itemId)}/servings`,
			method: "POST",
			body: { quantity }
		};
	}
	if (intent === "update_table_status") {
		const tableId = field(form, "table_id");
		const status = field(form, "status");
		if (!identifierPattern.test(tableId) || !tableStatuses.has(status)) return null;
		return {
			path: `/restaurants/${encodeURIComponent(restaurantId)}/tables/${encodeURIComponent(tableId)}/status`,
			method: "PATCH",
			body: { status }
		};
	}
	return null;
}
var POST = async ({ request, cookies }) => {
	const form = await request.formData();
	const restaurantId = field(form, "restaurant_id");
	const orderId = field(form, "order_id");
	const fallback = orderId && identifierPattern.test(orderId) ? `/dashboard/orders/${encodeURIComponent(orderId)}?restaurant=${encodeURIComponent(restaurantId)}` : "/dashboard/orders";
	const back = safeBack(form.get("back_to"), fallback);
	if (!identifierPattern.test(restaurantId)) return redirectTo("/dashboard/orders?error=Invalid%20restaurant.");
	if (orderSpecificIntents.has(field(form, "intent")) && !identifierPattern.test(orderId)) return redirectTo(appendQuery(back, "error", "Invalid order."));
	const action = actionFor(form, restaurantId, orderId);
	if (!action) return redirectTo(appendQuery(back, "error", "Invalid workflow action."));
	const { status, body } = await apiFetch(cookies, action.path, {
		method: action.method,
		...action.body ? { body: JSON.stringify(action.body) } : {}
	});
	if (status < 200 || status >= 300) return redirectTo(appendQuery(back, "error", body.errors?.[0]?.message || "Could not update order workflow."));
	return redirectTo(appendQuery(back, "notice", "Order workflow updated."));
};
// \0virtual:astro:page:src/pages/api/orders/workflow@_@ts
var page = () => workflow_exports;
export { page };
