import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { i as workflowTableSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
import { d as humanize, o as buttonSmallSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/tables.astro
var tables_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Tables,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Tables = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Tables;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error");
	const perPage = 20;
	const cursor = Astro.url.searchParams.get("cursor")?.trim() ?? "";
	const tableStatuses = [
		"available",
		"occupied",
		"bill_requested",
		"payment_pending",
		"cleaning"
	];
	const restaurantQuery = selected ? `?restaurant=${encodeURIComponent(rid)}` : "";
	const pageParams = new URLSearchParams({ restaurant: rid });
	if (cursor) pageParams.set("cursor", cursor);
	let tables = [];
	let tablesMeta = parseCursorMeta(null, perPage);
	let tablesError = null;
	if (selected) {
		const params = new URLSearchParams({ per_page: String(perPage) });
		if (cursor) params.set("cursor", cursor);
		const res = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/tables?${params.toString()}`);
		if (res.status >= 200 && res.status < 300) {
			tables = res.body.data ?? [];
			tablesMeta = parseCursorMeta(res.body.meta, perPage);
		} else tablesError = res.body.errors?.[0]?.message || t("Could not load tables.");
	}
	const role = selected?.role ?? "";
	const canManage = role === "owner" || role === "manager";
	const canUpdateStatus = [
		"owner",
		"manager",
		"waiter"
	].includes(role);
	const canViewTables = [
		"owner",
		"manager",
		"cashier",
		"waiter"
	].includes(role);
	const activeTables = tables.filter((t) => t.is_active).length;
	const pollParams = new URLSearchParams({
		resource: "tables",
		restaurant: rid,
		per_page: String(perPage)
	});
	if (cursor) pollParams.set("cursor", cursor);
	const pollEndpoint = `/api/dashboard/workflow-updates?${pollParams.toString()}`;
	const tableSnapshot = workflowTableSnapshot(tables);
	const ordersHref = `/dashboard/orders${restaurantQuery}`;
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Tables & QR")} · AmarMenu`,
		"active": "tables",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Tables & QR")}`,
		"title": t("Tables & QR codes"),
		"description": t("Manage dine-in tables and customer QR access.")
	}, { "default": ($$result) => renderTemplate`${selected && renderTemplate`${maybeRenderHead($$result)}<a${addAttribute(ordersHref, "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Orders")}</a>`}` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to manage tables.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`} ${tablesError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${tablesError}</p>`} ${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": pollEndpoint,
		"initialSnapshot": tableSnapshot,
		"restaurantId": canViewTables ? rid : void 0,
		"audience": canViewTables ? "tables" : void 0
	})} <section class="mt-6 grid gap-4 sm:grid-cols-3"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Tables on this page")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${tables.length}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Active QR points on this page")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${activeTables}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Service mode")}</p> <p class="mt-2 text-sm font-medium text-ink">${t("Dine-in ordering")}</p> <p class="mt-1 text-xs text-mute">${t("Guests scan a table QR and order from their phone.")}</p> </article> </section> ${canManage && renderTemplate`<section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Add table")}</h2> <form method="post" action="/api/tables/action" class="mt-4 flex flex-wrap gap-3"> <input type="hidden" name="intent" value="create_table"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Table name"),
		"required": true,
		"labelClass": "sr-only",
		"class": "min-w-[220px] flex-1"
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(t("e.g. Table 05"), "placeholder")}${addAttribute(["w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "w-full"], "class:list")}> ` })} <button${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Add table")}</button> </form> </section>`} <section class="mt-6"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Table operations")}</h2> <span class="font-mono text-xs text-mute">${tables.length} ${t("on this page")}</span> </div> <div class="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"> ${tables.length === 0 && !tablesError && renderTemplate`<p class="text-sm text-body">${t("No tables yet.")} ${canManage ? t("Add your first table above.") : ""}</p>`} ${tables.map((table) => renderTemplate`<article class="rounded-md border border-hairline bg-elevated p-5 text-center shadow-whisper"> <div class="flex items-center justify-between gap-3 text-left"> <h3 class="font-medium text-ink">${table.name}</h3> ${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": table.is_active ? "Active" : "Inactive",
		"tone": table.is_active ? "positive" : "warning"
	})} </div> <div class="mt-3 flex items-center justify-between gap-3 text-left"> <span class="text-xs text-mute">${t("Table status")}</span> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(humanize(table.status)) })} </div> ${canUpdateStatus && renderTemplate`<form method="post" action="/api/orders/workflow" class="mt-3 space-y-3 border-t border-hairline pt-3 text-left"> <input type="hidden" name="intent" value="update_table_status"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="table_id"${addAttribute(table.id, "value")}> <input type="hidden" name="back_to"${addAttribute(`/dashboard/tables?${pageParams.toString()}`, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Update table status"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <select name="status" required${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ${tableStatuses.map((status) => renderTemplate`<option${addAttribute(status, "value")}${addAttribute(table.status === status, "selected")}>${t(humanize(status))}</option>`)} </select> ` })} <p class="text-xs text-body">${t("Tables cannot be released while orders or balances remain unsettled.")}</p> <button type="submit"${addAttribute("inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Save table status")}</button> </form>`} ${table.is_active ? renderTemplate`<img${addAttribute(`/api/public/tables/${encodeURIComponent(table.code)}/qr`, "src")}${addAttribute(`${t("QR code for")} ${table.name}`, "alt")} width="176" height="176" class="mx-auto mt-4 h-44 w-44 rounded-sm border border-hairline bg-elevated p-1">` : renderTemplate`<div class="mx-auto mt-4 grid h-44 w-44 place-items-center rounded-sm border border-dashed border-hairline bg-canvas px-4 text-xs text-mute"> ${t("QR code paused while table is inactive")} </div>`} <p class="mt-3 font-mono text-xs text-mute">/t/${table.code}</p> <p class="mt-1 text-xs text-mute">${t("Scan to open the menu and order")}</p> <div class="mt-4 flex flex-wrap items-center justify-center gap-2"> <a${addAttribute(`/t/${encodeURIComponent(table.code)}`, "href")} target="_blank"${addAttribute(buttonSmallSecondaryClass, "class")}>${t("Open ↗")}</a> <a${addAttribute(`/api/public/tables/${encodeURIComponent(table.code)}/qr?download=1`, "href")}${addAttribute(`table-${table.code}-qr.png`, "download")}${addAttribute(buttonSmallSecondaryClass, "class")}> ${t("Download QR")} </a> </div> ${canManage && renderTemplate`<details class="mt-4 border-t border-hairline pt-3 text-left"> <summary class="cursor-pointer text-sm font-medium text-link hover:text-link-deep">${t("Manage table")}</summary> <form method="post" action="/api/tables/action" class="mt-3 space-y-3"> <input type="hidden" name="intent" value="update_table"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(table.id, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Table name"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(table.name, "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Active (QR enabled)"),
		"layout": "inline",
		"controlFirst": true
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="is_active"${addAttribute(table.is_active, "checked")}> ` })} <button${addAttribute("inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Save changes")}</button> </form> <form method="post" action="/api/tables/action" class="mt-3 border-t border-hairline pt-3"${addAttribute(t("Delete table"), "data-confirm-title")}${addAttribute(t("Delete this table?"), "data-confirm")}${addAttribute(t("Delete table"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="delete_table"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(table.id, "value")}> <button class="text-xs font-medium text-error hover:text-error-deep hover:underline">${t("Delete table")}</button> </form> </details>`} </article>`)} </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/tables",
		"params": { restaurant: rid },
		"nextCursor": tablesMeta.next_cursor,
		"prevCursor": tablesMeta.prev_cursor,
		"perPage": tablesMeta.per_page,
		"itemCount": tables.length,
		"ariaLabel": "Table pagination"
	})} </section> ` })}`}` })}`;
}, "/src/pages/dashboard/tables.astro", void 0);
var $$file = "/app/src/pages/dashboard/tables.astro";
var $$url = "/dashboard/tables";
// \0virtual:astro:page:src/pages/dashboard/tables@_@astro
var page = () => tables_exports;
export { page };
