import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout, t as $$BrandMark } from "./BrandMark_D3I01R5A.mjs";
// src/pages/404.astro
var _404_exports = /* @__PURE__ */ __exportAll({
	default: () => $$404,
	file: () => $$file,
	url: () => $$url
});
var $$404 = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Page not found · AmarMenu" }, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<main class="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center"> <a href="/" class="inline-flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <p class="eyebrow mt-8 text-mute">404</p> <h1 class="heading-lg mt-2 text-ink">Page not found</h1> <p class="mt-3 text-sm text-body">The page you are looking for does not exist or was moved.</p> <a href="/" class="mt-8 flex h-10 items-center rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Go home
</a> </main> ` })}`;
}, "/src/pages/404.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/404.astro";
var $$url = "/404";
// \0virtual:astro:page:src/pages/404@_@astro
var page = () => _404_exports;
export { page };
