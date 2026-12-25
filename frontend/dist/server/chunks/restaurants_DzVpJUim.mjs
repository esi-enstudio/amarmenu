import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as $$PlatformShell, t as $$PlatformForbidden } from "./PlatformForbidden_d2L6VkTb.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$Notice } from "./Notice_3OddJ6ij.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { a as loadPlatformSession } from "./dashboard_D7KR1hzr.mjs";
import { i as buttonSmallDangerClass, s as formatDate } from "./ui_DcJEgFmU.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/platform-admin/restaurants.astro
var restaurants_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Restaurants,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Restaurants = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Restaurants;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const session = await loadPlatformSession(Astro.cookies, isSecureRequest(Astro.request));
	if (session.state === "unauthenticated") return Astro.redirect("/login?next=/platform-admin/restaurants");
	if (session.state === "forbidden") Astro.response.status = 403;
	const error = Astro.url.searchParams.get("error");
	const notice = Astro.url.searchParams.get("notice");
	const allowedStatuses = [
		"pending",
		"active",
		"suspended",
		"rejected"
	];
	const rawStatus = Astro.url.searchParams.get("status") || "";
	const statusFilter = allowedStatuses.includes(rawStatus) ? rawStatus : "";
	const cursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	let restaurants = [];
	let restaurantsMeta = parseCursorMeta(null, 10);
	let overview = null;
	let loadError = null;
	if (session.state === "ok") {
		const params = new URLSearchParams({ per_page: "10" });
		if (statusFilter) params.set("status", statusFilter);
		if (cursor) params.set("cursor", cursor);
		const [restaurantsRes, overviewRes] = await Promise.all([apiFetch(Astro.cookies, `/restaurants?${params.toString()}`), apiFetch(Astro.cookies, "/platform/overview")]);
		if (restaurantsRes.status >= 200 && restaurantsRes.status < 300) {
			restaurants = restaurantsRes.body.data ?? [];
			restaurantsMeta = parseCursorMeta(restaurantsRes.body.meta, 10);
		} else loadError = restaurantsRes.body.errors?.[0]?.message || t("Could not load restaurants.");
		if (overviewRes.status >= 200 && overviewRes.status < 300 && overviewRes.body.data) overview = overviewRes.body.data;
		else if (!loadError) loadError = overviewRes.body.errors?.[0]?.message || t("Could not load platform overview.");
	}
	const counts = overview?.restaurant_counts ?? {};
	const statusTabs = [
		{
			key: "",
			label: "All",
			count: overview?.total_restaurants ?? 0
		},
		{
			key: "pending",
			label: "Pending",
			count: counts.pending ?? 0
		},
		{
			key: "active",
			label: "Active",
			count: counts.active ?? 0
		},
		{
			key: "suspended",
			label: "Suspended",
			count: counts.suspended ?? 0
		},
		{
			key: "rejected",
			label: "Rejected",
			count: counts.rejected ?? 0
		}
	];
	const currentQuery = new URLSearchParams();
	if (statusFilter) currentQuery.set("status", statusFilter);
	if (cursor) currentQuery.set("cursor", cursor);
	const returnTo = `/platform-admin/restaurants${currentQuery.toString() ? `?${currentQuery.toString()}` : ""}`;
	const canReject = (status) => status === "pending";
	const canApprove = (status) => status === "pending" || status === "suspended";
	const canSuspend = (status) => status === "active";
	return renderTemplate`${session.state === "forbidden" ? renderTemplate`${renderComponent($$result, "PlatformForbidden", $$PlatformForbidden, {})}` : session.state === "ok" ? renderTemplate`${renderComponent($$result, "PlatformShell", $$PlatformShell, {
		"title": `${t("Restaurants")} · AmarMenu`,
		"active": "restaurants",
		"user": session.user
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Platform")}`,
		"title": t("Restaurants"),
		"description": t("Review and manage every restaurant account on the platform.")
	})} ${error && renderTemplate`${maybeRenderHead($$result)}<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`}${renderComponent($$result, "Notice", $$Notice, { "message": notice })} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`}<div class="mt-6 flex flex-wrap items-center gap-2"> ${statusTabs.map((tab) => renderTemplate`<a${addAttribute(`/platform-admin/restaurants${tab.key ? `?status=${tab.key}` : ""}`, "href")}${addAttribute(["inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors", tab.key === statusFilter ? "border-ink bg-primary text-on-primary" : "border-hairline bg-elevated text-body hover:bg-hairline-soft hover:text-ink"], "class:list")}> ${t(tab.label)} <span${addAttribute(["font-mono text-[11px]", tab.key === statusFilter ? "text-on-primary/70" : "text-mute"], "class:list")}> ${tab.count} </span> </a>`)} </div> <div class="mt-4 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[1100px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Restaurant")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Contact")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Slug")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Plan")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Approved")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Status")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Action")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${restaurants.length === 0 && renderTemplate`<tr> <td class="px-4 py-8 text-center text-sm text-mute" colspan="7">${t("No restaurants match this filter.")}</td> </tr>`} ${restaurants.map((restaurant) => renderTemplate`<tr> <td class="px-4 py-3"> <div class="font-medium text-ink">${restaurant.name}</div> ${restaurant.address && renderTemplate`<div class="mt-0.5 max-w-xs truncate text-xs text-mute">${restaurant.address}</div>`} </td> <td class="px-4 py-3"> <div class="text-ink">${restaurant.email || "—"}</div> ${restaurant.phone && renderTemplate`<div class="mt-0.5 font-mono text-xs text-mute">${restaurant.phone}</div>`} </td> <td class="px-4 py-3 font-mono text-xs text-body">${restaurant.slug}</td> <td class="px-4 py-3 text-body"> ${restaurant.subscription_plan?.name ?? t("No plan")} </td> <td class="px-4 py-3 text-body">${formatDate(restaurant.approved_at)}</td> <td class="px-4 py-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": restaurant.status })}</td> <td class="px-4 py-3"> <div class="flex flex-wrap items-center gap-2"> ${canApprove(restaurant.status) && renderTemplate`<form method="post" action="/api/platform/action"> <input type="hidden" name="intent" value="approve"> <input type="hidden" name="restaurant_id"${addAttribute(restaurant.id, "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> <button type="submit"${addAttribute("inline-flex h-7 items-center justify-center gap-1.5 rounded-sm bg-primary px-2.5 text-xs font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}> ${restaurant.status === "suspended" ? t("Reinstate") : t("Approve")} </button> </form>`} ${canReject(restaurant.status) && renderTemplate`<form method="post" action="/api/platform/action"${addAttribute(t("Reject application"), "data-confirm-title")}${addAttribute(`${t("Reject")} ${restaurant.name}${t("'s application? This action cannot be undone.")}`, "data-confirm")}${addAttribute(t("Reject"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="reject"> <input type="hidden" name="restaurant_id"${addAttribute(restaurant.id, "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> <button type="submit"${addAttribute("inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-error/20 bg-error/5 px-2.5 text-xs font-medium text-error cursor-pointer transition-[background-color,border-color,color,scale] duration-150 ease-out hover:border-error/30 hover:bg-error/10 hover:text-error-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/20 motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Reject")}</button> </form>`} ${canSuspend(restaurant.status) && renderTemplate`<form method="post" action="/api/platform/action"${addAttribute(t("Suspend restaurant"), "data-confirm-title")}${addAttribute(`${t("Suspend")} ${restaurant.name}? ${t("Its team will lose workspace access until reinstated.")}`, "data-confirm")}${addAttribute(t("Suspend"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="suspend"> <input type="hidden" name="restaurant_id"${addAttribute(restaurant.id, "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> <button type="submit"${addAttribute("inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-error/20 bg-error/5 px-2.5 text-xs font-medium text-error cursor-pointer transition-[background-color,border-color,color,scale] duration-150 ease-out hover:border-error/30 hover:bg-error/10 hover:text-error-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/20 motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Suspend")}</button> </form>`} <form method="post" action="/api/platform/action"${addAttribute(t("Delete restaurant permanently"), "data-confirm-title")}${addAttribute(`${t("Permanently delete")} ${restaurant.name}? ${t("This removes all of its menu, orders, tables, staff, payments, and audit history. This action cannot be undone.")}`, "data-confirm")}${addAttribute(t("Delete permanently"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="delete"> <input type="hidden" name="restaurant_id"${addAttribute(restaurant.id, "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> <button type="submit"${addAttribute(buttonSmallDangerClass, "class")}>${t("Delete")}</button> </form> </div> </td> </tr>`)} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/platform-admin/restaurants",
		"params": { status: statusFilter },
		"nextCursor": restaurantsMeta.next_cursor,
		"prevCursor": restaurantsMeta.prev_cursor,
		"perPage": restaurantsMeta.per_page,
		"itemCount": restaurants.length,
		"ariaLabel": "Restaurant pagination"
	})} ` })}` : null}`;
}, "/src/pages/platform-admin/restaurants.astro", void 0);
var $$file = "/app/src/pages/platform-admin/restaurants.astro";
var $$url = "/platform-admin/restaurants";
// \0virtual:astro:page:src/pages/platform-admin/restaurants@_@astro
var page = () => restaurants_exports;
export { page };
