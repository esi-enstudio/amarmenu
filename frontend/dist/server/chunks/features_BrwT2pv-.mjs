import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
// src/pages/features.astro
var features_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Features,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Features = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Features;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const features = [
		{
			index: "01",
			title: "Menu management",
			body: "Create categories and products, upload dish images, set prices in BDT, and control sort order."
		},
		{
			index: "02",
			title: "Public menu by slug",
			body: "Share a clean link like /menu/food-corner. Customers open it in any browser — no app needed."
		},
		{
			index: "03",
			title: "Tenant isolation",
			body: "Each restaurant has its own members, roles, and permissions. Data stays separate by design."
		},
		{
			index: "04",
			title: "Mobile-first menu",
			body: "Hairline cards and clear type keep item names and prices readable on small screens."
		},
		{
			index: "05",
			title: "Platform admin",
			body: "Super admins can review restaurant accounts and manage approvals from one place."
		},
		{
			index: "06",
			title: "Bangladesh-first",
			body: "Built for local restaurants. BDT pricing, phone-first signup, and simple workflows."
		}
	];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("Features")} · AmarMenu`,
		"description": t("Menu management, public menu links, tenant isolation, and more for restaurants in Bangladesh."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 md:py-24"> <p class="eyebrow text-mute">${t("Features")}</p> <h1 class="display-xl mt-4 max-w-3xl text-ink">${t("Everything a restaurant needs to go digital.")}</h1> <p class="mt-5 max-w-xl text-base leading-6 text-body"> ${t("A calm, fast interface for owners. No clutter, no heavy setup. Add your menu and share the link.")} </p> <div class="mt-8 flex flex-wrap gap-3"> <a href="/register" class="flex h-11 items-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Start with your restaurant")} </a> <a href="/how-it-works" class="flex h-11 items-center rounded-pill border border-hairline bg-elevated px-6 text-base font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("See how it works")} </a> </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 md:py-24"> <div class="mx-auto grid max-w-[1200px] gap-4 sm:grid-cols-2 lg:grid-cols-3"> ${features.map((f) => renderTemplate`<article class="rounded-md border border-hairline bg-elevated p-6 shadow-whisper"> <p class="font-mono text-xs font-medium text-faint">${f.index}</p> <h2 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">${t(f.title)}</h2> <p class="mt-2 text-sm leading-5 text-body">${t(f.body)}</p> </article>`)} </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/features.astro", void 0);
var $$file = "/app/src/pages/features.astro";
var $$url = "/features";
// \0virtual:astro:page:src/pages/features@_@astro
var page = () => features_exports;
export { page };
