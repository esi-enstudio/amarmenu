import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, s as $$Layout, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { c as formatDateTime, l as formatMoney, m as orderStatusLabel } from "./ui_DcJEgFmU.mjs";
import { i as publicApiFetch } from "./api_DrMzr9fs.mjs";
import { n as applySensitiveResponseHeaders } from "./security-headers_5FwvwnQq.mjs";
import { r as workflowPublicOrderSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
// src/pages/orders/[number].astro
var _number__exports = /* @__PURE__ */ __exportAll({
	default: () => $$Number,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Number = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Number;
	applySensitiveResponseHeaders(Astro.response.headers);
	const number = Astro.params.number ?? "";
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const token = Astro.url.searchParams.get("token");
	let order = null;
	if (token) {
		const { status, body } = await publicApiFetch(`/public/orders/${encodeURIComponent(number)}?token=${encodeURIComponent(token)}`);
		if (status === 200) order = body.data;
	}
	if (!order) Astro.response.status = 404;
	const steps = [
		"placed",
		"confirmed",
		"preparing",
		"ready",
		"served",
		"completed"
	];
	const labels = {
		placed: t("Order placed"),
		confirmed: t("Confirmed"),
		preparing: t("Preparing"),
		ready: t("Ready"),
		served: t("Served"),
		completed: t("Completed")
	};
	const currentIndex = order ? steps.indexOf(order.status) : -1;
	const isTerminal = order ? ["cancelled", "rejected"].includes(order.status) : false;
	const trackingPath = order && token ? `/orders/${encodeURIComponent(order.order_number)}?token=${encodeURIComponent(token)}` : null;
	const receiptPath = order && token && order.status === "completed" ? `/orders/${encodeURIComponent(order.order_number)}/receipt?token=${encodeURIComponent(token)}` : null;
	const workflowEndpoint = order && token ? `/api/orders/tracking?number=${encodeURIComponent(order.order_number)}&token=${encodeURIComponent(token)}` : null;
	const workflowSnapshot = order ? workflowPublicOrderSnapshot(order) : "";
	const menuPath = order ? order.fulfillment_type === "dine_in" && order.table ? `/t/${encodeURIComponent(order.table.code)}` : order.restaurant_slug ? `/order/${encodeURIComponent(order.restaurant_slug)}` : null : null;
	const menuUrl = trackingPath && menuPath ? `${menuPath}?return_to=${encodeURIComponent(trackingPath)}` : null;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": order ? `${t("Order")} ${order.order_number} · AmarMenu` : `${t("Order tracking")} · AmarMenu`,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<header class="border-b border-hairline bg-canvas"> <div class="mx-auto flex h-14 max-w-[900px] items-center justify-between gap-4 px-6"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <div class="flex items-center gap-2"> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} </div> </div> </header> <main class="mx-auto max-w-[760px] px-4 py-10 md:px-6 md:py-12"> ${!order ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="eyebrow text-mute">${t("AmarMenu order tracking")}</p> <h1 class="heading-lg mt-2 text-ink">${t("Order unavailable")}</h1> <p class="mt-3 text-sm text-body">${t("This order could not be found. Check the tracking link and try again.")}</p> ` })}` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <section class="rounded-lg border border-hairline bg-elevated p-6 text-center shadow-whisper md:p-8"> <p class="eyebrow text-mute">${t("AmarMenu order tracking")}</p> <h1 class="heading-lg mt-2 text-ink">${t("Order")} ${order.order_number}</h1> <p class="mt-2 text-sm text-body">${t("Keep this page open to check your order status.")}</p> ${workflowEndpoint && renderTemplate`${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": workflowEndpoint,
		"initialSnapshot": workflowSnapshot
	})}`} <div class="mt-4 flex justify-center"> ${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": t(orderStatusLabel(order.status)),
		"tone": isTerminal ? "danger" : void 0
	})} </div> ${!isTerminal && renderTemplate`<ol class="mx-auto mt-8 grid max-w-xl grid-cols-3 gap-2 text-left text-xs sm:grid-cols-6"> ${steps.map((step, index) => renderTemplate`<li> <div${addAttribute(["border-t-2 pt-2", index <= currentIndex ? "border-link text-ink" : "border-hairline text-mute"], "class:list")}> <span class="font-mono text-[10px]">${String(index + 1).padStart(2, "0")}</span> <div${addAttribute(["mt-0.5", index === currentIndex ? "font-medium" : ""], "class:list")}>${labels[step]}</div> </div> </li>`)} </ol>`} <p class="mt-6 text-sm text-body"> ${order.fulfillment_type === "dine_in" ? `${t("Dine in")}${order.table ? ` · ${order.table.name}` : ""}` : t("Takeaway / pickup")} ${order.placed_at ? ` · ${t("placed")} ${formatDateTime(order.placed_at)}` : ""} </p> <p class="mt-2 text-xs text-mute">${t("Pay at the counter. No online payment is collected.")}</p> ${menuUrl && renderTemplate`<div class="mt-5 flex justify-center"> <a${addAttribute(menuUrl, "href")} class="inline-flex h-10 items-center justify-center rounded-pill bg-primary px-5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover motion-safe:active:scale-[0.98] motion-reduce:transition-none"> ${t("Browse menu")} </a> </div>`} ${receiptPath && renderTemplate`<div class="mt-3 flex justify-center"> <a${addAttribute(receiptPath, "href")} class="inline-flex h-10 items-center justify-center rounded-pill border border-hairline bg-elevated px-5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft motion-safe:active:scale-[0.98] motion-reduce:transition-none"> ${t("View receipt")} </a> </div>`} </section> <section class="mt-6 rounded-lg border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Order details")}</h2> <dl class="mt-4 grid gap-4 text-sm sm:grid-cols-2"> <div> <dt class="text-mute">${t("Status")}</dt> <dd class="mt-1 font-medium text-ink">${t(orderStatusLabel(order.status))}</dd> </div> <div> <dt class="text-mute">${t("Fulfillment")}</dt> <dd class="mt-1 font-medium text-ink">${order.fulfillment_type === "dine_in" ? t("Dine in") : t("Takeaway")}</dd> </div> <div> <dt class="text-mute">${t("Payment status")}</dt> <dd class="mt-1">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(order.payment_status) })}</dd> </div> ${order.table && renderTemplate`<div> <dt class="text-mute">${t("Table")}</dt> <dd class="mt-1 font-medium text-ink">${order.table.name} · ${order.table.code}</dd> </div>`} ${order.customer_name && renderTemplate`<div> <dt class="text-mute">${t("Name")}</dt> <dd class="mt-1 font-medium text-ink">${order.customer_name}</dd> </div>`} </dl> </section> <section class="mt-6 rounded-lg border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Items")}</h2> <ul class="mt-4 space-y-3"> ${order.items.map((item) => renderTemplate`<li class="flex justify-between gap-4 text-sm"> <div> <p class="text-ink">${item.quantity} × ${item.product_name}</p> ${item.special_instructions && renderTemplate`<p class="mt-1 whitespace-pre-wrap text-xs text-body"> ${t("Special instructions")}: ${item.special_instructions} </p>`} <div class="mt-2 flex flex-wrap items-center gap-2"> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(item.preparation_status ?? "pending") })} ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(item.serving_status ?? "pending") })} <span class="text-xs text-body"> ${t("Served")}: ${item.served_quantity ?? 0} / ${item.quantity} </span> </div> </div> <span class="font-mono text-ink">${formatMoney(item.line_total, order.currency)}</span> </li>`)} </ul> <dl class="mt-5 space-y-2 border-t border-hairline pt-4 text-sm"> <div class="flex justify-between"><dt class="text-body">${t("Subtotal")}</dt><dd class="font-mono text-ink">${formatMoney(order.subtotal, order.currency)}</dd></div> <div class="flex justify-between font-semibold"><dt class="text-ink">${t("Total")}</dt><dd class="font-mono text-ink">${formatMoney(order.total, order.currency)}</dd></div> </dl> </section> ` })}`} </main> ` })}`;
}, "/src/pages/orders/[number].astro", void 0);
var $$file = "/app/src/pages/orders/[number].astro";
var $$url = "/orders/[number]";
// \0virtual:astro:page:src/pages/orders/[number]@_@astro
var page = () => _number__exports;
export { page };
