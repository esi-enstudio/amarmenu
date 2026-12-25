import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$TableOrdering } from "./TableOrdering_BfnIVymt.mjs";
// src/pages/t/[code]/checkout.astro
var checkout_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Checkout,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Checkout = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Checkout;
	const code = Astro.params.code ?? "";
	return renderTemplate`${renderComponent($$result, "TableOrdering", $$TableOrdering, {
		"code": code,
		"view": "checkout"
	})}`;
}, "/src/pages/t/[code]/checkout.astro", void 0);
var $$file = "/app/src/pages/t/[code]/checkout.astro";
var $$url = "/t/[code]/checkout";
// \0virtual:astro:page:src/pages/t/[code]/checkout@_@astro
var page = () => checkout_exports;
export { page };
