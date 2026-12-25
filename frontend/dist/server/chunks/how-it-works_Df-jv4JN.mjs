import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
// src/pages/how-it-works.astro
var how_it_works_exports = /* @__PURE__ */ __exportAll({
	default: () => $$HowItWorks,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$HowItWorks = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$HowItWorks;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const steps = [
		{
			n: "01",
			title: "Register your restaurant",
			body: "Create an owner account and set up your restaurant profile."
		},
		{
			n: "02",
			title: "Build the menu",
			body: "Add categories, items, prices, and photos from the dashboard."
		},
		{
			n: "03",
			title: "Share a table QR",
			body: "Print a table QR code or share your public menu link with guests."
		}
	];
	const customerSteps = [
		{
			n: "01",
			title: "Scan",
			body: "The guest scans the QR code at their table."
		},
		{
			n: "02",
			title: "Browse",
			body: "The mobile menu shows dishes and current prices."
		},
		{
			n: "03",
			title: "Add to cart",
			body: "The guest chooses dishes and quantities."
		},
		{
			n: "04",
			title: "Place order",
			body: "The order is sent to the restaurant."
		}
	];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("How it works")} · AmarMenu`,
		"description": t("From signup to shared menu in minutes with AmarMenu."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 md:py-24"> <p class="eyebrow text-mute">${t("How it works")}</p> <h1 class="display-xl mt-4 max-w-3xl text-ink">${t("From signup to shared menu in minutes.")}</h1> <p class="mt-5 max-w-xl text-base leading-6 text-body"> ${t("Set up the owner side, then give guests a direct path from a table QR to an order.")} </p> </div> </section> <section class="border-b border-hairline bg-hairline-soft px-6 py-20 md:py-24"> <div class="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-2"> <div> <p class="eyebrow text-mute">${t("For restaurant owners")}</p> <h2 class="heading-lg mt-3 text-ink">${t("Set up once. Keep your menu in your hands.")}</h2> <ol class="mt-7 space-y-3"> ${steps.map((step) => renderTemplate`<li class="flex gap-4 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <span class="mt-0.5 font-mono text-xs font-medium text-faint">${step.n}</span> <div> <p class="text-base font-semibold tracking-[-0.4px] text-ink">${t(step.title)}</p> <p class="mt-1.5 text-sm leading-5 text-body">${t(step.body)}</p> </div> </li>`)} </ol> </div> <div> <p class="eyebrow text-mute">${t("For your guests")}</p> <h2 class="heading-lg mt-3 text-ink">${t("A clear route from QR scan to order.")}</h2> <ol class="mt-7 grid gap-3 sm:grid-cols-2"${addAttribute(t("Customer QR ordering flow"), "aria-label")}> ${customerSteps.map((step) => renderTemplate`<li class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <span class="font-mono text-xs font-medium text-faint">${step.n}</span> <h3 class="mt-4 text-base font-semibold text-ink">${t(step.title)}</h3> <p class="mt-2 text-sm leading-5 text-body">${t(step.body)}</p> </li>`)} </ol> <a href="/public-menu" class="mt-5 inline-flex items-center gap-2 text-sm font-medium text-link hover:text-link-deep"> ${t("See a sample menu")} <span aria-hidden="true">→</span> </a> </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 text-center"> <div class="mx-auto max-w-[1200px]"> <h2 class="heading-lg text-ink">${t("Ready to start?")}</h2> <div class="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"> <a href="/register" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Register restaurant")} </a> <a href="/public-menu" class="flex h-11 items-center justify-center rounded-pill border border-hairline bg-elevated px-6 text-base font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("See a sample menu")} </a> </div> </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/how-it-works.astro", void 0);
var $$file = "/app/src/pages/how-it-works.astro";
var $$url = "/how-it-works";
// \0virtual:astro:page:src/pages/how-it-works@_@astro
var page = () => how_it_works_exports;
export { page };
