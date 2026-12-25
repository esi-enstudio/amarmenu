import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
// src/pages/dashboard/menu.astro
var menu_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Menu,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Menu = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Menu;
	const query = Astro.url.search;
	return Astro.redirect(`/dashboard/products${query}`, 301);
}, "/src/pages/dashboard/menu.astro", void 0);
var $$file = "/app/src/pages/dashboard/menu.astro";
var $$url = "/dashboard/menu";
// \0virtual:astro:page:src/pages/dashboard/menu@_@astro
var page = () => menu_exports;
export { page };
