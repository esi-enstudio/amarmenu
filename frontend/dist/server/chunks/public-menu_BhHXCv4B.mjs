import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
// src/pages/public-menu.astro
var public_menu_exports = /* @__PURE__ */ __exportAll({
	default: () => $$PublicMenu,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$PublicMenu = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$PublicMenu;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const sampleMenu = [{
		eyebrow: "Food Corner · /menu/food-corner",
		title: "Rice & Curry",
		items: [
			["Chicken Biryani", "BDT 180.00"],
			["Beef Tehari", "BDT 160.00"],
			["Vegetable Khichuri", "BDT 90.00"]
		]
	}, {
		eyebrow: "Snacks & Tea",
		title: "Evening menu",
		items: [
			["Singara (2 pcs)", "BDT 30.00"],
			["Samosa (2 pcs)", "BDT 30.00"],
			["Milk Tea", "BDT 20.00"]
		]
	}];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("Public menu")} · AmarMenu`,
		"description": t("See what customers see on your AmarMenu public restaurant menu."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 md:py-24"> <p class="eyebrow text-mute">${t("Public menu")}</p> <h1 class="display-xl mt-4 max-w-3xl text-ink">${t("What customers see.")}</h1> <p class="mt-5 max-w-xl text-base leading-6 text-body"> ${t("Every restaurant gets a clean, mobile-first menu page at its own link. No app, no login.")} </p> <a href="/register" class="mt-8 inline-flex h-11 items-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Get your menu link")} </a> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 md:py-24"> <div class="mx-auto grid max-w-[1200px] gap-4 md:grid-cols-2"> ${sampleMenu.map((group) => renderTemplate`<div class="rounded-lg border border-hairline bg-elevated p-6 shadow-whisper"> <p class="eyebrow text-mute">${t(group.eyebrow)}</p> <h2 class="mt-3 text-2xl font-semibold tracking-[-0.8px] text-ink">${t(group.title)}</h2> <div class="mt-5 space-y-3"> ${group.items.map(([name, price]) => renderTemplate`<div class="flex items-center justify-between gap-4 border-t border-hairline pt-3 first:border-t-0 first:pt-0"> <span class="text-sm font-medium text-ink">${name}</span> <span class="font-mono text-sm text-body">${price}</span> </div>`)} </div> </div>`)} </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 text-center"> <div class="mx-auto max-w-[1200px]"> <h2 class="heading-lg text-ink">${t("Put your menu online today.")}</h2> <p class="mx-auto mt-4 max-w-lg text-base leading-6 text-body"> ${t("Create an account, add your dishes, and share one link with every table.")} </p> <a href="/register" class="mt-6 inline-flex h-11 items-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Register restaurant")} </a> </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/public-menu.astro", void 0);
var $$file = "/app/src/pages/public-menu.astro";
var $$url = "/public-menu";
// \0virtual:astro:page:src/pages/public-menu@_@astro
var page = () => public_menu_exports;
export { page };
