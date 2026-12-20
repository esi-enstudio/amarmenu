import { Et as InvalidComponentArgs, I as addAttribute, M as maybeRenderHead, N as renderHead, O as renderSlot, P as createRenderInstruction, j as renderTemplate, mt as AstroError } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
// node_modules/@astrojs/runtime/dist/internal/server/astro-component.js
function baseCreateComponent(cb, moduleId, propagation) {
	const name = moduleId?.split("/").pop()?.replace(".astro", "") ?? "";
	const fn = function(result, props, slots) {
		if (arguments.length !== 3 || !result || typeof result !== "object") throw new AstroError({
			...InvalidComponentArgs,
			message: InvalidComponentArgs.message(name)
		});
		return cb(result, props, slots);
	};
	Object.defineProperty(fn, "name", {
		value: name,
		writable: false
	});
	fn.isAstroComponentFactory = true;
	fn.moduleId = moduleId;
	fn.propagation = propagation;
	return fn;
}
function createComponentWithOptions(opts) {
	return baseCreateComponent(opts.factory, opts.moduleId, opts.propagation);
}
function createComponent(arg1, moduleId, propagation) {
	if (typeof arg1 === "function") return baseCreateComponent(arg1, moduleId, propagation);
	else return createComponentWithOptions(arg1);
}
// node_modules/@astrojs/runtime/dist/internal/server/render/script.js
/**
* Relies on the `renderScript: true` compiler option
* @experimental
*/
async function renderScript(result, id) {
	const inlined = result.inlinedScripts.get(id);
	let content = "";
	if (inlined != null) {
		if (inlined) content = `<script type="module">${inlined}<\/script>`;
	} else {
		const resolved = await result.resolve(id);
		content = `<script type="module" src="${result.userAssetsBase ? (result.base === "/" ? "" : result.base) + result.userAssetsBase : ""}${resolved}"><\/script>`;
	}
	return createRenderInstruction({
		type: "script",
		id,
		content
	});
}
// src/layouts/Layout.astro
createAstro("https://astro.build");
var $$Layout = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Layout;
	const { title = "AmarMenu", description = "Multi-restaurant QR menu & ordering SaaS" } = Astro.props;
	return renderTemplate`<html lang="en"> <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><meta name="description"${addAttribute(description, "content")}>${renderHead($$result)}</head> <body class="min-h-screen bg-canvas font-sans text-ink antialiased"> <div id="nav-progress" aria-hidden="true" class="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px] bg-ink opacity-0"></div> ${renderSlot($$result, $$slots["default"])}${renderScript($$result, "/src/layouts/Layout.astro?astro&type=script&index=0&lang.ts")} </body> </html>`;
}, "/src/layouts/Layout.astro", void 0);
// src/components/BrandMark.astro
createAstro("https://astro.build");
var $$BrandMark = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$BrandMark;
	const { class: className = "" } = Astro.props;
	return renderTemplate`${maybeRenderHead($$result)}<svg viewBox="0 0 16 16" aria-hidden="true"${addAttribute(`h-4 w-4 fill-current ${className}`, "class")}> <path d="M8 1.2 15 14H1L8 1.2Z"></path> </svg>`;
}, "/src/components/BrandMark.astro", void 0);
export { createComponent as i, $$Layout as n, renderScript as r, $$BrandMark as t };
