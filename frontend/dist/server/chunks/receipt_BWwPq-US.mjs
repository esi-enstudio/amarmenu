import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, c as renderScript, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, s as $$Layout, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as applySensitiveResponseHeaders } from "./security-headers_5FwvwnQq.mjs";
import { i as publicApiFetch } from "./api_DrMzr9fs.mjs";
import { c as formatDateTime, l as formatMoney, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/orders/[number]/receipt.astro
var receipt_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Receipt,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Receipt = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Receipt;
	applySensitiveResponseHeaders(Astro.response.headers);
	const number = Astro.params.number ?? "";
	const token = Astro.url.searchParams.get("token");
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const paymentLabel = (method) => {
		if (method === "bkash") return t("bKash");
		if (method === "nagad") return t("Nagad");
		if (method === "cash") return t("Cash");
		if (method === "card") return t("Card");
		return t("Other");
	};
	let receipt = null;
	if (token) {
		const response = await publicApiFetch(`/public/orders/${encodeURIComponent(number)}/receipt?token=${encodeURIComponent(token)}`);
		if (response.status === 200) receipt = response.body.data;
	}
	if (!receipt) Astro.response.status = 404;
	const snapshot = receipt?.snapshot;
	const trackingHref = receipt && token ? `/orders/${encodeURIComponent(receipt.order_number)}?token=${encodeURIComponent(token)}` : "/";
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": receipt ? `${t("Receipt")} ${receipt.receipt_number} · AmarMenu` : `${t("Receipt unavailable")} · AmarMenu`,
		"locale": locale,
		"data-astro-cid-y5uqdkmw": true
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<header class="receipt-screen border-b border-hairline bg-canvas" data-astro-cid-y5uqdkmw> <div class="mx-auto flex h-14 max-w-[800px] items-center justify-between gap-4 px-6" data-astro-cid-y5uqdkmw> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink" data-astro-cid-y5uqdkmw> ${renderComponent($$result, "BrandMark", $$BrandMark, { "data-astro-cid-y5uqdkmw": true })}
AmarMenu
</a> <div class="flex items-center gap-2" data-astro-cid-y5uqdkmw> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, { "data-astro-cid-y5uqdkmw": true })} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, {
		"locale": locale,
		"data-astro-cid-y5uqdkmw": true
	})} </div> </div> </header> <main class="mx-auto max-w-[760px] px-4 py-10 md:px-6 md:py-12" data-astro-cid-y5uqdkmw> ${!receipt || !snapshot ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <h1 class="heading-lg text-ink" data-astro-cid-y5uqdkmw>${t("Receipt unavailable")}</h1> <p class="mt-3 text-sm text-body" data-astro-cid-y5uqdkmw>${t("This receipt is available after the order is completed.")}</p> ` })}` : renderTemplate`<article class="rounded-lg border border-hairline bg-elevated p-6 shadow-whisper md:p-8" data-astro-cid-y5uqdkmw> <div class="receipt-screen mb-6 flex flex-wrap items-center justify-between gap-3" data-astro-cid-y5uqdkmw> <a${addAttribute(trackingHref, "href")}${addAttribute(buttonSecondaryClass, "class")} data-astro-cid-y5uqdkmw>${t("Back to order")}</a> <button id="print-receipt" type="button"${addAttribute(buttonSecondaryClass, "class")} data-astro-cid-y5uqdkmw>${t("Print receipt")}</button> </div> <header class="border-b border-hairline pb-5 text-center" data-astro-cid-y5uqdkmw> <p class="eyebrow text-mute" data-astro-cid-y5uqdkmw>${t("Customer receipt")}</p> <h1 class="heading-lg mt-2 text-ink" data-astro-cid-y5uqdkmw>${snapshot.restaurant_name}</h1> <p class="mt-2 font-mono text-sm text-body" data-astro-cid-y5uqdkmw>${receipt.receipt_number}</p> <p class="mt-1 text-sm text-body" data-astro-cid-y5uqdkmw>${t("Order")} ${snapshot.order_number}</p> ${snapshot.table_name && renderTemplate`<p class="mt-1 text-sm text-body" data-astro-cid-y5uqdkmw>${t("Table")}: ${snapshot.table_name}</p>`} <p class="mt-1 text-xs text-mute" data-astro-cid-y5uqdkmw>${formatDateTime(receipt.issued_at)}</p> </header> <section class="mt-6" data-astro-cid-y5uqdkmw> <h2 class="text-sm font-semibold text-ink" data-astro-cid-y5uqdkmw>${t("Items")}</h2> <div class="mt-3 overflow-x-auto" data-astro-cid-y5uqdkmw> <table class="w-full min-w-[420px] text-left text-sm" data-astro-cid-y5uqdkmw> <thead class="border-b border-hairline text-xs text-mute" data-astro-cid-y5uqdkmw> <tr data-astro-cid-y5uqdkmw> <th scope="col" class="py-2 pr-3 font-medium" data-astro-cid-y5uqdkmw>${t("Item")}</th> <th scope="col" class="py-2 px-3 text-right font-medium" data-astro-cid-y5uqdkmw>${t("Quantity")}</th> <th scope="col" class="py-2 pl-3 text-right font-medium" data-astro-cid-y5uqdkmw>${t("Amount")}</th> </tr> </thead> <tbody class="divide-y divide-hairline" data-astro-cid-y5uqdkmw> ${snapshot.items.map((item) => renderTemplate`<tr data-astro-cid-y5uqdkmw> <td class="py-3 pr-3" data-astro-cid-y5uqdkmw> <p class="font-medium text-ink" data-astro-cid-y5uqdkmw>${item.product_name}</p> ${item.special_instructions && renderTemplate`<p class="mt-1 text-xs text-body" data-astro-cid-y5uqdkmw>${item.special_instructions}</p>`} <p class="mt-1 font-mono text-xs text-mute" data-astro-cid-y5uqdkmw>${formatMoney(item.unit_price, snapshot.currency)} × ${item.quantity}</p> </td> <td class="px-3 py-3 text-right font-mono text-body" data-astro-cid-y5uqdkmw>${item.quantity}</td> <td class="py-3 pl-3 text-right font-mono text-ink" data-astro-cid-y5uqdkmw>${formatMoney(item.line_total, snapshot.currency)}</td> </tr>`)} </tbody> </table> </div> </section> <dl class="mt-5 space-y-2 border-t border-hairline pt-4 text-sm" data-astro-cid-y5uqdkmw> <div class="flex justify-between gap-4" data-astro-cid-y5uqdkmw><dt class="text-body" data-astro-cid-y5uqdkmw>${t("Subtotal")}</dt><dd class="font-mono text-ink" data-astro-cid-y5uqdkmw>${formatMoney(snapshot.subtotal, snapshot.currency)}</dd></div> <div class="flex justify-between gap-4" data-astro-cid-y5uqdkmw><dt class="text-body" data-astro-cid-y5uqdkmw>${t("Discount")}</dt><dd class="font-mono text-ink" data-astro-cid-y5uqdkmw>-${formatMoney(snapshot.discount_amount, snapshot.currency)}</dd></div> <div class="flex justify-between gap-4" data-astro-cid-y5uqdkmw><dt class="text-body" data-astro-cid-y5uqdkmw>${t("VAT / tax")}</dt><dd class="font-mono text-ink" data-astro-cid-y5uqdkmw>${formatMoney(snapshot.tax_amount, snapshot.currency)}</dd></div> <div class="flex justify-between gap-4" data-astro-cid-y5uqdkmw><dt class="text-body" data-astro-cid-y5uqdkmw>${t("Service charge")}</dt><dd class="font-mono text-ink" data-astro-cid-y5uqdkmw>${formatMoney(snapshot.service_charge_amount, snapshot.currency)}</dd></div> <div class="flex justify-between gap-4 border-t border-hairline pt-3 text-base font-semibold" data-astro-cid-y5uqdkmw> <dt class="text-ink" data-astro-cid-y5uqdkmw>${t("Grand total")}</dt> <dd class="font-mono text-ink" data-astro-cid-y5uqdkmw>${formatMoney(snapshot.total, snapshot.currency)}</dd> </div> </dl> <section class="mt-6 border-t border-hairline pt-4" data-astro-cid-y5uqdkmw> <h2 class="text-sm font-semibold text-ink" data-astro-cid-y5uqdkmw>${t("Payment summary")}</h2> ${snapshot.payments.length === 0 ? renderTemplate`<p class="mt-2 text-sm text-body" data-astro-cid-y5uqdkmw>${t("No payment records are available.")}</p>` : renderTemplate`<ul class="mt-3 space-y-2 text-sm" data-astro-cid-y5uqdkmw> ${snapshot.payments.map((payment) => renderTemplate`<li class="flex justify-between gap-4" data-astro-cid-y5uqdkmw> <span class="text-body" data-astro-cid-y5uqdkmw>${paymentLabel(payment.method)}${payment.paid_at ? ` · ${formatDateTime(payment.paid_at)}` : ""}</span> <span class="font-mono text-ink" data-astro-cid-y5uqdkmw>${formatMoney(payment.amount, snapshot.currency)}</span> </li>`)} </ul>`} </section> </article>`} </main> ` })}${renderScript($$result, "/src/pages/orders/[number]/receipt.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/orders/[number]/receipt.astro", void 0);
var $$file = "/app/src/pages/orders/[number]/receipt.astro";
var $$url = "/orders/[number]/receipt";
// \0virtual:astro:page:src/pages/orders/[number]/receipt@_@astro
var page = () => receipt_exports;
export { page };
