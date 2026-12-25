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
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { i as buttonSmallDangerClass, l as formatMoney, o as buttonSmallSecondaryClass, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/products.astro
var products_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Products,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Products = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Products;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error");
	const search = (Astro.url.searchParams.get("q") || "").trim();
	const categoryFilter = Astro.url.searchParams.get("menu_category_id") || "";
	const cursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	let products = [];
	let productsMeta = parseCursorMeta(null, 10);
	let categories = [];
	let loadError = null;
	if (selected) {
		const params = new URLSearchParams({ per_page: "10" });
		if (cursor) params.set("cursor", cursor);
		if (search) params.set("q", search);
		if (categoryFilter) params.set("menu_category_id", categoryFilter);
		const [productsRes, categoriesRes] = await Promise.all([apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-products?${params.toString()}`), apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-categories?per_page=100`)]);
		if (productsRes.status >= 200 && productsRes.status < 300) {
			products = productsRes.body.data ?? [];
			productsMeta = parseCursorMeta(productsRes.body.meta, 10);
		} else loadError = productsRes.body.errors?.[0]?.message || t("Could not load products.");
		if (categoriesRes.status >= 200 && categoriesRes.status < 300) categories = categoriesRes.body.data ?? [];
	}
	const categoryName = new Map(categories.map((c) => [c.id, c.name]));
	const restaurantQuery = requested ? `?restaurant=${encodeURIComponent(requested)}` : "";
	const addHref = `/dashboard/products/new${restaurantQuery}`;
	const categoriesHref = `/dashboard/categories${restaurantQuery}`;
	const hasFilters = Boolean(search || categoryFilter);
	const searchClass = "min-w-[200px] flex-1 rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	const selectClass = "rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Menu & Products")} · AmarMenu`,
		"active": "products",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Menu & Products")}`,
		"title": t("Menu & Products"),
		"description": t("Create and manage the items customers can order.")
	}, { "default": ($$result) => renderTemplate`${selected && renderTemplate`${maybeRenderHead($$result)}<a${addAttribute(categoriesHref, "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Categories")}</a>`}${selected && renderTemplate`<a${addAttribute(addHref, "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("＋ Add product")}</a>`}` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to manage a menu.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`} <form method="get" action="/dashboard/products" class="mt-6 flex flex-wrap items-center gap-2"> <input type="hidden" name="restaurant"${addAttribute(rid, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Search products..."),
		"labelClass": "sr-only",
		"class": "min-w-[200px] flex-1"
	}, { "default": ($$result) => renderTemplate` <input name="q" type="search"${addAttribute(search, "value")}${addAttribute(t("Search products..."), "placeholder")}${addAttribute(`w-full ${searchClass}`, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Filter by category"),
		"labelClass": "sr-only",
		"class": "inline-flex"
	}, { "default": ($$result) => renderTemplate` <select name="menu_category_id"${addAttribute(selectClass, "class")}> <option value="">${t("All categories")}</option> ${categories.map((category) => renderTemplate`<option${addAttribute(category.id, "value")}${addAttribute(category.id === categoryFilter, "selected")}>${category.name}</option>`)} </select> ` })} <button type="submit"${addAttribute(`${buttonSecondaryClass} cursor-pointer`, "class")}>${t("Apply")}</button> </form> <div class="mt-4 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[940px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Product")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Category")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Price")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Avg. rating")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Availability")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Order")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Action")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${products.length === 0 && !loadError && renderTemplate`<tr> <td class="px-4 py-8 text-center text-sm text-mute" colspan="7"> ${hasFilters ? t("No products match these filters.") : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate`${t("No products yet.")} <a class="font-medium text-link hover:underline"${addAttribute(addHref, "href")}>${t("Add your first product")}</a>.` })}`} </td> </tr>`} ${products.map((product) => {
		const imagePath = product.image_path ?? product.images?.find((image) => image.is_primary)?.image_path ?? product.images?.[0]?.image_path;
		return renderTemplate`<tr> <td class="px-4 py-3"> <div class="flex items-center gap-3"> ${imagePath ? renderTemplate`<img${addAttribute(`/storage/${imagePath}`, "src")} alt="" width="40" height="40" class="h-10 w-10 shrink-0 rounded-sm border border-hairline object-cover">` : renderTemplate`<span class="grid h-10 w-10 shrink-0 place-items-center rounded-sm border border-hairline bg-canvas font-mono text-xs text-mute"> ${product.name.slice(0, 1).toUpperCase()} </span>`} <div class="min-w-0"> <div class="flex flex-wrap items-center gap-2"> <span class="font-medium text-ink">${product.name}</span> ${product.is_variable && renderTemplate`<span class="rounded-sm border border-hairline bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-body"> ${t("Variable product")} </span>`} </div> ${product.description && renderTemplate`<div class="mt-0.5 max-w-xs truncate text-xs text-mute">${product.description}</div>`} </div> </div> </td> <td class="px-4 py-3 text-body">${categoryName.get(product.menu_category_id) ?? "—"}</td> <td class="px-4 py-3 font-mono text-ink"> ${product.is_variable && renderTemplate`<span class="mr-1 text-xs text-mute">${t("From")}</span>`} ${formatMoney(product.price, product.currency)} </td> <td class="px-4 py-3"> ${product.rating_average != null && (product.rating_count ?? 0) > 0 ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <span class="inline-flex items-baseline gap-1 font-mono text-ink"> <span aria-hidden="true" class="text-[11px] text-warning">★</span> <span>${Number(product.rating_average).toFixed(1)}</span> <span class="text-xs text-mute">(${product.rating_count})</span> </span> <button type="button" class="mt-1 block text-xs font-medium text-link hover:underline" data-review-open${addAttribute(product.id, "data-product-id")}${addAttribute(product.name, "data-product-name")}${addAttribute(t("View reviews for {name}").replace("{name}", product.name), "aria-label")} aria-haspopup="dialog" aria-controls="product-reviews-dialog"> ${t("View")} </button> ` })}` : renderTemplate`<span class="text-mute">—</span>`} </td> <td class="px-4 py-3"> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": product.is_available ? "Available" : "Unavailable" })} </td> <td class="px-4 py-3 font-mono text-body">${product.sort_order}</td> <td class="px-4 py-3"> <div class="flex items-center gap-2"> <a${addAttribute(`/dashboard/products/${encodeURIComponent(product.id)}${restaurantQuery}`, "href")}${addAttribute(buttonSmallSecondaryClass, "class")}> ${t("Edit")} </a> <form method="post" action="/api/menu/action"${addAttribute(t("Delete product"), "data-confirm-title")}${addAttribute(t("Delete {name}? This action cannot be undone.").replace("{name}", product.name), "data-confirm")}${addAttribute(t("Delete"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="delete_product"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(product.id, "value")}> <button type="submit"${addAttribute(buttonSmallDangerClass, "class")}>${t("Delete")}</button> </form> </div> </td> </tr>`;
	})} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/products",
		"params": {
			restaurant: rid,
			q: search,
			menu_category_id: categoryFilter
		},
		"nextCursor": productsMeta.next_cursor,
		"prevCursor": productsMeta.prev_cursor,
		"perPage": productsMeta.per_page,
		"itemCount": products.length,
		"ariaLabel": "Products pagination"
	})} ` })}`}` })} <dialog id="product-reviews-dialog" aria-labelledby="product-reviews-title" aria-describedby="product-reviews-product-name"${addAttribute(rid, "data-restaurant-id")} class="fixed inset-0 m-auto max-h-[85dvh] w-[min(92vw,760px)] overflow-y-auto rounded-lg border border-hairline bg-elevated p-5 text-ink shadow-floating backdrop:bg-black/40 md:p-6"> <header class="flex items-start justify-between gap-4 border-b border-hairline pb-4"> <div> <h2 id="product-reviews-title" class="text-lg font-semibold tracking-[-0.3px] text-ink">${t("Product reviews")}</h2> <p id="product-reviews-product-name" data-review-product-name class="mt-1 text-sm text-body"></p> </div> <button type="button" data-review-close${addAttribute(buttonSmallSecondaryClass, "class")}>${t("Close")}</button> </header> <p data-review-status class="mt-4 text-sm text-mute" role="status" aria-live="polite"></p> <ul data-review-list class="mt-3 space-y-3"></ul> <nav data-review-pagination class="mt-4 flex gap-2"${addAttribute(t("Review pages"), "aria-label")}></nav> </dialog> ${renderScript($$result, "/src/pages/dashboard/products.astro?astro&type=script&index=0&lang.ts")} <div id="review-labels" hidden${addAttribute(t("Loading reviews..."), "data-loading")}${addAttribute(t("Could not load product reviews."), "data-load-error")}${addAttribute(t("Anonymous guest"), "data-anonymous-guest")}${addAttribute(t("No written comment."), "data-no-comment")}${addAttribute(t("No reviews yet"), "data-no-reviews")}${addAttribute(t("Rating"), "data-rating")}${addAttribute(t("Previous"), "data-previous")}${addAttribute(t("Next"), "data-next")}></div>`;
}, "/src/pages/dashboard/products.astro", void 0);
var $$file = "/app/src/pages/dashboard/products.astro";
var $$url = "/dashboard/products";
// \0virtual:astro:page:src/pages/dashboard/products@_@astro
var page = () => products_exports;
export { page };
