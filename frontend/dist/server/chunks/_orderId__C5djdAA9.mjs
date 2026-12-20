import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate, w as Fragment } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$AppHeader } from "./AppHeader_CPG2OqvM.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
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
	function formatMoney(value, currency) {
		try {
			return new Intl.NumberFormat("en-BD", {
				style: "currency",
				currency,
				currencyDisplay: "code"
			}).format(Number(value));
		} catch {
			return `${currency} ${value}`;
		}
	}
	function formatPlacedAt(value) {
		if (!value) return "—";
		return new Intl.DateTimeFormat("en-BD", {
			dateStyle: "medium",
			timeStyle: "short",
			timeZone: "Asia/Dhaka"
		}).format(new Date(value));
	}
	const { status, body } = await apiFetch(Astro.cookies, "/auth/me");
	if (status !== 200 || !body.data) return Astro.redirect("/login");
	const query = Astro.url.searchParams;
	const active = body.data.memberships.filter((m) => m.status === "active");
	const selected = active.find((m) => m.restaurant.id === query.get("restaurant")) ?? active[0];
	const orderId = Astro.params.orderId ?? "";
	const rid = selected?.restaurant.id ?? "";
	let order = null;
	let orderError = null;
	if (selected) {
		const res = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/orders/${encodeURIComponent(orderId)}`);
		if (res.status >= 200 && res.status < 300) order = res.body.data;
		else orderError = res.body.errors?.[0]?.message || "Could not load this order.";
	}
	const subtleButtonClass = "inline-flex h-8 items-center justify-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft";
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Order details · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "AppHeader", $$AppHeader, {}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/dashboard/menu" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Menu
</a> <a href="/dashboard/orders" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Orders
</a> ` })} <main class="mx-auto max-w-[900px] px-6 py-12"> ${!selected ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="eyebrow text-mute">Orders</p> <h1 class="heading-lg mt-2 text-ink">Order details</h1> <p class="mt-3 text-sm text-body">You need an active restaurant membership to view orders.</p> <a class="mt-6 inline-block text-sm font-medium text-link hover:text-link-deep hover:underline" href="/dashboard">Back to dashboard</a> ` })}` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <div class="flex flex-wrap items-end justify-between gap-4"> <div> <p class="eyebrow text-mute">Orders</p> <h1 class="heading-lg mt-2 text-ink">Order details</h1> <p class="mt-2 text-sm text-body">${selected.restaurant.name} · <span class="font-mono text-xs">${selected.restaurant.slug}</span></p> </div> <a${addAttribute(`/dashboard/orders?restaurant=${encodeURIComponent(rid)}`, "href")}${addAttribute(subtleButtonClass, "class")}>
Back to orders
</a> </div> ${active.length > 1 && renderTemplate`<form method="get"${addAttribute(`/dashboard/orders/${encodeURIComponent(orderId)}`, "action")} class="mt-4 flex gap-2 text-sm"> <select name="restaurant" class="rounded-sm border border-hairline bg-elevated px-3 py-2 text-ink"> ${active.map((m) => renderTemplate`<option${addAttribute(m.restaurant.id, "value")}${addAttribute(m.restaurant.id === rid, "selected")}>${m.restaurant.name}</option>`)} </select> <button${addAttribute(subtleButtonClass, "class")}>Switch</button> </form>`} ${orderError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${orderError}</p>`} ${order && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <section class="mt-8 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="font-mono text-lg font-semibold text-ink">${order.order_number}</h2> <dl class="mt-4 grid gap-4 text-sm sm:grid-cols-2"> <div><dt class="text-mute">Status</dt><dd class="mt-1 font-medium capitalize text-ink">${order.status.replaceAll("_", " ")}</dd></div> <div><dt class="text-mute">Fulfillment</dt><dd class="mt-1 font-medium capitalize text-ink">${order.fulfillment_type.replaceAll("_", " ")}</dd></div> <div><dt class="text-mute">Table</dt><dd class="mt-1 font-medium text-ink">${order.table?.name || "—"}</dd></div> <div><dt class="text-mute">Placed</dt><dd class="mt-1 font-medium text-ink">${formatPlacedAt(order.placed_at)}</dd></div> <div><dt class="text-mute">Customer</dt><dd class="mt-1 font-medium text-ink">${order.customer_name || "—"}</dd></div> <div><dt class="text-mute">Phone</dt><dd class="mt-1 font-medium text-ink">${order.customer_phone || "—"}</dd></div> <div class="sm:col-span-2"><dt class="text-mute">Note</dt><dd class="mt-1 whitespace-pre-wrap font-medium text-ink">${order.note || "—"}</dd></div> </dl> </section> <section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">Items</h2> <ul class="mt-3 divide-y divide-hairline"> ${order.items.map((item) => renderTemplate`<li class="flex items-start justify-between gap-4 py-3 text-sm"> <div> <div class="font-medium text-ink">${item.product_name}</div> <div class="mt-1 font-mono text-xs text-body">${item.quantity} × ${formatMoney(item.unit_price, order.currency)}</div> </div> <div class="font-mono text-ink">${formatMoney(item.line_total, order.currency)}</div> </li>`)} ${order.items.length === 0 && renderTemplate`<li class="py-3 text-sm text-body">No items.</li>`} </ul> <dl class="mt-3 space-y-2 border-t border-hairline pt-4 text-sm"> <div class="flex justify-between gap-4"><dt class="text-body">Subtotal</dt><dd class="font-mono text-ink">${formatMoney(order.subtotal, order.currency)}</dd></div> <div class="flex justify-between gap-4 font-semibold"><dt class="text-ink">Total</dt><dd class="font-mono text-ink">${formatMoney(order.total, order.currency)}</dd></div> </dl> </section> ` })}`} ` })}`} </main> ` })}`;
}, "/src/pages/dashboard/orders/[orderId].astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/dashboard/orders/[orderId].astro";
var $$url = "/dashboard/orders/[orderId]";
// \0virtual:astro:page:src/pages/dashboard/orders/[orderId]@_@astro
var page = () => _orderId__exports;
export { page };
