import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
import { i as publicApiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/menu/[slug].astro
var _slug__exports = /* @__PURE__ */ __exportAll({
	default: () => $$Slug,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Slug = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Slug;
	const slug = Astro.params.slug ?? "";
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const productImagePaths = (product) => product.images?.map((image) => image.image_path) ?? (product.image_path ? [product.image_path] : []);
	const { status, body } = await publicApiFetch(`/restaurants/${encodeURIComponent(slug)}/menu`);
	const data = status === 200 ? body.data : null;
	if (!data) Astro.response.status = 404;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": data ? `${data.restaurant.name} · AmarMenu` : `${t("Menu unavailable")} · AmarMenu`,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main class="mx-auto max-w-[1000px] px-6 py-12"> ${!data ? renderTemplate`<section class="rounded-lg border border-hairline bg-elevated p-8 shadow-whisper"> <h1 class="heading-lg text-ink">${t("Menu unavailable")}</h1> <p class="mt-2 text-sm text-body">${t("Please try again later.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <header class="border-b border-hairline pb-6"> ${data.restaurant.cover_path && renderTemplate`<img${addAttribute(`/storage/${data.restaurant.cover_path}`, "src")}${addAttribute(t("Restaurant banner"), "alt")} width="1000" height="240" class="mb-6 h-48 w-full rounded-lg border border-hairline object-cover">`} <div class="flex items-center gap-4"> ${data.restaurant.logo_path && renderTemplate`<img${addAttribute(`/storage/${data.restaurant.logo_path}`, "src")}${addAttribute(t("Restaurant logo"), "alt")} width="72" height="72" class="h-[72px] w-[72px] shrink-0 rounded-lg border border-hairline bg-elevated object-cover">`} <div class="min-w-0"> <p class="eyebrow text-mute">AmarMenu</p> <h1 class="heading-lg mt-2 text-ink">${data.restaurant.name}</h1> ${data.restaurant.description && renderTemplate`<p class="mt-2 text-sm text-body">${data.restaurant.description}</p>`} ${(data.restaurant.phone || data.restaurant.address) && renderTemplate`<p class="mt-2 text-sm text-mute"> ${[data.restaurant.phone, data.restaurant.address].filter(Boolean).join(" · ")} </p>`} </div> </div> <a${addAttribute(`/order/${encodeURIComponent(data.restaurant.slug)}`, "href")} class="mt-5 inline-flex h-10 items-center rounded-pill bg-primary px-5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Start takeaway order")} </a> </header> <div class="mt-8 space-y-10"> ${data.categories.length === 0 && renderTemplate`<p class="text-sm text-body">${t("No menu items available yet.")}</p>`} ${data.categories.map((category) => renderTemplate`<section> <h2 class="text-xl font-semibold tracking-[-0.4px] text-ink">${category.name}</h2> ${category.description && renderTemplate`<p class="mt-1 text-sm text-body">${category.description}</p>`} <ul class="mt-4 grid gap-4 md:grid-cols-2"> ${category.products.map((product) => renderTemplate`<li class="flex gap-4 rounded-md border border-hairline bg-elevated p-4 shadow-whisper"> ${productImagePaths(product).length === 1 && renderTemplate`<img${addAttribute(`/storage/${productImagePaths(product)[0]}`, "src")}${addAttribute(product.name, "alt")} width="80" height="80" class="h-20 w-20 shrink-0 rounded-sm object-cover">`} ${productImagePaths(product).length > 1 && renderTemplate`<div class="grid h-20 w-20 shrink-0 grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-sm"> ${productImagePaths(product).slice(0, 4).map((imagePath, index) => renderTemplate`<div class="relative overflow-hidden"> <img${addAttribute(`/storage/${imagePath}`, "src")}${addAttribute(product.name, "alt")} class="h-full w-full object-cover"> ${index === 3 && productImagePaths(product).length > 4 && renderTemplate`<span aria-hidden="true" class="absolute inset-0 flex items-center justify-center bg-black/55 text-xs font-semibold text-white">
+${productImagePaths(product).length - 3} </span>`} </div>`)} </div>`} <div class="min-w-0"> <div class="font-medium text-ink">${product.name}</div> ${product.description && renderTemplate`<p class="mt-1 text-sm text-body">${product.description}</p>`} <div class="mt-2 font-mono text-sm font-medium text-ink">${product.currency} ${product.price}</div> </div> </li>`)} </ul> </section>`)} </div> <p class="mt-12 text-center font-mono text-xs text-faint">${t("Powered by AmarMenu")}</p> ` })}`} </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/menu/[slug].astro", void 0);
var $$file = "/app/src/pages/menu/[slug].astro";
var $$url = "/menu/[slug]";
// \0virtual:astro:page:src/pages/menu/[slug]@_@astro
var page = () => _slug__exports;
export { page };
