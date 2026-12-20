import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate, w as Fragment } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$SiteNav } from "./SiteNav_Bh1zcwbu.mjs";
import { t as $$SiteFooter } from "./SiteFooter_CkHLQ0s4.mjs";
import { i as publicApiFetch } from "./api_BAf34-OY.mjs";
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
	const { status, body } = await publicApiFetch(`/restaurants/${encodeURIComponent(slug)}/menu`);
	const data = status === 200 ? body.data : null;
	if (!data) Astro.response.status = 404;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": data ? `${data.restaurant.name} · AmarMenu` : "Menu unavailable · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main class="mx-auto max-w-[1000px] px-6 py-12"> ${!data ? renderTemplate`<section class="rounded-lg border border-hairline bg-elevated p-8 shadow-whisper"> <h1 class="heading-lg text-ink">Menu unavailable</h1> <p class="mt-2 text-sm text-body">Please try again later.</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <header class="border-b border-hairline pb-6"> <p class="eyebrow text-mute">AmarMenu</p> <h1 class="heading-lg mt-2 text-ink">${data.restaurant.name}</h1> ${data.restaurant.description && renderTemplate`<p class="mt-2 text-sm text-body">${data.restaurant.description}</p>`} ${(data.restaurant.phone || data.restaurant.address) && renderTemplate`<p class="mt-2 text-sm text-mute"> ${[data.restaurant.phone, data.restaurant.address].filter(Boolean).join(" · ")} </p>`} <a${addAttribute(`/order/${encodeURIComponent(data.restaurant.slug)}`, "href")} class="mt-5 inline-flex h-10 items-center rounded-pill bg-primary px-5 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Start takeaway order
</a> </header> <div class="mt-8 space-y-10"> ${data.categories.length === 0 && renderTemplate`<p class="text-sm text-body">No menu items available yet.</p>`} ${data.categories.map((category) => renderTemplate`<section> <h2 class="text-xl font-semibold tracking-[-0.4px] text-ink">${category.name}</h2> ${category.description && renderTemplate`<p class="mt-1 text-sm text-body">${category.description}</p>`} <ul class="mt-4 grid gap-4 md:grid-cols-2"> ${category.products.map((product) => renderTemplate`<li class="flex gap-4 rounded-md border border-hairline bg-elevated p-4 shadow-whisper"> ${product.image_path && renderTemplate`<img${addAttribute(`/storage/${product.image_path}`, "src")} alt="" width="80" height="80" class="h-20 w-20 shrink-0 rounded-sm object-cover">`} <div class="min-w-0"> <div class="font-medium text-ink">${product.name}</div> ${product.description && renderTemplate`<p class="mt-1 text-sm text-body">${product.description}</p>`} <div class="mt-2 font-mono text-sm font-medium text-ink">${product.currency} ${product.price}</div> </div> </li>`)} </ul> </section>`)} </div> <p class="mt-12 text-center font-mono text-xs text-faint">Powered by AmarMenu</p> ` })}`} </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/menu/[slug].astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/menu/[slug].astro";
var $$url = "/menu/[slug]";
// \0virtual:astro:page:src/pages/menu/[slug]@_@astro
var page = () => _slug__exports;
export { page };
