import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import { i as createComponent } from "./BrandMark_D3I01R5A.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { t as $$OrderingPage } from "./OrderingPage_D_Mwz9hu.mjs";
// src/pages/order/[slug].astro
var _slug__exports = /* @__PURE__ */ __exportAll({
	default: () => $$Slug,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Slug = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Slug;
	const slug = Astro.params.slug ?? "";
	const error = Astro.url.searchParams.get("error") ?? void 0;
	return renderTemplate`${renderComponent($$result, "OrderingPage", $$OrderingPage, {
		"slug": slug,
		"fulfillmentType": "takeaway",
		"error": error
	})}`;
}, "/src/pages/order/[slug].astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/order/[slug].astro";
var $$url = "/order/[slug]";
// \0virtual:astro:page:src/pages/order/[slug]@_@astro
var page = () => _slug__exports;
export { page };
