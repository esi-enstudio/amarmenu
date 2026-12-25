import { F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
// src/components/Notice.astro
createAstro("https://astro.build");
var $$Notice = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Notice;
	const { message, tone = "success", class: className = "mt-4" } = Astro.props;
	const toneClass = tone === "error" ? "border-error/20 bg-error/5 text-error" : "border-success/20 bg-success-soft/40 text-success-deep";
	return renderTemplate`${message && renderTemplate`${maybeRenderHead($$result)}<p${addAttribute([
		"rounded-sm border px-3 py-2 text-sm",
		toneClass,
		className
	], "class:list")}${addAttribute(tone === "error" ? "alert" : "status", "role")}> ${message} </p>`}`;
}, "/src/components/Notice.astro", void 0);
export { $$Notice as t };
