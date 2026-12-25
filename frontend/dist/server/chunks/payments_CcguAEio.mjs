import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as $$PlatformShell, t as $$PlatformForbidden } from "./PlatformForbidden_d2L6VkTb.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$Notice } from "./Notice_3OddJ6ij.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { a as loadPlatformSession } from "./dashboard_D7KR1hzr.mjs";
import { a as buttonSmallPrimaryClass, c as formatDateTime, h as paymentMethodLabel, l as formatMoney, o as buttonSmallSecondaryClass, p as inputClass } from "./ui_DcJEgFmU.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/platform-admin/payments.astro
var payments_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Payments,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Payments = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Payments;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const session = await loadPlatformSession(Astro.cookies, isSecureRequest(Astro.request));
	if (session.state === "unauthenticated") return Astro.redirect("/login?next=/platform-admin/payments");
	if (session.state === "forbidden") Astro.response.status = 403;
	const statusFilter = Astro.url.searchParams.get("status") || "";
	const search = (Astro.url.searchParams.get("q") || "").trim();
	const paymentCursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	const paymentPageSize = 20;
	let payments = [];
	let loadError = null;
	let paymentsMeta = parseCursorMeta(null, paymentPageSize);
	if (session.state === "ok") {
		const params = new URLSearchParams({ per_page: String(paymentPageSize) });
		if (statusFilter) params.set("status", statusFilter);
		if (search) params.set("q", search);
		if (paymentCursor) params.set("cursor", paymentCursor);
		const res = await apiFetch(Astro.cookies, `/platform/payments?${params.toString()}`);
		if (res.status >= 200 && res.status < 300) {
			payments = res.body.data ?? [];
			paymentsMeta = parseCursorMeta(res.body.meta, paymentPageSize);
		} else loadError = res.body.errors?.[0]?.message || t("Could not load payments.");
	}
	const error = Astro.url.searchParams.get("error");
	const notice = Astro.url.searchParams.get("notice");
	const buildQuery = (overrides) => {
		const nextStatus = overrides.status ?? statusFilter;
		const nextSearch = overrides.q ?? search;
		const params = new URLSearchParams({ per_page: String(paymentPageSize) });
		if (nextStatus) params.set("status", nextStatus);
		if (nextSearch) params.set("q", nextSearch);
		const query = params.toString();
		return `/platform-admin/payments${query ? `?${query}` : ""}`;
	};
	const currentQuery = new URLSearchParams({ per_page: String(paymentsMeta.per_page) });
	if (statusFilter) currentQuery.set("status", statusFilter);
	if (search) currentQuery.set("q", search);
	if (paymentCursor) currentQuery.set("cursor", paymentCursor);
	const returnTo = `/platform-admin/payments${currentQuery.toString() ? `?${currentQuery.toString()}` : ""}`;
	const statusTabs = [
		{
			key: "",
			label: "All"
		},
		{
			key: "pending",
			label: "Pending review"
		},
		{
			key: "verified",
			label: "Verified"
		},
		{
			key: "rejected",
			label: "Rejected"
		}
	];
	const pendingCount = payments.filter((payment) => payment.status === "pending").length;
	return renderTemplate`${session.state === "forbidden" ? renderTemplate`${renderComponent($$result, "PlatformForbidden", $$PlatformForbidden, {})}` : session.state === "ok" ? renderTemplate`${renderComponent($$result, "PlatformShell", $$PlatformShell, {
		"title": `${t("Payment verification")} · AmarMenu`,
		"active": "payments",
		"user": session.user
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Platform")}`,
		"title": t("Payment verification"),
		"description": t("Review manual subscription payments submitted by restaurants.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/platform-admin/payments" class="inline-flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Refresh")} </a> ` })} ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`}${renderComponent($$result, "Notice", $$Notice, { "message": notice })} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`}<div class="mt-6 flex flex-wrap items-center justify-between gap-3"> <div class="flex flex-wrap items-center gap-2"> ${statusTabs.map((tab) => renderTemplate`<a${addAttribute(buildQuery({
		status: tab.key,
		q: search
	}), "href")}${addAttribute(["inline-flex h-8 items-center rounded-full border px-3 text-sm font-medium transition-colors", tab.key === statusFilter ? "border-ink bg-primary text-on-primary" : "border-hairline bg-elevated text-body hover:bg-hairline-soft hover:text-ink"], "class:list")}> ${t(tab.label)} </a>`)} </div> <form method="get" action="/platform-admin/payments" class="flex items-center gap-2"> ${statusFilter && renderTemplate`<input type="hidden" name="status"${addAttribute(statusFilter, "value")}>`} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Search payments"),
		"labelClass": "sr-only",
		"class": "flex items-center gap-2"
	}, { "default": ($$result) => renderTemplate` <input name="q"${addAttribute(search, "value")}${addAttribute(t("Search restaurant or transaction"), "placeholder")} class="h-8 w-64 rounded-sm border border-hairline bg-elevated px-3 text-sm text-ink placeholder:text-faint focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"> ` })} <button class="inline-flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Search")} </button> </form> </div> <p class="mt-4 font-mono text-xs text-mute"> ${payments.length} ${t("shown")} ${pendingCount > 0 && statusFilter !== "pending" ? `· ${pendingCount} ${t("pending on this page")}` : ""} </p> <div class="mt-2 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[1060px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Restaurant")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Plan")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Method")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Transaction ID")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Sender reference")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Amount")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Submitted")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Status")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Action")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${payments.length === 0 && !loadError && renderTemplate`<tr> <td class="px-4 py-8 text-center text-sm text-mute" colspan="9">${t("No payments match this filter.")}</td> </tr>`} ${payments.map((payment) => renderTemplate`<tr> <td class="px-4 py-3"> <div class="font-medium text-ink">${payment.restaurant?.name ?? t("Unknown restaurant")}</div> ${payment.restaurant?.slug && renderTemplate`<div class="mt-0.5 font-mono text-xs text-mute">${payment.restaurant.slug}</div>`} </td> <td class="px-4 py-3 text-body">${payment.plan?.name ?? "—"}</td> <td class="px-4 py-3 text-body">${t(paymentMethodLabel(payment.method))}</td> <td class="px-4 py-3 font-mono text-xs text-body">${payment.transaction_id}</td> <td class="px-4 py-3 font-mono text-xs text-body">${payment.sender_reference}</td> <td class="px-4 py-3 font-mono text-ink">${formatMoney(payment.amount, payment.currency)}</td> <td class="px-4 py-3 text-body">${formatDateTime(payment.created_at)}</td> <td class="px-4 py-3"> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": payment.status })} ${payment.status !== "pending" && renderTemplate`<p class="mt-1 max-w-[180px] text-xs text-mute"> ${payment.reviewed_at ? formatDateTime(payment.reviewed_at) : t("Reviewed")} ${payment.reviewer?.name ? ` · ${payment.reviewer.name}` : ""} </p>`} ${payment.rejection_reason && renderTemplate`<p class="mt-1 max-w-[220px] text-xs text-error">${payment.rejection_reason}</p>`} ${payment.review_notes && renderTemplate`<p class="mt-1 max-w-[220px] text-xs text-mute">${payment.review_notes}</p>`} </td> <td class="px-4 py-3 align-top"> ${payment.status === "pending" ? renderTemplate`<details class="relative"> <summary${addAttribute([buttonSmallSecondaryClass, "cursor-pointer list-none"], "class:list")}>${t("Review")}</summary> <div class="mt-3 w-80 max-w-[80vw] space-y-3 rounded-md border border-hairline bg-canvas p-3 shadow-whisper"> ${payment.notes && renderTemplate`<p class="rounded-sm border border-hairline bg-elevated px-2.5 py-2 text-xs text-body"> ${t("Restaurant note:")} ${payment.notes} </p>`} <form method="post" action="/api/platform/payments" class="space-y-2"${addAttribute(t("Verify payment"), "data-confirm-title")}${addAttribute(`${t("Verify")} ${payment.transaction_id} ${t("and activate the")} ${payment.plan?.name ?? t("selected")} ${t("plan for")} ${payment.restaurant?.name ?? t("this restaurant")}?`, "data-confirm")}${addAttribute(t("Verify"), "data-confirm-label")} data-confirm-tone="default"> <input type="hidden" name="intent" value="verify_payment"> <input type="hidden" name="id"${addAttribute(payment.id, "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Verification note (optional)"),
		"labelClass": "mb-1 block font-medium text-ink",
		"class": "block text-xs"
	}, { "default": ($$result) => renderTemplate` <input name="notes" maxlength="1000"${addAttribute(t("Reference checked"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} <button${addAttribute([buttonSmallPrimaryClass, "w-full"], "class:list")}>${t("Verify & activate plan")}</button> </form> <form method="post" action="/api/platform/payments" class="space-y-2 border-t border-hairline pt-3"${addAttribute(t("Reject payment"), "data-confirm-title")}${addAttribute(`${t("Reject")} ${payment.transaction_id} ${t("from")} ${payment.restaurant?.name ?? t("this restaurant")}?`, "data-confirm")}${addAttribute(t("Reject"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="reject_payment"> <input type="hidden" name="id"${addAttribute(payment.id, "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Rejection reason"),
		"required": true,
		"labelClass": "mb-1 block font-medium text-ink",
		"class": "block text-xs"
	}, { "default": ($$result) => renderTemplate` <input name="reason" required minlength="3" maxlength="1000"${addAttribute(t("Why was this payment rejected?"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} <button class="text-xs font-medium text-error hover:text-error-deep hover:underline">${t("Reject payment")}</button> </form> </div> </details>` : renderTemplate`<span class="text-xs text-mute">${t("Reviewed")}</span>`} </td> </tr>`)} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/platform-admin/payments",
		"params": {
			status: statusFilter || null,
			q: search || null,
			per_page: String(paymentsMeta.per_page)
		},
		"nextCursor": paymentsMeta.next_cursor,
		"prevCursor": paymentsMeta.prev_cursor,
		"perPage": paymentsMeta.per_page,
		"itemCount": payments.length,
		"ariaLabel": "Payment pagination"
	})} ` })}` : null}`;
}, "/src/pages/platform-admin/payments.astro", void 0);
var $$file = "/app/src/pages/platform-admin/payments.astro";
var $$url = "/platform-admin/payments";
// \0virtual:astro:page:src/pages/platform-admin/payments@_@astro
var page = () => payments_exports;
export { page };
