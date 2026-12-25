import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$ProductForm } from "./ProductForm_CYdlSeJO.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { t as consumeFormState } from "./form-state_B-GDLPS_.mjs";
import { r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { r as planFeatureEnabled } from "./plan-features_4El-65DB.mjs";
// src/pages/dashboard/products/[id].astro
var _id__exports = /* @__PURE__ */ __exportAll({
	default: () => $$Id,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Id = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Id;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const productId = Astro.params.id ?? "";
	const error = Astro.url.searchParams.get("error") ?? void 0;
	const errorField = Astro.url.searchParams.get("error_field") ?? void 0;
	const oldValues = error && selected ? await consumeFormState(Astro.session, `menu_product:${rid}:${productId}`) : {};
	const restaurantQuery = requested ? `?restaurant=${encodeURIComponent(requested)}` : "";
	const listHref = `/dashboard/products${restaurantQuery}`;
	const selfHref = `/dashboard/products/${encodeURIComponent(productId)}${restaurantQuery}`;
	let categories = [];
	let product = null;
	let maxImagesPerProduct = 1;
	let allowVariableProducts = true;
	let allowProductGallery = true;
	let subscriptionError = null;
	let loadError = null;
	if (selected) {
		const [categoriesRes, productsRes, subscriptionRes] = await Promise.all([
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-categories?per_page=100`),
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/menu-products/${encodeURIComponent(productId)}`),
			apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/subscription`)
		]);
		if (categoriesRes.status >= 200 && categoriesRes.status < 300) categories = categoriesRes.body.data ?? [];
		if (productsRes.status >= 200 && productsRes.status < 300 && productsRes.body.data) product = productsRes.body.data;
		else {
			loadError = productsRes.status === 404 ? t("Product not found.") : productsRes.body.errors?.[0]?.message || t("Could not load products.");
			if (productsRes.status === 404) Astro.response.status = 404;
		}
		if (subscriptionRes.status >= 200 && subscriptionRes.status < 300 && subscriptionRes.body.data) {
			const plan = subscriptionRes.body.data.plan;
			maxImagesPerProduct = plan?.max_images_per_product ?? 1;
			allowVariableProducts = planFeatureEnabled(plan?.feature_flags, "variable_products");
			allowProductGallery = planFeatureEnabled(plan?.feature_flags, "product_gallery");
		} else subscriptionError = subscriptionRes.body.errors?.[0]?.message || t("Could not load subscription details.");
	}
	const canManageVariableProducts = allowVariableProducts || product?.is_variable === true;
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": product ? `${t("Edit")} ${product.name} · AmarMenu` : `${t("Edit product")} · AmarMenu`,
		"active": "products",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Menu & Products")}`,
		"title": product ? `${t("Edit")} ${product.name}` : t("Edit product"),
		"description": t("Update product details, availability and image.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a${addAttribute(listHref, "href")}${addAttribute(buttonSecondaryClass, "class")}>${t("← Back to products")}</a> ` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to edit products.")}</p> </section>` : loadError ? renderTemplate`<p class="mt-6 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>` : product ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${subscriptionError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${subscriptionError}</p>`} <div class="mt-6 w-full"> ${renderComponent($$result, "ProductForm", $$ProductForm, {
		"restaurantId": rid,
		"categories": categories,
		"maxImagesPerProduct": maxImagesPerProduct,
		"allowVariableProducts": canManageVariableProducts,
		"allowProductGallery": allowProductGallery,
		"product": product,
		"backTo": selfHref,
		"cancelHref": listHref,
		"error": error,
		"errorField": errorField,
		"oldValues": oldValues
	})} </div> ` })}` : null}` })}`;
}, "/src/pages/dashboard/products/[id].astro", void 0);
var $$file = "/app/src/pages/dashboard/products/[id].astro";
var $$url = "/dashboard/products/[id]";
// \0virtual:astro:page:src/pages/dashboard/products/[id]@_@astro
var page = () => _id__exports;
export { page };
