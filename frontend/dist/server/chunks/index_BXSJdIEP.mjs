import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
import { i as isAuthenticated } from "./dashboard_D7KR1hzr.mjs";
// src/pages/index.astro
var pages_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => ""
});
createAstro("https://astro.build");
var $$Index = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Index;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const restaurantTypes = [
		"Neighborhood cafés",
		"Family restaurants",
		"Cloud kitchens",
		"Food stalls",
		"Growing teams"
	];
	const orderSteps = [
		{
			n: "01",
			title: "Scan the QR",
			body: "Open the table menu instantly in a phone browser."
		},
		{
			n: "02",
			title: "Browse dishes",
			body: "Check categories, descriptions, and BDT prices."
		},
		{
			n: "03",
			title: "Build a cart",
			body: "Choose items and quantities before checkout."
		},
		{
			n: "04",
			title: "Place an order",
			body: "Send the order to the restaurant from the table."
		}
	];
	const authenticated = await isAuthenticated(Astro.cookies, isSecureRequest(Astro.request));
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `AmarMenu · ${t("QR menu & ordering · Bangladesh")}`,
		"description": t("Manage your restaurant menu, share a table QR code, and let guests order from their phones with AmarMenu."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, { "authenticated": authenticated })} ${maybeRenderHead($$result)}<section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-0 opacity-70"></div> <div class="relative mx-auto flex max-w-[1200px] flex-col items-center px-6 pb-24 pt-20 text-center md:pb-32 md:pt-28"> <p class="eyebrow text-body">${t("QR menu & ordering · Bangladesh")}</p> <h1 class="display-xl mt-5 max-w-3xl text-ink">${t("Your restaurant menu, one link away.")}</h1> <p class="mt-6 max-w-xl text-base leading-6 text-body"> ${t("AmarMenu gives every restaurant a fast public menu and a simple dashboard to manage categories, products, images, and prices in BDT.")} </p> <div class="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center"> ${authenticated ? renderTemplate`<a href="/dashboard" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Go to dashboard")} </a>` : renderTemplate`<a href="/register" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Start with your restaurant")} </a>`} </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-8"> <div class="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-10 gap-y-3 text-sm text-mute md:justify-between"> <span class="eyebrow text-faint">${t("Made for")}</span> ${restaurantTypes.map((type) => renderTemplate`<span class="font-medium text-mute">${t(type)}</span>`)} </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 md:py-28"> <div class="mx-auto max-w-[1200px]"> <p class="eyebrow text-mute">${t("Explore")}</p> <h2 class="heading-lg mt-3 max-w-2xl text-ink">${t("Simple tools for your restaurant menu.")}</h2> <div class="mt-10 grid gap-4 md:grid-cols-3"> <a href="/features" class="group rounded-md border border-hairline bg-elevated p-6 shadow-whisper transition-colors hover:bg-hairline-soft"> <p class="font-mono text-xs font-medium text-faint">01</p> <h3 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">${t("Features")}</h3> <p class="mt-2 text-sm leading-5 text-body">${t("Menu management, public links, tenant isolation, and more.")}</p> <span class="mt-4 inline-block text-sm font-medium text-link group-hover:text-link-deep">${t("View features →")}</span> </a> <a href="/how-it-works" class="group rounded-md border border-hairline bg-elevated p-6 shadow-whisper transition-colors hover:bg-hairline-soft"> <p class="font-mono text-xs font-medium text-faint">02</p> <h3 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">${t("How it works")}</h3> <p class="mt-2 text-sm leading-5 text-body">${t("Register, build the menu, and share the link in minutes.")}</p> <span class="mt-4 inline-block text-sm font-medium text-link group-hover:text-link-deep">${t("See steps →")}</span> </a> <a href="/public-menu" class="group rounded-md border border-hairline bg-elevated p-6 shadow-whisper transition-colors hover:bg-hairline-soft"> <p class="font-mono text-xs font-medium text-faint">03</p> <h3 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">${t("Public menu")}</h3> <p class="mt-2 text-sm leading-5 text-body">${t("See what customers see on your menu page.")}</p> <span class="mt-4 inline-block text-sm font-medium text-link group-hover:text-link-deep">${t("View sample →")}</span> </a> </div> </div> </section> <section class="border-b border-hairline bg-hairline-soft px-6 py-20 md:py-24"> <div class="mx-auto grid max-w-[1200px] items-center gap-10 lg:grid-cols-2"> <div> <p class="eyebrow text-mute">${t("Owner dashboard preview")}</p> <h2 class="heading-lg mt-3 max-w-xl text-ink">${t("Keep every dish and price in one place.")}</h2> <p class="mt-4 max-w-xl text-base leading-6 text-body"> ${t("Add menu categories, update products, and keep your public menu current from a simple restaurant dashboard.")} </p> <a href="/register" class="mt-7 inline-flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Create your restaurant account")} </a> </div> <div class="overflow-hidden rounded-lg border border-hairline bg-elevated shadow-floating"${addAttribute(t("Sample restaurant dashboard preview"), "aria-label")}> <div class="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-4"> <div> <p class="text-sm font-semibold text-ink">Demo Bistro</p> <p class="mt-0.5 font-mono text-xs text-mute">${t("Menu management")}</p> </div> <span class="rounded-full border border-hairline bg-canvas px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-mute">${t("Sample preview")}</span> </div> <div class="grid min-h-64 sm:grid-cols-[150px_1fr]"> <aside class="border-b border-hairline bg-canvas p-4 sm:border-b-0 sm:border-r"> <p class="eyebrow text-faint">${t("Categories")}</p> <ul class="mt-3 space-y-2 text-sm"> <li class="rounded-sm bg-primary px-3 py-2 font-medium text-on-primary">${t("Rice & curry")}</li> <li class="px-3 py-1.5 text-body">${t("Snacks")}</li> <li class="px-3 py-1.5 text-body">${t("Drinks")}</li> </ul> </aside> <div class="p-4 sm:p-5"> <div class="flex items-center justify-between gap-3"> <h3 class="text-sm font-semibold text-ink">${t("Menu items")}</h3> <span class="font-mono text-xs text-mute">${t("3 sample items")}</span> </div> <div class="mt-4 divide-y divide-hairline"> ${[
		["Chicken Biryani", "৳180"],
		["Beef Tehari", "৳160"],
		["Vegetable Khichuri", "৳90"]
	].map(([name, price]) => renderTemplate`<div class="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"> <div class="flex min-w-0 items-center gap-3"> <span aria-hidden="true" class="h-9 w-9 shrink-0 rounded-sm bg-hairline-soft"></span> <span class="truncate text-sm font-medium text-ink">${name}</span> </div> <span class="font-mono text-xs text-body">${price}</span> </div>`)} </div> </div> </div> </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 md:py-24"> <div class="mx-auto max-w-[1200px]"> <div class="max-w-2xl"> <p class="eyebrow text-mute">${t("For your guests")}</p> <h2 class="heading-lg mt-3 text-ink">${t("From table QR to order, step by step.")}</h2> <p class="mt-4 text-base leading-6 text-body"> ${t("Guests scan a table code, browse your menu, add dishes to a cart, and place an order from their phone.")} </p> </div> <ol class="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"${addAttribute(t("Customer QR ordering flow"), "aria-label")}> ${orderSteps.map((step, index) => renderTemplate`<li class="relative rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <span class="font-mono text-xs font-medium text-faint">${step.n}</span> <h3 class="mt-5 text-base font-semibold text-ink">${t(step.title)}</h3> <p class="mt-2 text-sm leading-5 text-body">${t(step.body)}</p> ${index < orderSteps.length - 1 && renderTemplate`<span aria-hidden="true" class="absolute -right-2.5 top-6 z-10 hidden h-5 w-5 items-center justify-center rounded-full border border-hairline bg-elevated text-xs text-mute lg:flex">→</span>`} </li>`)} </ol> <a href="/public-menu" class="mt-6 inline-flex items-center gap-2 text-sm font-medium text-link transition-colors hover:text-link-deep"> ${t("Preview a sample menu")} <span aria-hidden="true">→</span> </a> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-16"> <div class="mx-auto flex max-w-[1200px] flex-col gap-4 rounded-lg border border-hairline bg-elevated p-6 sm:flex-row sm:items-center sm:justify-between md:p-8"> <div> <p class="eyebrow text-mute">${t("Need a hand?")}</p> <h2 class="mt-2 text-xl font-semibold tracking-[-0.4px] text-ink">${t("Questions before you get started?")}</h2> <p class="mt-2 text-sm text-body">${t("Find answers or contact the AmarMenu team.")}</p> </div> <div class="flex flex-wrap gap-3"> <a href="/reviews" class="inline-flex h-10 items-center justify-center rounded-pill border border-hairline bg-elevated px-5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">${t("Read owner reviews")}</a> <a href="/faq" class="inline-flex h-10 items-center justify-center rounded-pill border border-hairline bg-elevated px-5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">${t("Read FAQs")}</a> <a href="/contact" class="inline-flex h-10 items-center justify-center rounded-pill bg-primary px-5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover">${t("Contact us")}</a> </div> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-24 text-center"> <div class="mx-auto max-w-[1200px]"> <p class="eyebrow text-mute">${t("Get started")}</p> <h2 class="display-xl mt-4 text-ink">${t("Put your menu online today.")}</h2> <p class="mx-auto mt-5 max-w-lg text-base leading-6 text-body"> ${t("Create an account, add your dishes, and share one link with every table.")} </p> <div class="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"> ${authenticated ? renderTemplate`<a href="/dashboard" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Go to dashboard")} </a>` : renderTemplate`<a href="/register" class="flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Register restaurant")} </a>`} </div> </div> </section> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/index.astro", void 0);
var $$file = "/app/src/pages/index.astro";
// \0virtual:astro:page:src/pages/index@_@astro
var page = () => pages_exports;
export { page };
