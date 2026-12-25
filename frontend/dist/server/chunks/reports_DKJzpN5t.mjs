import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, R as unescapeHTML } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { l as formatMoney } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/reports.astro
var reports_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Reports,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Reports = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Reports;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const restaurantId = selected?.restaurant.id ?? "";
	const requestedRange = Astro.url.searchParams.get("range");
	const rangeDays = requestedRange === "30" ? 30 : requestedRange === "90" ? 90 : 7;
	const canViewReports = user.is_super_admin === true || ["owner", "manager"].includes(selected?.role ?? "");
	const canSubscribeToReports = ["owner", "manager"].includes(selected?.role ?? "");
	let report = null;
	let loadError = null;
	if (selected && canViewReports) {
		const response = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(restaurantId)}/reports/financial-summary?range_days=${rangeDays}`);
		if (response.status >= 200 && response.status < 300) report = response.body.data;
		else loadError = response.body.errors?.[0]?.message ?? t("Could not load financial report.");
	}
	const rangeHref = (days) => {
		const params = new URLSearchParams();
		if (requested) params.set("restaurant", requested);
		params.set("range", String(days));
		return `/dashboard/reports?${params.toString()}`;
	};
	const workflowEndpoint = `/api/dashboard/workflow-updates?resource=reports&restaurant=${encodeURIComponent(restaurantId)}&range_days=${rangeDays}`;
	const workflowSnapshot = report ? JSON.stringify(report) : "";
	const csvText = report ? [
		[t("Metric"), t("Amount")],
		[t("Period"), `${report.period_start} - ${report.period_end}`],
		[t("Gross sales"), report.gross_sales],
		[t("Collections"), report.collections],
		[t("Outstanding due"), report.outstanding_due],
		[t("Total refunds"), report.total_refunds],
		[t("Net sales"), report.net_sales],
		[t("Discounts"), report.discount_amount],
		[t("Tax collected"), report.tax_amount],
		[t("Service charges"), report.service_charge_amount],
		[t("Completed orders"), String(report.completed_orders)]
	].map((row) => row.map((cell) => `"${String(cell).replaceAll("\"", "\"\"")}"`).join(",")).join("\n") : "";
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Reports")} · AmarMenu`,
		"active": "reports",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Reports")}`,
		"title": t("Reports & analytics"),
		"description": t("Financial totals are calculated from completed sales and immutable ledger events.")
	}, { "default": ($$result) => renderTemplate`${selected && canViewReports && renderTemplate`${maybeRenderHead($$result)}<a${addAttribute(rangeHref(rangeDays), "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("↻ Refresh")}</a>`}` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to view reports.")}</p> </section>` : !canViewReports ? renderTemplate`<section class="mt-8 rounded-md border border-error/20 bg-error/5 p-5 text-sm text-error" role="alert"> ${t("You do not have permission to view financial reports.")} </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`} ${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": workflowEndpoint,
		"initialSnapshot": workflowSnapshot,
		"restaurantId": canSubscribeToReports ? restaurantId : void 0,
		"audience": canSubscribeToReports ? "reports" : void 0
	})} <div class="mt-6 flex flex-wrap items-center gap-2"> ${[
		7,
		30,
		90
	].map((days) => renderTemplate`<a${addAttribute(rangeHref(days), "href")}${addAttribute(["inline-flex h-8 items-center rounded-full border px-3 text-sm font-medium transition-colors", days === rangeDays ? "border-ink bg-primary text-on-primary" : "border-hairline bg-elevated text-body hover:bg-hairline-soft hover:text-ink"], "class:list")}> ${t("Last")} ${days} ${t("days")} </a>`)} ${report && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <span class="ml-auto font-mono text-xs text-mute"> ${report.period_start} – ${report.period_end} · ${report.completed_orders} ${t("Completed orders")} </span> <button id="export-csv" type="button"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Export CSV")}</button> ` })}`} </div> ${report && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <section class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Gross sales")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${formatMoney(report.gross_sales, report.currency)}</p> <p class="mt-2 text-xs text-mute">${t("Recognized when orders are completed")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Collections")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${formatMoney(report.collections, report.currency)}</p> <p class="mt-2 text-xs text-mute">${t("Payment allocations net of reversals")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Outstanding due")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${formatMoney(report.outstanding_due, report.currency)}</p> <p class="mt-2 text-xs text-mute">${t("Current balance on open table bills")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Total refunds")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${formatMoney(report.total_refunds, report.currency)}</p> <p class="mt-2 text-xs text-mute">${t("Recorded refund events in this period")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Net sales")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${formatMoney(report.net_sales, report.currency)}</p> <p class="mt-2 text-xs text-mute">${t("Gross sales minus recorded refunds")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Completed orders")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${report.completed_orders}</p> <p class="mt-2 text-xs text-mute">${t("Sale recognition events in this period")}</p> </article> </section> <section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Sales components")}</h2> <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-3"> <div class="rounded-sm bg-canvas p-3"> <dt class="text-mute">${t("Discounts")}</dt> <dd class="mt-1 font-mono font-medium text-ink">${formatMoney(report.discount_amount, report.currency)}</dd> </div> <div class="rounded-sm bg-canvas p-3"> <dt class="text-mute">${t("Tax collected")}</dt> <dd class="mt-1 font-mono font-medium text-ink">${formatMoney(report.tax_amount, report.currency)}</dd> </div> <div class="rounded-sm bg-canvas p-3"> <dt class="text-mute">${t("Service charges")}</dt> <dd class="mt-1 font-mono font-medium text-ink">${formatMoney(report.service_charge_amount, report.currency)}</dd> </div> </dl> </section> <script type="application/json" id="report-csv">${unescapeHTML(JSON.stringify(csvText).replaceAll("<", "\\u003c"))}<\/script> ` })}`} ` })}`}` })}${renderScript($$result, "/src/pages/dashboard/reports.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/reports.astro", void 0);
var $$file = "/app/src/pages/dashboard/reports.astro";
var $$url = "/dashboard/reports";
// \0virtual:astro:page:src/pages/dashboard/reports@_@astro
var page = () => reports_exports;
export { page };
