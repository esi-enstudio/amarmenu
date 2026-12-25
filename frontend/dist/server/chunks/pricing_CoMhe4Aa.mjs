import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
import { t as $$PreviewBanner } from "./PreviewBanner_CzSLf9GG.mjs";
// src/pages/pricing.astro
var pricing_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Pricing,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Pricing = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Pricing;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const plans = [{
		name: "Free",
		price: "৳0",
		period: "",
		description: "For trying digital ordering.",
		features: [
			"Basic digital menu",
			"Limited products and tables",
			"Order dashboard"
		],
		cta: "Start free",
		ctaHref: "/register",
		featured: false
	}, {
		name: "Premium",
		price: "৳1,500",
		period: "/ month",
		description: "For growing restaurant teams.",
		features: [
			"More menu products and tables",
			"Realtime order alerts",
			"Reports and staff accounts"
		],
		cta: "Ask about Premium",
		ctaHref: "/contact",
		featured: true
	}];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("Pricing")} · AmarMenu`,
		"description": t("Simple, transparent pricing for restaurants in Bangladesh."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-0 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 text-center md:py-24"> <p class="eyebrow text-mute">${t("Pricing")}</p> <h1 class="display-xl mt-4 text-ink">${t("A plan for every restaurant.")}</h1> <p class="mx-auto mt-5 max-w-xl text-base leading-6 text-body"> ${t("Compare the available Free plan with a preview of Premium pricing in Bangladeshi Taka.")} </p> <div class="mx-auto max-w-2xl text-left"> ${renderComponent($$result, "PreviewBanner", $$PreviewBanner, { "phase": "6" }, { "default": ($$result) => renderTemplate`${t("Premium pricing and its advanced features are a preview. Automatic subscription billing and the listed Premium features are not live yet; the Free plan is available now.")}` })} </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 md:py-24"> <div class="mx-auto grid max-w-[860px] gap-4 md:grid-cols-2"> ${plans.map((plan) => renderTemplate`<article${addAttribute(["flex flex-col rounded-lg border bg-elevated p-8", plan.featured ? "border-ink shadow-floating" : "border-hairline shadow-whisper"], "class:list")}> <div class="flex items-center justify-between gap-3"> <h2 class="text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">${t(plan.name)}</h2> ${plan.featured && renderTemplate`<span class="inline-flex items-center rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-on-primary"> ${t("Preview")} </span>`} </div> <div class="mt-4 flex items-baseline gap-1.5"> <span class="text-4xl font-semibold tracking-[-1.6px] text-ink">${plan.price}</span> ${plan.period && renderTemplate`<span class="text-sm text-mute">${t(plan.period)}</span>`} </div> <p class="mt-2 text-sm text-body">${t(plan.description)}</p> <ul class="mt-6 flex-1 space-y-3 border-t border-hairline pt-6 text-sm text-ink"> ${plan.features.map((feature) => renderTemplate`<li class="flex items-start gap-2.5"> <span aria-hidden="true" class="mt-0.5 text-link">✓</span> <span>${t(feature)}</span> </li>`)} </ul> <a${addAttribute(plan.ctaHref, "href")}${addAttribute(["mt-8 flex h-11 w-full items-center justify-center rounded-pill text-base font-medium transition-colors", plan.featured ? "bg-primary text-on-primary hover:bg-primary-hover" : "border border-hairline bg-elevated text-ink hover:bg-hairline-soft"], "class:list")}> ${t(plan.cta)} </a> </article>`)} </div> <p class="mx-auto mt-8 max-w-xl text-center text-xs text-mute"> ${t("Online payment processing and automatic subscription billing are not enabled yet. Start on the Free plan or contact us about the Premium preview.")} </p> </section> <section class="border-b border-hairline bg-canvas px-6 py-24 text-center"> <div class="mx-auto max-w-[1200px]"> <p class="eyebrow text-mute">${t("Get started")}</p> <h2 class="display-xl mt-4 text-ink">${t("Put your menu online today.")}</h2> <div class="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"> <a href="/register" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Register restaurant")} </a> <a href="/login" class="flex h-11 items-center justify-center rounded-pill border border-hairline bg-elevated px-6 text-base font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Log In")} </a> </div> </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/pricing.astro", void 0);
var $$file = "/app/src/pages/pricing.astro";
var $$url = "/pricing";
// \0virtual:astro:page:src/pages/pricing@_@astro
var page = () => pricing_exports;
export { page };
