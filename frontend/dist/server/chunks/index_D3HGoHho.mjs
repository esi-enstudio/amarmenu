import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as workflowOrderSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
import { l as formatMoney, m as orderStatusLabel, n as buttonPrimaryClass, r as buttonSecondaryClass, u as formatTime } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/index.astro
var dashboard_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Index = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Index;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const selected = selectMembership(active, Astro.url.searchParams.get("restaurant"));
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error");
	let orders = [];
	let productCount = 0;
	let categoryCount = 0;
	let overview = null;
	let loadError = null;
	if (selected) {
		const [overviewRes, productsRes, categoriesRes] = await Promise.all([
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/orders/overview`),
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-products/summary`),
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-categories/summary`)
		]);
		if (overviewRes.status >= 200 && overviewRes.status < 300 && overviewRes.body.data) {
			overview = overviewRes.body.data;
			orders = overview.recent_orders ?? [];
		} else loadError = overviewRes.body.errors?.[0]?.message || t("Could not load orders.");
		if (productsRes.status >= 200 && productsRes.status < 300) productCount = productsRes.body.data?.product_count ?? 0;
		else loadError = productsRes.body.errors?.[0]?.message || t("Could not load products.");
		if (categoriesRes.status >= 200 && categoriesRes.status < 300) categoryCount = categoriesRes.body.data?.category_count ?? 0;
		else if (!loadError) loadError = categoriesRes.body.errors?.[0]?.message || t("Could not load categories.");
	}
	const timezone = selected?.restaurant.timezone || "Asia/Dhaka";
	const weekdayFormat = new Intl.DateTimeFormat("en-US", {
		weekday: "short",
		timeZone: timezone
	});
	const localHour = Number(new Intl.DateTimeFormat("en-GB", {
		hour: "numeric",
		hour12: false,
		timeZone: timezone
	}).format(/* @__PURE__ */ new Date()));
	const greeting = localHour < 12 ? t("Good morning") : localHour < 17 ? t("Good afternoon") : t("Good evening");
	const todayOrdersCount = overview?.today_orders ?? 0;
	const totalOrders = overview?.total_orders ?? 0;
	const todayRevenue = overview?.today_revenue ?? 0;
	const averageOrderValue = overview?.average_order_value ?? 0;
	const pendingCount = overview?.pending_count ?? 0;
	const currency = selected?.restaurant.currency || "BDT";
	const statusCounts = overview?.status_counts ?? {};
	const statusOrder = [
		"placed",
		"preparing",
		"ready",
		"served",
		"cancelled"
	];
	const dayBuckets = (overview?.day_counts ?? []).map((entry) => ({
		key: entry.date,
		label: weekdayFormat.format(/* @__PURE__ */ new Date(`${entry.date}T12:00:00+06:00`)),
		count: entry.count
	}));
	const maxBucket = Math.max(1, ...dayBuckets.map((b) => b.count));
	const recentOrders = orders.slice(0, 6);
	const workflowEndpoint = `/api/dashboard/workflow-updates?resource=orders&restaurant=${encodeURIComponent(rid)}&per_page=20`;
	const workflowSnapshot = workflowOrderSnapshot(orders);
	const ordersHref = selected ? `/dashboard/orders?restaurant=${encodeURIComponent(rid)}` : "/dashboard/orders";
	const menuHref = selected ? `/dashboard/products?restaurant=${encodeURIComponent(rid)}` : "/dashboard/products";
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Overview")} · AmarMenu`,
		"active": "overview",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate`${!selected ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Overview")}`,
		"title": `${greeting}, ${user.name}`,
		"description": t("You do not have an active restaurant membership yet.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/register"${addAttribute(buttonPrimaryClass, "class")}>${t("Register a restaurant")}</a> ` })} <section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("Once a restaurant is approved, its orders and menu summary will appear here.")}</p> ${memberships.length > 0 && renderTemplate`<ul class="mx-auto mt-5 max-w-md space-y-2 text-left text-sm"> ${memberships.map((m) => renderTemplate`<li class="flex items-center justify-between gap-3 rounded-sm border border-hairline bg-canvas px-3 py-2"> <span class="font-medium text-ink">${m.restaurant.name}</span> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": m.restaurant.status })} </li>`)} </ul>`} </section> ` })}` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Overview")}`,
		"title": `${greeting}, ${selected.restaurant.name}`,
		"description": t("Here is what is happening at your restaurant today.")
	}, { "default": ($$result) => renderTemplate` <a${addAttribute(`/menu/${selected.restaurant.slug}`, "href")} target="_blank"${addAttribute(buttonSecondaryClass, "class")}>${t("Public menu ↗")}</a> <a${addAttribute(menuHref, "href")}${addAttribute(buttonSecondaryClass, "class")}>${t("Manage menu")}</a> <a${addAttribute(ordersHref, "href")}${addAttribute(buttonPrimaryClass, "class")}>${t("View orders")}</a> ` })} ${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": workflowEndpoint,
		"initialSnapshot": workflowSnapshot,
		"initialOrderIds": orders.map((order) => order.id),
		"restaurantId": rid,
		"audience": "orders"
	})} ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`} <section class="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Today's orders")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${todayOrdersCount}</p> <p class="mt-2 text-xs text-mute">${totalOrders} ${t("total orders")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Today's revenue")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${formatMoney(todayRevenue, currency)}</p> <p class="mt-2 text-xs text-mute">${t("Counter-pay orders")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Average order value")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${formatMoney(averageOrderValue, currency)}</p> <p class="mt-2 text-xs text-mute">${t("All non-cancelled orders")}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Pending orders")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${String(pendingCount).padStart(2, "0")}</p> <div class="mt-2"> ${pendingCount > 0 ? renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": "Needs attention",
		"tone": "warning"
	})}` : renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": "All clear",
		"tone": "positive"
	})}`} </div> </article> </section> <section class="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Order activity")}</h2> <span class="font-mono text-xs text-mute">${t("Last 7 days")}</span> </div> <div class="mt-5 flex h-44 items-end gap-3 border-b border-hairline px-1 pb-0"> ${dayBuckets.map((bucket) => renderTemplate`<div class="flex h-full flex-1 flex-col items-center justify-end gap-1.5"> <span class="font-mono text-[10px] text-mute">${bucket.count > 0 ? bucket.count : ""}</span> <div${addAttribute(["w-full max-w-10 rounded-t-sm transition-colors", bucket.count > 0 ? "bg-ink" : "bg-hairline-soft"], "class:list")}${addAttribute(`height:${bucket.count > 0 ? Math.max(8, Math.round(bucket.count / maxBucket * 100)) : 3}%`, "style")}></div> </div>`)} </div> <div class="mt-2 flex gap-3 px-1"> ${dayBuckets.map((bucket) => renderTemplate`<span class="flex-1 text-center font-mono text-[10px] text-mute">${bucket.label}</span>`)} </div> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Order status")}</h2> <a class="text-sm font-medium text-link hover:text-link-deep hover:underline"${addAttribute(ordersHref, "href")}>${t("View all")}</a> </div> <ul class="mt-4 space-y-2.5 text-sm"> ${statusOrder.map((status) => renderTemplate`<li class="flex items-center justify-between gap-3"> <span class="text-body">${t(orderStatusLabel(status))}</span> <span class="font-mono text-ink">${statusCounts[status] ?? 0}</span> </li>`)} </ul> <dl class="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-sm"> <div> <dt class="text-xs text-mute">${t("Menu products")}</dt> <dd class="mt-1 font-medium text-ink">${productCount}</dd> </div> <div> <dt class="text-xs text-mute">${t("Categories")}</dt> <dd class="mt-1 font-medium text-ink">${categoryCount}</dd> </div> </dl> </article> </section> <section class="mt-6"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Recent orders")}</h2> <a class="text-sm font-medium text-link hover:text-link-deep hover:underline"${addAttribute(ordersHref, "href")}>${t("All orders →")}</a> </div> <div class="mt-3 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[720px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Order")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Customer")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Type")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Amount")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Status")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Time")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${recentOrders.length === 0 && renderTemplate`<tr><td class="px-4 py-6 text-center text-sm text-mute" colspan="6">${t("No orders yet.")}</td></tr>`} ${recentOrders.map((order) => renderTemplate`<tr> <td class="px-4 py-3"> <a class="font-mono text-link hover:text-link-deep hover:underline"${addAttribute(`/dashboard/orders/${encodeURIComponent(order.id)}?restaurant=${encodeURIComponent(rid)}`, "href")}> ${order.order_number} </a> </td> <td class="px-4 py-3 text-ink">${order.customer_name || t("Guest customer")}</td> <td class="px-4 py-3 text-body"> ${order.fulfillment_type === "dine_in" ? `${t("Dine-in")}${order.table ? ` · ${order.table.name}` : ""}` : t("Takeaway")} </td> <td class="px-4 py-3 font-mono text-ink">${formatMoney(order.total, order.currency)}</td> <td class="px-4 py-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": orderStatusLabel(order.status) })}</td> <td class="px-4 py-3 text-body">${formatTime(order.placed_at)}</td> </tr>`)} </tbody> </table> </div> </section> ` })}`}` })}`;
}, "/src/pages/dashboard/index.astro", void 0);
var $$file = "/app/src/pages/dashboard/index.astro";
var $$url = "/dashboard";
// \0virtual:astro:page:src/pages/dashboard/index@_@astro
var page = () => dashboard_exports;
export { page };
