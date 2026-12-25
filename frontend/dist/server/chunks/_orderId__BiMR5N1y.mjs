import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$Notice } from "./Notice_3OddJ6ij.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as workflowOrderSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
import { c as formatDateTime, l as formatMoney, m as orderStatusLabel, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/orders/[orderId].astro
var _orderId__exports = /* @__PURE__ */ __exportAll({
	default: () => $$OrderId,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$OrderId = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$OrderId;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const orderId = Astro.params.orderId ?? "";
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error");
	const notice = Astro.url.searchParams.get("notice");
	let order = null;
	let orderError = null;
	if (selected) {
		const res = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/orders/${encodeURIComponent(orderId)}`);
		if (res.status >= 200 && res.status < 300) {
			order = res.body.data;
			await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/orders/${encodeURIComponent(orderId)}/open`, { method: "POST" });
		} else orderError = res.body.errors?.[0]?.message || t("Could not load this order.");
	}
	const steps = [
		"placed",
		"confirmed",
		"preparing",
		"ready",
		"served",
		"completed"
	];
	const currentIndex = order ? steps.indexOf(order.status) : -1;
	const cancelled = order?.status === "cancelled" || order?.status === "rejected";
	const ordersHref = `/dashboard/orders${requested ? `?restaurant=${encodeURIComponent(requested)}` : selected ? `?restaurant=${encodeURIComponent(rid)}` : ""}`;
	const detailPath = order ? `/dashboard/orders/${encodeURIComponent(order.id)}?restaurant=${encodeURIComponent(rid)}` : ordersHref;
	const role = selected?.role ?? "";
	const canConfirm = [
		"owner",
		"manager",
		"waiter"
	].includes(role);
	const canKitchen = [
		"owner",
		"manager",
		"kitchen"
	].includes(role);
	const canCancel = ["owner", "manager"].includes(role) && [
		"placed",
		"confirmed",
		"preparing",
		"ready"
	].includes(order?.status ?? "");
	const workflowEndpoint = order ? `/api/dashboard/workflow-updates?resource=order&restaurant=${encodeURIComponent(rid)}&order=${encodeURIComponent(order.id)}` : "";
	const workflowSnapshot = order ? workflowOrderSnapshot([order]) : "";
	const dangerButtonClass = "inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-error/20 bg-error/5 px-3.5 text-sm font-medium text-error cursor-pointer transition-[background-color,border-color,color,scale] duration-150 ease-out hover:border-error/30 hover:bg-error/10 hover:text-error-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/20 motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": order ? `${t("Order")} ${order.order_number} · AmarMenu` : `${t("Order details")} · AmarMenu`,
		"active": "orders",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Orders")}`,
		"title": order ? `${t("Order")} ${order.order_number}` : t("Order details"),
		"description": t("Review order details and customer information.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a${addAttribute(ordersHref, "href")}${addAttribute(buttonSecondaryClass, "class")}>${t("← Back to orders")}</a> ` })} ${renderComponent($$result, "Notice", $$Notice, { "message": notice ? t(notice) : null })} ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${t(error)}</p>`}${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to view orders.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${orderError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${orderError}</p>`} ${order && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": workflowEndpoint,
		"initialSnapshot": workflowSnapshot,
		"restaurantId": rid,
		"audience": "orders"
	})} <div class="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,1fr)]"> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Order items")}</h2> ${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": orderStatusLabel(order.status),
		"tone": cancelled ? "danger" : void 0
	})} </div> <ul class="mt-4 divide-y divide-hairline"> ${order.items?.map((item) => renderTemplate`<li class="flex items-start justify-between gap-4 py-3 text-sm"> <div> <div class="font-medium text-ink">${item.product_name}</div> <div class="mt-1 font-mono text-xs text-body"> ${formatMoney(item.unit_price, order.currency)} × ${item.quantity} </div> <p class="mt-1 text-xs text-body"> ${t("Preparation")}: ${t(item.preparation_status ?? "pending")} <span class="mx-1 text-mute">·</span> ${t("Serving")}: ${t(item.serving_status ?? "pending")} (${item.served_quantity ?? 0}/${item.quantity})
</p> ${item.special_instructions && renderTemplate`<p class="mt-1 text-xs text-warning-deep">${t("Special instructions")}: ${item.special_instructions}</p>`} ${item.kitchen_tasks?.map((task) => renderTemplate`<p class="mt-1 font-mono text-[11px] text-mute"> ${task.station_name}: ${t(task.status)} </p>`)} </div> <div class="font-mono text-ink">${formatMoney(item.line_total, order.currency)}</div> </li>`)} ${(!order.items || order.items.length === 0) && renderTemplate`<li class="py-3 text-sm text-body">${t("No items.")}</li>`} </ul> <dl class="mt-4 space-y-2 border-t border-hairline pt-4 text-sm"> <div class="flex justify-between gap-4"> <dt class="text-body">${t("Subtotal")}</dt> <dd class="font-mono text-ink">${formatMoney(order.subtotal, order.currency)}</dd> </div> <div class="flex justify-between gap-4 font-semibold"> <dt class="text-ink">${t("Total")}</dt> <dd class="font-mono text-ink">${formatMoney(order.total, order.currency)}</dd> </div> </dl> <p class="mt-5 rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs text-body"> ${t("Payment method:")} <span class="font-medium text-ink">${t("Pay at counter")}</span>. ${t("Online payment is not collected.")} </p> </section> <div class="space-y-4"> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Customer & fulfilment")}</h2> <dl class="mt-4 space-y-3 text-sm"> <div> <dt class="text-xs text-mute">${t("Customer")}</dt> <dd class="mt-0.5 font-medium text-ink">${order.customer_name || t("Guest customer")}</dd> </div> <div> <dt class="text-xs text-mute">${t("Phone")}</dt> <dd class="mt-0.5 font-mono text-ink">${order.customer_phone || "—"}</dd> </div> <div> <dt class="text-xs text-mute">${t("Order type")}</dt> <dd class="mt-0.5 font-medium text-ink"> ${order.fulfillment_type === "dine_in" ? t("Dine-in") : t("Takeaway")} </dd> </div> ${order.table && renderTemplate`<div> <dt class="text-xs text-mute">${t("Table")}</dt> <dd class="mt-0.5 font-medium text-ink">${order.table.name} · ${order.table.code}</dd> </div>`} <div> <dt class="text-xs text-mute">${t("Placed")}</dt> <dd class="mt-0.5 font-medium text-ink">${formatDateTime(order.placed_at)}</dd> </div> <div> <dt class="text-xs text-mute">${t("Payment status")}</dt> <dd class="mt-1">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": order.payment_status })}</dd> </div> ${order.note && renderTemplate`<div> <dt class="text-xs text-mute">${t("Note")}</dt> <dd class="mt-0.5 whitespace-pre-wrap text-ink">${order.note}</dd> </div>`} </dl> </section> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Order progress")}</h2> ${cancelled ? renderTemplate`<p class="mt-3 text-sm text-error"> ${order.status === "rejected" ? t("This order was rejected.") : t("This order was cancelled.")} </p>` : renderTemplate`<ol class="mt-4 space-y-2.5 text-sm"> ${steps.map((step, index) => renderTemplate`<li class="flex items-center justify-between gap-3"> <span class="flex items-center gap-2.5"> <span${addAttribute(["grid h-5 w-5 place-items-center rounded-full border font-mono text-[10px]", index <= currentIndex ? "border-ink bg-ink text-on-primary" : "border-hairline bg-canvas text-mute"], "class:list")}> ${index + 1} </span> <span${addAttribute([index <= currentIndex ? "font-medium text-ink" : "text-mute"], "class:list")}> ${t(orderStatusLabel(step))} </span> </span> ${index === currentIndex && renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": "Current",
		"tone": "positive"
	})}`} </li>`)} </ol>`} ${order.status === "placed" && canConfirm && renderTemplate`<form method="post" action="/api/orders/workflow" class="mt-4 border-t border-hairline pt-4"> <input type="hidden" name="intent" value="confirm_order"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="order_id"${addAttribute(order.id, "value")}> <input type="hidden" name="back_to"${addAttribute(detailPath, "value")}> <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Confirm order")}</button> </form>`} ${order.status === "confirmed" && order.kitchen_status === "waiting" && canKitchen && renderTemplate`<form method="post" action="/api/orders/workflow" class="mt-4 border-t border-hairline pt-4"> <input type="hidden" name="intent" value="accept_kitchen"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="order_id"${addAttribute(order.id, "value")}> <input type="hidden" name="back_to"${addAttribute(detailPath, "value")}> <p class="mb-2 text-xs text-body">${t("Kitchen acceptance")}: ${t(order.kitchen_status)}</p> <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Accept for kitchen")}</button> </form>`} ${canCancel && renderTemplate`<form method="post" action="/api/orders/action" class="mt-4 border-t border-hairline pt-4"${addAttribute(t("Cancel order"), "data-confirm-title")}${addAttribute(t("Cancel this order? This action cannot be undone."), "data-confirm")}${addAttribute(t("Cancel order"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="update_status"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="order_id"${addAttribute(order.id, "value")}> <input type="hidden" name="status" value="cancelled"> <input type="hidden" name="back_to"${addAttribute(detailPath, "value")}> <button type="submit"${addAttribute(dangerButtonClass, "class")}>${t("Cancel order")}</button> </form>`} ${!canConfirm && !canKitchen && !canCancel && !cancelled && order.status !== "completed" && renderTemplate`<p class="mt-4 rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs text-body"> ${t("Your role can view orders but cannot perform this workflow action.")} </p>`} </section> </div> </div> ` })}`} ` })}`}` })}${renderScript($$result, "/src/pages/dashboard/orders/[orderId].astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/orders/[orderId].astro", void 0);
var $$file = "/app/src/pages/dashboard/orders/[orderId].astro";
var $$url = "/dashboard/orders/[orderId]";
// \0virtual:astro:page:src/pages/dashboard/orders/[orderId]@_@astro
var page = () => _orderId__exports;
export { page };
