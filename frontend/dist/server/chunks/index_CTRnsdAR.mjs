import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as $$PlatformShell, t as $$PlatformForbidden } from "./PlatformForbidden_d2L6VkTb.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { a as loadPlatformSession, n as fetchPlatformNotifications } from "./dashboard_D7KR1hzr.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { c as formatDateTime, n as buttonPrimaryClass, r as buttonSecondaryClass, s as formatDate } from "./ui_DcJEgFmU.mjs";
// src/pages/platform-admin/index.astro
var platform_admin_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Index = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Index;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const session = await loadPlatformSession(Astro.cookies, isSecureRequest(Astro.request));
	if (session.state === "unauthenticated") return Astro.redirect("/login?next=/platform-admin");
	if (session.state === "forbidden") Astro.response.status = 403;
	let overview = null;
	let loadError = null;
	if (session.state === "ok") {
		const overviewRes = await apiFetch(Astro.cookies, "/platform/overview");
		if (overviewRes.status >= 200 && overviewRes.status < 300 && overviewRes.body.data) overview = overviewRes.body.data;
		else loadError = overviewRes.body.errors?.[0]?.message || t("Could not load platform overview.");
	}
	const unreadRegistrations = (session.state === "ok" ? await fetchPlatformNotifications(Astro.cookies) : {
		items: [],
		unread_count: 0
	}).items.filter((notification) => !notification.read_at && notification.type === "restaurant.registered");
	const restaurantCounts = overview?.restaurant_counts ?? {};
	const totalRestaurants = overview?.total_restaurants ?? 0;
	const pendingCount = restaurantCounts.pending ?? 0;
	const activeCount = (restaurantCounts.active ?? 0) + (restaurantCounts.approved ?? 0);
	const suspendedCount = restaurantCounts.suspended ?? 0;
	const rejectedCount = restaurantCounts.rejected ?? 0;
	const recent = overview?.recent_restaurants ?? [];
	const registeredAt = (restaurant) => restaurant.created_at ?? restaurant.approved_at;
	const statusCards = [
		{
			label: "Pending review",
			value: pendingCount,
			tone: "warning"
		},
		{
			label: "Active restaurants",
			value: activeCount,
			tone: "positive"
		},
		{
			label: "Suspended",
			value: suspendedCount,
			tone: "danger"
		},
		{
			label: "Rejected",
			value: rejectedCount,
			tone: "neutral"
		}
	];
	return renderTemplate`${session.state === "forbidden" ? renderTemplate`${renderComponent($$result, "PlatformForbidden", $$PlatformForbidden, {})}` : session.state === "ok" ? renderTemplate`${renderComponent($$result, "PlatformShell", $$PlatformShell, {
		"title": `${t("Platform overview")} · AmarMenu`,
		"active": "overview",
		"user": session.user
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Platform")}`,
		"title": t("Platform overview"),
		"description": t("Monitor restaurant accounts and platform activity.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/platform-admin/restaurants"${addAttribute(buttonPrimaryClass, "class")}>${t("Manage restaurants")}</a> ` })} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`}${unreadRegistrations.length > 0 && renderTemplate`<section class="mt-6 rounded-md border border-link/20 bg-link-soft/30 p-4" role="status" aria-live="polite"> <div class="flex flex-wrap items-start justify-between gap-3"> <div> <h2 class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> <span class="h-2 w-2 rounded-full bg-link" aria-hidden="true"></span> ${unreadRegistrations.length === 1 ? t("New restaurant onboarded") : `${unreadRegistrations.length} ${t("new restaurants onboarded")}`} </h2> <p class="mt-1 text-sm text-body"> ${unreadRegistrations.length === 1 ? t("Review the new account and approve it when ready.") : t("Review the new accounts and approve them when ready.")} </p> </div> <form method="post" action="/api/platform/notifications"> <input type="hidden" name="intent" value="read_all"> <input type="hidden" name="next" value="/platform-admin"> <button${addAttribute("inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Mark all as read")}</button> </form> </div> <ul class="mt-4 divide-y divide-hairline overflow-hidden rounded-sm border border-hairline bg-elevated"> ${unreadRegistrations.slice(0, 5).map((item) => renderTemplate`<li class="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"> <div class="min-w-0"> <p class="truncate text-sm font-medium text-ink">${item.restaurant_name ?? t("New restaurant")}</p> <p class="mt-0.5 text-xs text-mute"> ${item.owner_name ? `${item.owner_name} · ` : ""}${formatDateTime(item.created_at)} </p> </div> <div class="flex items-center gap-3"> <a href="/platform-admin/restaurants?status=pending" class="text-xs font-medium text-link hover:text-link-deep hover:underline"> ${t("Review →")} </a> <form method="post" action="/api/platform/notifications"> <input type="hidden" name="intent" value="read"> <input type="hidden" name="notification_id"${addAttribute(item.id, "value")}> <input type="hidden" name="next" value="/platform-admin"> <button class="text-xs font-medium text-body hover:text-ink hover:underline">${t("Mark as read")}</button> </form> </div> </li>`)} </ul> ${unreadRegistrations.length > 5 && renderTemplate`<p class="mt-2 text-xs text-mute"> ${t("Showing 5 of")} ${unreadRegistrations.length}. ${t("Open notifications for the full list.")} </p>`} </section>`}<section class="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Total restaurants")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${totalRestaurants}</p> <p class="mt-2 text-xs text-mute">${t("All registered accounts")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Pending approval")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${pendingCount}</p> <div class="mt-2"> ${pendingCount > 0 ? renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": "Review required",
		"tone": "warning"
	})}` : renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": "All clear",
		"tone": "positive"
	})}`} </div> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Active restaurants")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${activeCount}</p> <p class="mt-2 text-xs text-mute">${t("Approved and operating")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Suspended")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${suspendedCount}</p> <p class="mt-2 text-xs text-mute">${t("Access temporarily blocked")}</p> </article> </section> <section class="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Restaurant accounts")}</h2> <a href="/platform-admin/restaurants"${addAttribute(buttonSecondaryClass, "class")}>${t("View all")}</a> </div> <div class="mt-4 overflow-x-auto"> <table class="w-full min-w-[520px] text-left text-sm"> <thead class="border-b border-hairline"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="py-2 font-medium">${t("Restaurant")}</th> <th scope="col" class="py-2 font-medium">${t("Slug")}</th> <th scope="col" class="py-2 font-medium">${t("Registered")}</th> <th scope="col" class="py-2 font-medium">${t("Status")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${recent.length === 0 && renderTemplate`<tr><td class="py-5 text-sm text-mute" colspan="4">${t("No restaurants yet.")}</td></tr>`} ${recent.map((restaurant) => renderTemplate`<tr> <td class="py-3 font-medium text-ink">${restaurant.name}</td> <td class="py-3 font-mono text-xs text-body">${restaurant.slug}</td> <td class="py-3 text-body">${formatDate(registeredAt(restaurant))}</td> <td class="py-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": restaurant.status })}</td> </tr>`)} </tbody> </table> </div> </article> <div class="space-y-4"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Account status")}</h2> <ul class="mt-4 space-y-2.5 text-sm"> ${statusCards.map((card) => renderTemplate`<li class="flex items-center justify-between gap-3"> <span class="text-body">${t(card.label)}</span> <span class="font-mono text-ink">${card.value}</span> </li>`)} </ul> <a href="/platform-admin/restaurants" class="mt-4 inline-block text-sm font-medium text-link hover:text-link-deep hover:underline"> ${t("Review restaurants →")} </a> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Platform operations")}</h2> <p class="mt-1 text-sm text-body">${t("Live tools for subscriptions, payments, users and audit history.")}</p> <dl class="mt-4 grid grid-cols-3 gap-2 border-b border-hairline pb-4 text-center"> <div class="rounded-sm border border-hairline bg-canvas px-2 py-2"> <dt class="text-[11px] text-mute">${t("Pending payments")}</dt> <dd class="mt-1 font-mono text-lg font-semibold text-ink">${overview?.pending_payments ?? 0}</dd> </div> <div class="rounded-sm border border-hairline bg-canvas px-2 py-2"> <dt class="text-[11px] text-mute">${t("Active plans")}</dt> <dd class="mt-1 font-mono text-lg font-semibold text-ink">${overview?.active_plans ?? 0}</dd> </div> <div class="rounded-sm border border-hairline bg-canvas px-2 py-2"> <dt class="text-[11px] text-mute">${t("Platform users")}</dt> <dd class="mt-1 font-mono text-lg font-semibold text-ink">${overview?.total_users ?? 0}</dd> </div> </dl> <div class="mt-4 grid gap-2 text-sm"> <a class="font-medium text-link hover:text-link-deep hover:underline" href="/platform-admin/plans">${t("Subscription plans →")}</a> <a class="font-medium text-link hover:text-link-deep hover:underline" href="/platform-admin/payments">${t("Payment verification →")}</a> <a class="font-medium text-link hover:text-link-deep hover:underline" href="/platform-admin/users">${t("Platform users →")}</a> <a class="font-medium text-link hover:text-link-deep hover:underline" href="/platform-admin/audit-logs">${t("Audit logs →")}</a> <a class="font-medium text-link hover:text-link-deep hover:underline" href="/platform-admin/settings">${t("Platform settings →")}</a> </div> </article> </div> </section> ` })}` : null}`;
}, "/src/pages/platform-admin/index.astro", void 0);
var $$file = "/app/src/pages/platform-admin/index.astro";
var $$url = "/platform-admin";
// \0virtual:astro:page:src/pages/platform-admin/index@_@astro
var page = () => platform_admin_exports;
export { page };
