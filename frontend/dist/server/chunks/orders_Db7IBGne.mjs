import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate, w as Fragment } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$AppHeader } from "./AppHeader_CPG2OqvM.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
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
	const rid = selected?.restaurant.id ?? "";
	let orders = [];
	let ordersError = null;
	if (selected) {
		const res = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/orders`);
		if (res.status >= 200 && res.status < 300) orders = res.body.data ?? [];
		else ordersError = res.body.errors?.[0]?.message || "Could not load orders.";
	}
	const subtleButtonClass = "inline-flex h-8 items-center justify-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft";
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Orders · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "AppHeader", $$AppHeader, {}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/dashboard/menu" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Menu
</a> <a href="/dashboard/tables" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Tables
</a> ` })} <main class="mx-auto max-w-[1100px] px-6 py-12"> ${!selected ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="eyebrow text-mute">Orders</p> <h1 class="heading-lg mt-2 text-ink">Orders</h1> <p class="mt-3 text-sm text-body">You need an active restaurant membership to view orders.</p> <a class="mt-6 inline-block text-sm font-medium text-link hover:text-link-deep hover:underline" href="/dashboard">Back to dashboard</a> ` })}` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <div class="flex flex-wrap items-end justify-between gap-4"> <div> <p class="eyebrow text-mute">Orders</p> <h1 class="heading-lg mt-2 text-ink">Orders</h1> <p class="mt-2 text-sm text-body">${selected.restaurant.name} · <span class="font-mono text-xs">${selected.restaurant.slug}</span></p> </div> <div class="flex flex-wrap gap-2"> <a${addAttribute(`/dashboard/menu?restaurant=${encodeURIComponent(rid)}`, "href")}${addAttribute(subtleButtonClass, "class")}>Menu</a> <a${addAttribute(`/dashboard/tables?restaurant=${encodeURIComponent(rid)}`, "href")}${addAttribute(subtleButtonClass, "class")}>Tables</a> <a href="/dashboard"${addAttribute(subtleButtonClass, "class")}>Back to dashboard</a> </div> </div> ${active.length > 1 && renderTemplate`<form method="get" action="/dashboard/orders" class="mt-4 flex gap-2 text-sm"> <select name="restaurant" class="rounded-sm border border-hairline bg-elevated px-3 py-2 text-ink"> ${active.map((m) => renderTemplate`<option${addAttribute(m.restaurant.id, "value")}${addAttribute(m.restaurant.id === rid, "selected")}>${m.restaurant.name}</option>`)} </select> <button${addAttribute(subtleButtonClass, "class")}>Switch</button> </form>`} ${ordersError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${ordersError}</p>`} <section class="mt-8"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">Recent orders</h2> <div class="mt-3 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[760px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas text-xs text-mute"> <tr> <th scope="col" class="px-4 py-3 font-medium">Order</th> <th scope="col" class="px-4 py-3 font-medium">Status</th> <th scope="col" class="px-4 py-3 font-medium">Fulfillment</th> <th scope="col" class="px-4 py-3 font-medium">Table</th> <th scope="col" class="px-4 py-3 font-medium">Customer</th> <th scope="col" class="px-4 py-3 font-medium">Total</th> <th scope="col" class="px-4 py-3 font-medium">Placed</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${orders.length === 0 && !ordersError && renderTemplate`<tr><td class="px-4 py-4 text-body" colspan="7">No orders yet.</td></tr>`} ${orders.map((order) => renderTemplate`<tr> <td class="px-4 py-3"> <a class="font-mono text-link hover:text-link-deep hover:underline"${addAttribute(`/dashboard/orders/${encodeURIComponent(order.id)}?restaurant=${encodeURIComponent(rid)}`, "href")}> ${order.order_number} </a> </td> <td class="px-4 py-3 capitalize text-ink">${order.status.replaceAll("_", " ")}</td> <td class="px-4 py-3 capitalize text-ink">${order.fulfillment_type.replaceAll("_", " ")}</td> <td class="px-4 py-3 text-body">${order.table?.name || "—"}</td> <td class="px-4 py-3 text-body">${order.customer_name || "—"}</td> <td class="px-4 py-3 font-mono text-ink">${formatMoney(order.total, order.currency)}</td> <td class="px-4 py-3 text-body">${formatPlacedAt(order.placed_at)}</td> </tr>`)} </tbody> </table> </div> </section> ` })}`} </main> ` })}`;
}, "/src/pages/dashboard/orders.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/dashboard/orders.astro";
var $$url = "/dashboard/orders";
// \0virtual:astro:page:src/pages/dashboard/orders@_@astro
var page = () => orders_exports;
export { page };
