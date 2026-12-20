import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$SiteNav } from "./SiteNav_Bh1zcwbu.mjs";
import { t as $$SiteFooter } from "./SiteFooter_CkHLQ0s4.mjs";
// src/pages/how-it-works.astro
var how_it_works_exports = /* @__PURE__ */ __exportAll({
	default: () => $$HowItWorks,
	file: () => $$file,
	url: () => $$url
});
var $$HowItWorks = createComponent(($$result, $$props, $$slots) => {
	const steps = [
		{
			n: "01",
			title: "Register your restaurant",
			body: "Create an owner account with your name, phone, and restaurant slug."
		},
		{
			n: "02",
			title: "Build the menu",
			body: "Add categories, items, prices, and photos from the dashboard."
		},
		{
			n: "03",
			title: "Share the link",
			body: "Print it on a QR code or send it on WhatsApp. Customers browse instantly."
		}
	];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": "How it works · AmarMenu",
		"description": "From signup to shared menu in minutes with AmarMenu."
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 md:py-24"> <p class="eyebrow text-mute">How it works</p> <h1 class="display-xl mt-4 max-w-3xl text-ink">From signup to shared menu in minutes.</h1> <p class="mt-5 max-w-xl text-base leading-6 text-body">
Three simple steps. No hardware, no app install, no training needed.
</p> </div> </section> <section class="border-b border-hairline bg-hairline-soft px-6 py-20 md:py-24"> <div class="mx-auto grid max-w-[1200px] items-center gap-10 lg:grid-cols-2"> <ol class="space-y-6"> ${steps.map((s) => renderTemplate`<li class="flex gap-4 rounded-md border border-hairline bg-elevated p-6 shadow-whisper"> <span class="mt-0.5 font-mono text-xs font-medium text-faint">${s.n}</span> <div> <p class="text-base font-semibold tracking-[-0.4px] text-ink">${s.title}</p> <p class="mt-1.5 text-sm text-body">${s.body}</p> </div> </li>`)} </ol> <div class="rounded-md border border-hairline bg-elevated p-4 font-mono text-sm leading-5 text-ink shadow-floating"> <div class="mb-3 flex items-center justify-between border-b border-hairline pb-3"> <span class="flex gap-1.5" aria-hidden="true"> <span class="h-2.5 w-2.5 rounded-full bg-hairline"></span> <span class="h-2.5 w-2.5 rounded-full bg-hairline"></span> <span class="h-2.5 w-2.5 rounded-full bg-hairline"></span> </span> <span class="text-xs text-mute">public-menu.json</span> </div> <pre class="overflow-x-auto whitespace-pre"><code><span class="text-mute">$ curl</span> /api/v1/restaurants/food-corner/menu
${"{"}
  <span class="text-mute">"restaurant"</span>: <span class="text-link">"Food Corner"</span>,
  <span class="text-mute">"currency"</span>: <span class="text-link">"BDT"</span>,
  <span class="text-mute">"categories"</span>: [
    ${"{"} <span class="text-mute">"name"</span>: <span class="text-violet">"Rice &amp; Curry"</span>, <span class="text-mute">"items"</span>: <span class="text-link">12</span> ${"},"}
    ${"{"} <span class="text-mute">"name"</span>: <span class="text-violet">"Snacks"</span>, <span class="text-mute">"items"</span>: <span class="text-link">8</span> ${"}"}
  ]
${"}"}</code></pre> </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 text-center"> <div class="mx-auto max-w-[1200px]"> <h2 class="heading-lg text-ink">Ready to start?</h2> <div class="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"> <a href="/register" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Register restaurant
</a> <a href="/public-menu" class="flex h-11 items-center justify-center rounded-pill border border-hairline bg-elevated px-6 text-base font-medium text-ink transition-colors hover:bg-hairline-soft">
See a sample menu
</a> </div> </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/how-it-works.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/how-it-works.astro";
var $$url = "/how-it-works";
// \0virtual:astro:page:src/pages/how-it-works@_@astro
var page = () => how_it_works_exports;
export { page };
