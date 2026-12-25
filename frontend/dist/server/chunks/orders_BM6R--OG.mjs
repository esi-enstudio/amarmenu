import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as workflowOrderSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
import { c as formatDateTime, l as formatMoney, m as orderStatusLabel, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/orders.astro
var orders_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Orders,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Orders = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Orders;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error");
	const search = (Astro.url.searchParams.get("q") || "").trim();
	const statusFilter = Astro.url.searchParams.get("status") || "";
	const typeFilter = Astro.url.searchParams.get("type") || "";
	const cursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	let orders = [];
	let ordersMeta = parseCursorMeta(null, 10);
	let ordersError = null;
	if (selected) {
		const params = new URLSearchParams({ per_page: "10" });
		if (cursor) params.set("cursor", cursor);
		if (search) params.set("q", search);
		if (statusFilter) params.set("status", statusFilter);
		if (typeFilter) params.set("type", typeFilter);
		const res = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/orders?${params.toString()}`);
		if (res.status >= 200 && res.status < 300) {
			orders = res.body.data ?? [];
			ordersMeta = parseCursorMeta(res.body.meta, 10);
		} else ordersError = res.body.errors?.[0]?.message || t("Could not load orders.");
	}
	const filterParams = new URLSearchParams();
	if (requested) filterParams.set("restaurant", requested);
	if (search) filterParams.set("q", search);
	if (statusFilter) filterParams.set("status", statusFilter);
	if (typeFilter) filterParams.set("type", typeFilter);
	const filterQuery = filterParams.toString();
	const currentPath = `/dashboard/orders${filterQuery ? `?${filterQuery}` : ""}`;
	const hasFilters = Boolean(search || statusFilter || typeFilter);
	const statusOptions = [
		"placed",
		"confirmed",
		"preparing",
		"ready",
		"served",
		"completed",
		"rejected",
		"cancelled"
	];
	const pollParams = new URLSearchParams({
		resource: "orders",
		restaurant: rid,
		per_page: "10"
	});
	if (cursor) pollParams.set("cursor", cursor);
	if (search) pollParams.set("q", search);
	if (statusFilter) pollParams.set("status", statusFilter);
	if (typeFilter) pollParams.set("type", typeFilter);
	const workflowEndpoint = `/api/dashboard/workflow-updates?${pollParams.toString()}`;
	const workflowSnapshot = workflowOrderSnapshot(orders);
	const selectClass = "rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	const inputClass = "min-w-[200px] flex-1 rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Orders")} · AmarMenu`,
		"active": "orders",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Orders")}`,
		"title": t("Orders"),
		"description": t("Manage dine-in and takeaway orders in one place.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a${addAttribute(currentPath, "href")}${addAttribute(buttonSecondaryClass, "class")}>${t("↻ Refresh")}</a> ${selected && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <a${addAttribute(`/menu/${selected.restaurant.slug}`, "href")} target="_blank"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Public menu ↗")}</a> <a${addAttribute(`/order/${selected.restaurant.slug}`, "href")} target="_blank"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Takeaway page ↗")}</a> ` })}`}` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to view orders.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`} ${ordersError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${ordersError}</p>`} ${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": workflowEndpoint,
		"initialSnapshot": workflowSnapshot,
		"initialOrderIds": orders.map((order) => order.id),
		"alertNewOrders": true,
		"restaurantId": rid,
		"audience": "orders"
	})} <form method="get" action="/dashboard/orders" class="mt-6 flex flex-wrap items-center gap-2"> <input type="hidden" name="restaurant"${addAttribute(rid, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Search order or customer..."),
		"labelClass": "sr-only",
		"class": "min-w-[200px] flex-1"
	}, { "default": ($$result) => renderTemplate` <input name="q" type="search"${addAttribute(search, "value")}${addAttribute(t("Search order or customer..."), "placeholder")}${addAttribute(`w-full ${inputClass}`, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Filter by status"),
		"labelClass": "sr-only",
		"class": "inline-flex"
	}, { "default": ($$result) => renderTemplate` <select id="order-status" name="status"${addAttribute(selectClass, "class")}> <option value="">${t("All statuses")}</option> ${statusOptions.map((status) => renderTemplate`<option${addAttribute(status, "value")}${addAttribute(status === statusFilter, "selected")}>${t(orderStatusLabel(status))}</option>`)} </select> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Filter by type"),
		"labelClass": "sr-only",
		"class": "inline-flex"
	}, { "default": ($$result) => renderTemplate` <select id="order-type" name="type"${addAttribute(selectClass, "class")}> <option value="">${t("All order types")}</option> <option value="dine_in"${addAttribute(typeFilter === "dine_in", "selected")}>${t("Dine-in")}</option> <option value="takeaway"${addAttribute(typeFilter === "takeaway", "selected")}>${t("Takeaway")}</option> </select> ` })} <button type="submit"${addAttribute(`${buttonSecondaryClass} cursor-pointer`, "class")}>${t("Apply")}</button> </form> <div class="mt-4 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[900px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Order ID")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Customer")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Order type")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Items")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Total")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Status")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Placed at")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Action")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${orders.length === 0 && !ordersError && renderTemplate`<tr> <td class="px-4 py-8 text-center text-sm text-mute" colspan="8"> ${hasFilters ? t("No orders match these filters.") : t("No orders yet.")} </td> </tr>`} ${orders.map((order) => renderTemplate`<tr data-order-row> <td class="px-4 py-3"> <a class="font-mono font-medium text-link hover:text-link-deep hover:underline"${addAttribute(`/dashboard/orders/${encodeURIComponent(order.id)}?restaurant=${encodeURIComponent(rid)}`, "href")}> ${order.order_number} </a> </td> <td class="px-4 py-3"> <div class="font-medium text-ink">${order.customer_name || t("Guest customer")}</div> ${order.customer_phone && renderTemplate`<div class="mt-0.5 font-mono text-xs text-mute">${order.customer_phone}</div>`} </td> <td class="px-4 py-3 text-body"> ${order.fulfillment_type === "dine_in" ? `${t("Dine-in")}${order.table ? ` · ${order.table.name}` : ""}` : t("Takeaway")} </td> <td class="px-4 py-3 text-body">${order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0} ${t("items")}</td> <td class="px-4 py-3 font-mono text-ink">${formatMoney(order.total, order.currency)}</td> <td class="px-4 py-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": orderStatusLabel(order.status) })}</td> <td class="px-4 py-3 text-body">${formatDateTime(order.placed_at)}</td> <td class="px-4 py-3"> <a${addAttribute(`/dashboard/orders/${encodeURIComponent(order.id)}?restaurant=${encodeURIComponent(rid)}`, "href")} class="inline-flex h-7 items-center rounded-sm border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink transition-colors hover:bg-hairline-soft motion-safe:active:scale-[0.98] motion-reduce:transition-none"> ${t("Open")} </a> </td> </tr>`)} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/orders",
		"params": {
			restaurant: rid,
			q: search,
			status: statusFilter,
			type: typeFilter
		},
		"nextCursor": ordersMeta.next_cursor,
		"prevCursor": ordersMeta.prev_cursor,
		"perPage": ordersMeta.per_page,
		"itemCount": orders.length,
		"ariaLabel": "Orders pagination"
	})} ` })}`}` })}${renderScript($$result, "/src/pages/dashboard/orders.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/orders.astro", void 0);
var $$file = "/app/src/pages/dashboard/orders.astro";
var $$url = "/dashboard/orders";
// \0virtual:astro:page:src/pages/dashboard/orders@_@astro
var page = () => orders_exports;
export { page };
