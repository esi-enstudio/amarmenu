import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$SiteNav } from "./SiteNav_Bh1zcwbu.mjs";
import { t as $$SiteFooter } from "./SiteFooter_CkHLQ0s4.mjs";
// src/pages/index.astro
var pages_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => ""
});
var $$Index = createComponent(($$result, $$props, $$slots) => {
	const restaurants = [
		"Dhaka Bistro",
		"Chattogram Grill",
		"Sylhet Tea House",
		"Khulna Kitchen",
		"Rajshahi Rice Co."
	];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-0 opacity-70"></div> <div class="relative mx-auto flex max-w-[1200px] flex-col items-center px-6 pb-24 pt-20 text-center md:pb-32 md:pt-28"> <p class="eyebrow text-body">QR menu &amp; ordering · Bangladesh</p> <h1 class="display-xl mt-5 max-w-3xl text-ink">Your restaurant menu, one link away.</h1> <p class="mt-6 max-w-xl text-base leading-6 text-body">
AmarMenu gives every restaurant a fast public menu and a simple dashboard to manage categories, products, images, and prices in BDT.
</p> <div class="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center"> <a href="/register" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Start with your restaurant
</a> <a href="/login" class="flex h-11 items-center justify-center rounded-pill border border-hairline bg-elevated px-6 text-base font-medium text-ink transition-colors hover:bg-hairline-soft">
Log In
</a> </div> <p class="mt-5 text-xs text-mute">Phase 2 · Menu management · Free to try</p> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-8"> <div class="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-10 gap-y-3 text-sm text-mute md:justify-between"> <span class="eyebrow text-faint">Built for</span> ${restaurants.map((name) => renderTemplate`<span class="font-medium text-mute">${name}</span>`)} </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 md:py-28"> <div class="mx-auto max-w-[1200px]"> <p class="eyebrow text-mute">Explore</p> <h2 class="heading-lg mt-3 max-w-2xl text-ink">Simple tools for your restaurant menu.</h2> <div class="mt-10 grid gap-4 md:grid-cols-3"> <a href="/features" class="group rounded-md border border-hairline bg-elevated p-6 shadow-whisper transition-colors hover:bg-hairline-soft"> <p class="font-mono text-xs font-medium text-faint">01</p> <h3 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">Features</h3> <p class="mt-2 text-sm leading-5 text-body">Menu management, public links, tenant isolation, and more.</p> <span class="mt-4 inline-block text-sm font-medium text-link group-hover:text-link-deep">View features →</span> </a> <a href="/how-it-works" class="group rounded-md border border-hairline bg-elevated p-6 shadow-whisper transition-colors hover:bg-hairline-soft"> <p class="font-mono text-xs font-medium text-faint">02</p> <h3 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">How it works</h3> <p class="mt-2 text-sm leading-5 text-body">Register, build the menu, and share the link in minutes.</p> <span class="mt-4 inline-block text-sm font-medium text-link group-hover:text-link-deep">See steps →</span> </a> <a href="/public-menu" class="group rounded-md border border-hairline bg-elevated p-6 shadow-whisper transition-colors hover:bg-hairline-soft"> <p class="font-mono text-xs font-medium text-faint">03</p> <h3 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">Public menu</h3> <p class="mt-2 text-sm leading-5 text-body">See what customers see on your menu page.</p> <span class="mt-4 inline-block text-sm font-medium text-link group-hover:text-link-deep">View sample →</span> </a> </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-24 text-center"> <div class="mx-auto max-w-[1200px]"> <p class="eyebrow text-mute">Get started</p> <h2 class="display-xl mt-4 text-ink">Put your menu online today.</h2> <p class="mx-auto mt-5 max-w-lg text-base leading-6 text-body">
Create an account, add your dishes, and share one link with every table.
</p> <div class="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"> <a href="/register" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Register restaurant
</a> <a href="/login" class="flex h-11 items-center justify-center rounded-pill border border-hairline bg-elevated px-6 text-base font-medium text-ink transition-colors hover:bg-hairline-soft">
Log In
</a> </div> </div> </section> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/index.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/index.astro";
// \0virtual:astro:page:src/pages/index@_@astro
var page = () => pages_exports;
export { page };
