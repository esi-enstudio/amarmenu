import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as workflowOrderSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
import { c as formatDateTime, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/kitchen.astro
var kitchen_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Kitchen,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Kitchen = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Kitchen;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const role = selected?.role ?? "";
	const canUseKitchen = [
		"owner",
		"manager",
		"kitchen"
	].includes(role);
	const statusOptions = [
		"confirmed",
		"preparing",
		"ready"
	];
	const requestedStatus = Astro.url.searchParams.get("status") ?? "";
	const statusFilter = statusOptions.includes(requestedStatus) ? requestedStatus : "confirmed";
	const cursor = Astro.url.searchParams.get("cursor")?.trim() ?? "";
	const perPage = 20;
	let orders = [];
	let ordersMeta = parseCursorMeta(null, perPage);
	let ordersError = null;
	if (selected && canUseKitchen) {
		const params = new URLSearchParams({
			per_page: String(perPage),
			status: statusFilter
		});
		if (cursor) params.set("cursor", cursor);
		const response = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/orders?${params.toString()}`);
		if (response.status >= 200 && response.status < 300) {
			orders = response.body.data ?? [];
			ordersMeta = parseCursorMeta(response.body.meta, perPage);
		} else ordersError = response.body.errors?.[0]?.message || t("Could not load kitchen orders.");
	}
	const pageParams = new URLSearchParams({
		restaurant: rid,
		status: statusFilter
	});
	if (cursor) pageParams.set("cursor", cursor);
	const backTo = `/dashboard/kitchen?${pageParams.toString()}`;
	const pollParams = new URLSearchParams({
		resource: "orders",
		restaurant: rid,
		status: statusFilter,
		per_page: String(perPage)
	});
	if (cursor) pollParams.set("cursor", cursor);
	const pollEndpoint = `/api/dashboard/workflow-updates?${pollParams.toString()}`;
	const snapshot = workflowOrderSnapshot(orders);
	const tabs = [
		{
			value: "confirmed",
			label: "Awaiting kitchen"
		},
		{
			value: "preparing",
			label: "Preparing"
		},
		{
			value: "ready",
			label: "Ready for serving"
		}
	];
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Kitchen Display System")} · AmarMenu`,
		"active": "kitchen",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Kitchen")}`,
		"title": t("Kitchen Display System"),
		"description": t("Accept confirmed orders and update preparation by kitchen task.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a${addAttribute(`/dashboard/orders${selected ? `?restaurant=${encodeURIComponent(rid)}` : ""}`, "href")}${addAttribute(buttonSecondaryClass, "class")}> ${t("All orders")} </a> ` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to view kitchen orders.")}</p> </section>` : !canUseKitchen ? renderTemplate`<section class="mt-8 rounded-md border border-error/20 bg-error/5 p-6 text-sm text-error" role="alert"> ${t("Your role does not have permission to access the kitchen queue.")} </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <nav class="mt-6 flex flex-wrap gap-2"${addAttribute(t("Kitchen order stages"), "aria-label")}> ${tabs.map((tab) => renderTemplate`<a${addAttribute(`/dashboard/kitchen?restaurant=${encodeURIComponent(rid)}&status=${tab.value}`, "href")}${addAttribute(statusFilter === tab.value ? "page" : void 0, "aria-current")}${addAttribute(["inline-flex h-9 items-center rounded-sm border px-3.5 text-sm font-medium transition-colors", statusFilter === tab.value ? "border-ink bg-ink text-on-primary" : "border-hairline bg-elevated text-ink hover:bg-hairline-soft"], "class:list")}> ${t(tab.label)} </a>`)} </nav> ${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": pollEndpoint,
		"initialSnapshot": snapshot,
		"initialOrderIds": orders.map((order) => order.id),
		"restaurantId": rid,
		"audience": "kitchen"
	})} ${ordersError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"> ${ordersError} </p>`} <section class="mt-5 grid gap-4 xl:grid-cols-2"> ${orders.length === 0 && !ordersError && renderTemplate`<p class="rounded-md border border-dashed border-hairline bg-elevated p-6 text-sm text-body"> ${t("No orders in this kitchen stage.")} </p>`} ${orders.map((order) => renderTemplate`<article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"${addAttribute(order.id, "data-kitchen-order")}> <header class="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4"> <div> <a class="font-mono text-lg font-semibold text-link hover:text-link-deep hover:underline"${addAttribute(`/dashboard/orders/${encodeURIComponent(order.id)}?restaurant=${encodeURIComponent(rid)}`, "href")}> ${order.order_number} </a> <p class="mt-1 text-sm text-body"> ${order.table ? `${t("Table")} ${order.table.name}` : t("Takeaway")} <span class="mx-1 text-mute">·</span> ${formatDateTime(order.placed_at)} </p> </div> <div class="flex flex-wrap gap-2"> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": order.status })} ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": order.kitchen_status })} </div> </header> ${order.status === "confirmed" && order.kitchen_status === "waiting" && renderTemplate`<form method="post" action="/api/orders/workflow" class="mt-4"> <input type="hidden" name="intent" value="accept_kitchen"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="order_id"${addAttribute(order.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Accept for kitchen")}</button> </form>`} <ul class="mt-4 divide-y divide-hairline"> ${order.items?.map((item) => renderTemplate`<li class="py-4"> <div class="flex items-start justify-between gap-4"> <div> <h2 class="font-medium text-ink">${item.quantity} × ${item.product_name}</h2> ${item.special_instructions && renderTemplate`<p class="mt-1 whitespace-pre-wrap text-xs text-warning-deep"> ${t("Special instructions")}: ${item.special_instructions} </p>`} </div> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": item.preparation_status ?? "pending" })} </div> <div class="mt-3 space-y-3"> ${(item.kitchen_tasks ?? []).map((task) => renderTemplate`<div class="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-hairline bg-canvas p-3"> <div> <p class="text-sm font-medium text-ink">${task.station_name}</p> <p class="mt-0.5 text-xs text-body">${t("Kitchen task")}: ${t(task.status)}</p> </div> ${order.kitchen_status === "accepted" && task.status !== "ready" && renderTemplate`<form method="post" action="/api/orders/workflow" class="flex flex-wrap items-center gap-2"> <input type="hidden" name="intent" value="update_kitchen_task"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="order_id"${addAttribute(order.id, "value")}> <input type="hidden" name="task_id"${addAttribute(task.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> <input type="hidden" name="status"${addAttribute(task.status === "pending" ? "preparing" : "ready", "value")}> <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}> ${t(task.status === "pending" ? "Start preparation" : "Mark ready")} </button> </form>`} </div>`)} ${(item.kitchen_tasks ?? []).length === 0 && renderTemplate`<p class="text-xs text-body">${t("No kitchen tasks are assigned to this item.")}</p>`} </div> </li>`)} </ul> </article>`)} </section> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/kitchen",
		"params": {
			restaurant: rid,
			status: statusFilter
		},
		"nextCursor": ordersMeta.next_cursor,
		"prevCursor": ordersMeta.prev_cursor,
		"perPage": ordersMeta.per_page,
		"itemCount": orders.length,
		"ariaLabel": "Kitchen order pagination"
	})} ` })}`}` })}`;
}, "/src/pages/dashboard/kitchen.astro", void 0);
var $$file = "/app/src/pages/dashboard/kitchen.astro";
var $$url = "/dashboard/kitchen";
// \0virtual:astro:page:src/pages/dashboard/kitchen@_@astro
var page = () => kitchen_exports;
export { page };
