import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$TableOrdering } from "./TableOrdering_BfnIVymt.mjs";
// src/pages/t/[code].astro
var _code__exports = /* @__PURE__ */ __exportAll({
	default: () => $$Code,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Code = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Code;
	const code = Astro.params.code ?? "";
	return renderTemplate`${renderComponent($$result, "TableOrdering", $$TableOrdering, {
		"code": code,
		"view": "menu"
	})}`;
}, "/src/pages/t/[code].astro", void 0);
var $$file = "/app/src/pages/t/[code].astro";
var $$url = "/t/[code]";
// \0virtual:astro:page:src/pages/t/[code]@_@astro
var page = () => _code__exports;
export { page };
