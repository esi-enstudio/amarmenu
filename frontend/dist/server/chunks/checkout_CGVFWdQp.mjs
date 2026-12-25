import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$OrderingPage } from "./OrderingPage_Bhgb3iBs.mjs";
// src/pages/order/[slug]/checkout.astro
var checkout_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Checkout,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Checkout = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Checkout;
	const slug = Astro.params.slug ?? "";
	const error = Astro.url.searchParams.get("error") ?? void 0;
	return renderTemplate`${renderComponent($$result, "OrderingPage", $$OrderingPage, {
		"slug": slug,
		"fulfillmentType": "takeaway",
		"view": "checkout",
		"error": error
	})}`;
}, "/src/pages/order/[slug]/checkout.astro", void 0);
var $$file = "/app/src/pages/order/[slug]/checkout.astro";
var $$url = "/order/[slug]/checkout";
// \0virtual:astro:page:src/pages/order/[slug]/checkout@_@astro
var page = () => checkout_exports;
export { page };
