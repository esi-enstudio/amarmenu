import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/categories.astro
var categories_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Categories,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Categories = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Categories;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error");
	const restaurantQuery = requested ? `?restaurant=${encodeURIComponent(requested)}` : "";
	const cursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	let categories = [];
	let categoriesMeta = parseCursorMeta(null, 10);
	let categorySummary = {
		category_count: 0,
		max_sort_order: 0
	};
	let productCounts = {};
	let loadError = null;
	if (selected) {
		const params = new URLSearchParams({ per_page: "10" });
		if (cursor) params.set("cursor", cursor);
		const [categoriesRes, summaryRes, productsRes] = await Promise.all([
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-categories?${params.toString()}`),
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-categories/summary`),
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-products/summary`)
		]);
		if (categoriesRes.status >= 200 && categoriesRes.status < 300) {
			categories = categoriesRes.body.data ?? [];
			categoriesMeta = parseCursorMeta(categoriesRes.body.meta, 10);
		} else loadError = categoriesRes.body.errors?.[0]?.message || t("Could not load categories.");
		if (summaryRes.status >= 200 && summaryRes.status < 300) categorySummary = summaryRes.body.data ?? categorySummary;
		else if (!loadError) loadError = summaryRes.body.errors?.[0]?.message || t("Could not load categories.");
		if (productsRes.status >= 200 && productsRes.status < 300) productCounts = productsRes.body.data?.category_counts ?? {};
		else loadError = productsRes.body.errors?.[0]?.message || t("Could not load products.");
	}
	const canManage = selected?.role === "owner" || selected?.role === "manager";
	const categoriesList = categories;
	const nextSortOrder = categorySummary.max_sort_order + 1;
	const productsHref = `/dashboard/products${restaurantQuery}`;
	const addProductHref = `/dashboard/products/new${restaurantQuery}`;
	const backParams = new URLSearchParams();
	if (requested) backParams.set("restaurant", requested);
	if (cursor) backParams.set("cursor", cursor);
	const backTo = `/dashboard/categories${backParams.toString() ? `?${backParams.toString()}` : ""}`;
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Categories")} · AmarMenu`,
		"active": "categories",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Categories")}`,
		"title": t("Categories"),
		"description": t("Organize your menu into clear sections.")
	}, { "default": ($$result) => renderTemplate`${selected && renderTemplate`${maybeRenderHead($$result)}<a${addAttribute(productsHref, "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Menu & products")}</a>`}${selected && canManage && renderTemplate`<a${addAttribute(addProductHref, "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("＋ Add product")}</a>`}` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to manage categories.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`} ${canManage && renderTemplate`<section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Add category")}</h2> <form method="post" action="/api/menu/action" class="mt-4 grid gap-3 md:grid-cols-4"> <input type="hidden" name="intent" value="create_category"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Name"),
		"required": true,
		"class": "block text-sm md:col-span-2"
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(t("e.g. Burgers"), "placeholder")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Description (optional)"),
		"class": "block text-sm md:col-span-2"
	}, { "default": ($$result) => renderTemplate` <input name="description"${addAttribute(t("Short description"), "placeholder")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Display order") }, { "default": ($$result) => renderTemplate` <input name="sort_order" type="number" min="0"${addAttribute(nextSortOrder, "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Active"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2 pt-6 text-sm text-body"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="is_active" checked> ` })} <div class="flex justify-end md:col-span-4"> <button${addAttribute(["inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "w-full md:w-auto"], "class:list")}>${t("Add category")}</button> </div> </form> </section>`} <section class="mt-6"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Menu sections")}</h2> <span class="font-mono text-xs text-mute">${categorySummary.category_count} ${t("categories")}</span> </div> <div class="mt-3 grid gap-4 md:grid-cols-2"> ${categoriesList.length === 0 && !loadError && renderTemplate`<p class="text-sm text-body"> ${t("No categories yet.")} ${canManage ? t("Add your first category above.") : ""} </p>`} ${categoriesList.map((category) => renderTemplate`<article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <div class="flex items-start justify-between gap-3"> <div class="min-w-0"> <h3 class="font-medium text-ink">${category.name}</h3> <p class="mt-1 text-sm text-body">${category.description || t("No description")}</p> <p class="mt-2 font-mono text-xs text-mute"> ${productCounts[category.id] ?? 0} ${t("products")} · ${t("order")} #${category.sort_order} </p> </div> ${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": category.is_active ? "Active" : "Inactive",
		"tone": category.is_active ? "positive" : "warning"
	})} </div> ${canManage && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <details class="mt-4 border-t border-hairline pt-3"> <summary class="cursor-pointer text-sm font-medium text-link hover:text-link-deep">${t("Edit category")}</summary> <form method="post" action="/api/menu/action" class="mt-3 space-y-3"> <input type="hidden" name="intent" value="update_category"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(category.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Name"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(category.name, "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Description") }, { "default": ($$result) => renderTemplate` <input name="description"${addAttribute(category.description ?? "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} <div class="flex flex-wrap items-end gap-3"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Order"),
		"class": "block w-32 text-sm"
	}, { "default": ($$result) => renderTemplate` <input name="sort_order" type="number" min="0"${addAttribute(category.sort_order, "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Active"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2 pb-2 text-sm text-body"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="is_active"${addAttribute(category.is_active, "checked")}> ` })} <button${addAttribute("inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Save")}</button> </div> </form> </details> <form method="post" action="/api/menu/action" class="mt-3 border-t border-hairline pt-3"${addAttribute(t("Delete category"), "data-confirm-title")}${addAttribute(`${t("Delete")} ${category.name}? ${t("This action cannot be undone.")}`, "data-confirm")}${addAttribute(t("Delete"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="delete_category"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(category.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> <button class="text-xs font-medium text-error hover:text-error-deep hover:underline">${t("Delete category")}</button> </form> ` })}`} </article>`)} </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/categories",
		"params": { restaurant: rid },
		"nextCursor": categoriesMeta.next_cursor,
		"prevCursor": categoriesMeta.prev_cursor,
		"perPage": categoriesMeta.per_page,
		"itemCount": categoriesList.length,
		"ariaLabel": "Categories pagination"
	})} </section> ` })}`}` })}`;
}, "/src/pages/dashboard/categories.astro", void 0);
var $$file = "/app/src/pages/dashboard/categories.astro";
var $$url = "/dashboard/categories";
// \0virtual:astro:page:src/pages/dashboard/categories@_@astro
var page = () => categories_exports;
export { page };
