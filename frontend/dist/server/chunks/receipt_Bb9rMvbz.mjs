import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { c as formatDateTime, l as formatMoney, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/bills/[billId]/receipt.astro
var receipt_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Receipt,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Receipt = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Receipt;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const paymentLabel = (method) => {
		if (method === "bkash") return t("bKash");
		if (method === "nagad") return t("Nagad");
		if (method === "cash") return t("Cash");
		if (method === "card") return t("Card");
		return t("Other");
	};
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const restaurantId = selected?.restaurant.id ?? "";
	const billId = Astro.params.billId ?? "";
	const canViewBills = [
		"owner",
		"manager",
		"cashier"
	].includes(selected?.role ?? "");
	let receipt = null;
	let loadError = null;
	if (selected && canViewBills) {
		const response = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(restaurantId)}/table-bills/${encodeURIComponent(billId)}/receipt`);
		if (response.status >= 200 && response.status < 300) receipt = response.body.data;
		else loadError = t("The bill receipt is unavailable until the bill is settled and every order is completed.");
	}
	const billsHref = `/dashboard/bills?restaurant=${encodeURIComponent(restaurantId)}&bill=${encodeURIComponent(billId)}`;
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Bill receipt")} · AmarMenu`,
		"active": "bills",
		"user": user,
		"memberships": memberships,
		"selected": selected,
		"data-astro-cid-jrx6rzc3": true
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Bill receipt")}`,
		"title": receipt?.restaurant_name ?? t("Bill receipt"),
		"description": receipt ? `${t("Receipt number")}: ${receipt.receipt_number}` : t("Print a settled table bill receipt."),
		"data-astro-cid-jrx6rzc3": true
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a${addAttribute(billsHref, "href")}${addAttribute(buttonSecondaryClass, "class")} data-astro-cid-jrx6rzc3>${t("Back to table bills")}</a> ${receipt && renderTemplate`<button id="print-bill-receipt" type="button"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")} data-astro-cid-jrx6rzc3>${t("Print receipt")}</button>`}` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center" data-astro-cid-jrx6rzc3> <p class="text-sm text-body" data-astro-cid-jrx6rzc3>${t("You need an active restaurant membership to view receipts.")}</p> </section>` : !canViewBills ? renderTemplate`<section class="mt-8 rounded-md border border-error/20 bg-error/5 p-5 text-sm text-error" role="alert" data-astro-cid-jrx6rzc3> ${t("You do not have permission to view table bills.")} </section>` : loadError ? renderTemplate`<section class="mt-8 rounded-md border border-error/20 bg-error/5 p-5 text-sm text-error" role="alert" data-astro-cid-jrx6rzc3> ${loadError} </section>` : receipt ? renderTemplate`<article class="receipt-print mt-6 rounded-lg border border-hairline bg-elevated p-6 shadow-whisper md:p-8" data-astro-cid-jrx6rzc3> <header class="border-b border-hairline pb-5 text-center" data-astro-cid-jrx6rzc3> <p class="eyebrow text-mute" data-astro-cid-jrx6rzc3>${t("Consolidated table bill")}</p> <h2 class="heading-lg mt-2 text-ink" data-astro-cid-jrx6rzc3>${receipt.restaurant_name}</h2> <p class="mt-2 font-mono text-sm text-body" data-astro-cid-jrx6rzc3>${receipt.receipt_number}</p> ${receipt.table_name && renderTemplate`<p class="mt-1 text-sm text-body" data-astro-cid-jrx6rzc3>${t("Table")}: ${receipt.table_name}</p>`} <p class="mt-1 text-xs text-mute" data-astro-cid-jrx6rzc3>${formatDateTime(receipt.issued_at)}</p> </header> <section class="mt-6 space-y-5" data-astro-cid-jrx6rzc3> ${receipt.orders.map((order) => renderTemplate`<section class="border-b border-hairline pb-5" data-astro-cid-jrx6rzc3> <div class="flex flex-wrap items-baseline justify-between gap-2" data-astro-cid-jrx6rzc3> <h3 class="text-sm font-semibold text-ink" data-astro-cid-jrx6rzc3>${t("Order")} ${order.order_number}</h3> <span class="font-mono text-xs text-mute" data-astro-cid-jrx6rzc3>${formatMoney(order.total, receipt.currency)}</span> </div> <ul class="mt-3 space-y-2 text-sm" data-astro-cid-jrx6rzc3> ${order.items.map((item) => renderTemplate`<li class="flex justify-between gap-4" data-astro-cid-jrx6rzc3> <span class="text-body" data-astro-cid-jrx6rzc3>${item.quantity} × ${item.product_name}</span> <span class="font-mono text-ink" data-astro-cid-jrx6rzc3>${formatMoney(item.line_total, receipt.currency)}</span> </li>`)} </ul> ${order.payments.length > 0 && renderTemplate`<div class="mt-3 border-t border-dashed border-hairline pt-2" data-astro-cid-jrx6rzc3> <p class="text-xs font-medium text-mute" data-astro-cid-jrx6rzc3>${t("Payment summary")}</p> <ul class="mt-2 space-y-1 text-xs" data-astro-cid-jrx6rzc3> ${order.payments.map((payment) => renderTemplate`<li class="flex justify-between gap-4" data-astro-cid-jrx6rzc3> <span class="text-body" data-astro-cid-jrx6rzc3>${paymentLabel(payment.method)}${payment.paid_at ? ` · ${formatDateTime(payment.paid_at)}` : ""}</span> <span class="font-mono text-ink" data-astro-cid-jrx6rzc3>${formatMoney(payment.amount, receipt.currency)}</span> </li>`)} </ul> </div>`} </section>`)} </section> <dl class="mt-5 ml-auto grid max-w-sm grid-cols-2 gap-x-6 gap-y-2 border-t border-hairline pt-4 text-sm" data-astro-cid-jrx6rzc3> <dt class="text-body" data-astro-cid-jrx6rzc3>${t("Subtotal")}</dt><dd class="text-right font-mono text-ink" data-astro-cid-jrx6rzc3>${formatMoney(receipt.subtotal, receipt.currency)}</dd> <dt class="text-body" data-astro-cid-jrx6rzc3>${t("Discount")}</dt><dd class="text-right font-mono text-ink" data-astro-cid-jrx6rzc3>-${formatMoney(receipt.discount_amount, receipt.currency)}</dd> <dt class="text-body" data-astro-cid-jrx6rzc3>${t("VAT / tax")}</dt><dd class="text-right font-mono text-ink" data-astro-cid-jrx6rzc3>${formatMoney(receipt.tax_amount, receipt.currency)}</dd> <dt class="text-body" data-astro-cid-jrx6rzc3>${t("Service charge")}</dt><dd class="text-right font-mono text-ink" data-astro-cid-jrx6rzc3>${formatMoney(receipt.service_charge_amount, receipt.currency)}</dd> <dt class="border-t border-hairline pt-3 font-semibold text-ink" data-astro-cid-jrx6rzc3>${t("Grand total")}</dt> <dd class="border-t border-hairline pt-3 text-right font-mono font-semibold text-ink" data-astro-cid-jrx6rzc3>${formatMoney(receipt.total, receipt.currency)}</dd> </dl> </article>` : null}` })}${renderScript($$result, "/src/pages/dashboard/bills/[billId]/receipt.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/bills/[billId]/receipt.astro", void 0);
var $$file = "/app/src/pages/dashboard/bills/[billId]/receipt.astro";
var $$url = "/dashboard/bills/[billId]/receipt";
// \0virtual:astro:page:src/pages/dashboard/bills/[billId]/receipt@_@astro
var page = () => receipt_exports;
export { page };
