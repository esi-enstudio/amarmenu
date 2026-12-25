import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$TableOrdering } from "./TableOrdering_BfnIVymt.mjs";
// src/pages/t/[code]/cart.astro
var cart_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Cart,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Cart = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Cart;
	const code = Astro.params.code ?? "";
	return renderTemplate`${renderComponent($$result, "TableOrdering", $$TableOrdering, {
		"code": code,
		"view": "cart"
	})}`;
}, "/src/pages/t/[code]/cart.astro", void 0);
var $$file = "/app/src/pages/t/[code]/cart.astro";
var $$url = "/t/[code]/cart";
// \0virtual:astro:page:src/pages/t/[code]/cart@_@astro
var page = () => cart_exports;
export { page };
