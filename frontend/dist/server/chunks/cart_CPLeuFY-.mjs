import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$OrderingPage } from "./OrderingPage_Bhgb3iBs.mjs";
// src/pages/order/[slug]/cart.astro
var cart_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Cart,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Cart = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Cart;
	const slug = Astro.params.slug ?? "";
	const error = Astro.url.searchParams.get("error") ?? void 0;
	return renderTemplate`${renderComponent($$result, "OrderingPage", $$OrderingPage, {
		"slug": slug,
		"fulfillmentType": "takeaway",
		"view": "cart",
		"error": error
	})}`;
}, "/src/pages/order/[slug]/cart.astro", void 0);
var $$file = "/app/src/pages/order/[slug]/cart.astro";
var $$url = "/order/[slug]/cart";
// \0virtual:astro:page:src/pages/order/[slug]/cart@_@astro
var page = () => cart_exports;
export { page };
