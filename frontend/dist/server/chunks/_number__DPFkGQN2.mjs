import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, M as maybeRenderHead, j as renderTemplate, w as Fragment } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout, t as $$BrandMark } from "./BrandMark_D3I01R5A.mjs";
import { i as publicApiFetch } from "./api_BAf34-OY.mjs";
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
	const number = Astro.params.number ?? "";
	const token = Astro.url.searchParams.get("token");
	let order = null;
	if (token) {
		const { status, body } = await publicApiFetch(`/public/orders/${encodeURIComponent(number)}?token=${encodeURIComponent(token)}`);
		if (status === 200) order = body.data;
	}
	if (!order) Astro.response.status = 404;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": order ? `Order ${order.order_number} · AmarMenu` : "Order tracking · AmarMenu" }, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<header class="border-b border-hairline bg-canvas"> <div class="mx-auto flex h-14 max-w-[900px] items-center px-6"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> </div> </header> <main class="mx-auto max-w-[900px] px-6 py-12"> ${!order ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <h1 class="heading-lg text-ink">Order unavailable</h1> <p class="mt-3 text-sm text-body">This order could not be found. Check the tracking link and try again.</p> ` })}` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="eyebrow text-mute">AmarMenu order tracking</p> <h1 class="heading-lg mt-2 text-ink">Order ${order.order_number}</h1> <p class="mt-2 text-sm text-body">Pay at the counter. Keep this page to check your order status.</p> <section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <dl class="grid gap-4 text-sm sm:grid-cols-2"> <div> <dt class="text-mute">Status</dt> <dd class="mt-1 font-medium capitalize text-ink">${order.status.replaceAll("_", " ")}</dd> </div> <div> <dt class="text-mute">Fulfillment</dt> <dd class="mt-1 font-medium text-ink">${order.fulfillment_type === "dine_in" ? "Dine in" : "Takeaway"}</dd> </div> ${order.table && renderTemplate`<div> <dt class="text-mute">Table</dt> <dd class="mt-1 font-medium text-ink">${order.table.name} · ${order.table.code}</dd> </div>`} ${order.customer_name && renderTemplate`<div> <dt class="text-mute">Name</dt> <dd class="mt-1 font-medium text-ink">${order.customer_name}</dd> </div>`} </dl> </section> <section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">Items</h2> <ul class="mt-4 space-y-3"> ${order.items.map((item) => renderTemplate`<li class="flex justify-between gap-4 text-sm"> <span class="text-ink">${item.quantity} × ${item.product_name}</span> <span class="font-mono text-ink">${order.currency} ${item.line_total}</span> </li>`)} </ul> <dl class="mt-5 space-y-2 border-t border-hairline pt-4 text-sm"> <div class="flex justify-between"><dt class="text-body">Subtotal</dt><dd class="font-mono text-ink">${order.currency} ${order.subtotal}</dd></div> <div class="flex justify-between font-semibold"><dt class="text-ink">Total</dt><dd class="font-mono text-ink">${order.currency} ${order.total}</dd></div> </dl> </section> ` })}`} </main> ` })}`;
}, "/src/pages/orders/[number].astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/orders/[number].astro";
var $$url = "/orders/[number]";
// \0virtual:astro:page:src/pages/orders/[number]@_@astro
var page = () => _number__exports;
export { page };
