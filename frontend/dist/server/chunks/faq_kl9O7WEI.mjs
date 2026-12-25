import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
import { i as publicApiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/faq.astro
var faq_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Faq,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Faq = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Faq;
	let supportEmail = "support@amarmenu.app";
	try {
		const res = await publicApiFetch("/public/platform-settings");
		if (res.status === 200 && res.body.data?.support_email) supportEmail = res.body.data.support_email;
	} catch {}
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const questions = [
		{
			question: "What is AmarMenu?",
			answer: "AmarMenu helps restaurant owners manage a digital menu and lets guests browse or order from a phone using a restaurant link or table QR code."
		},
		{
			question: "Do guests need to install an app?",
			answer: "No. Guests can scan a QR code and open the menu in their mobile browser."
		},
		{
			question: "How do I put my restaurant menu online?",
			answer: "Register an owner account, add your categories and products in the dashboard, then share your restaurant menu link or table QR code."
		},
		{
			question: "Can guests place an order from the menu?",
			answer: "Yes. The QR ordering flow lets guests browse the menu, add items to a cart, and submit an order from their phone."
		},
		{
			question: "Can I change menu items and prices later?",
			answer: "Yes. Owners can manage categories, products, images, and BDT prices from the restaurant dashboard."
		},
		{
			question: "Is Premium billing available now?",
			answer: "Premium pricing is currently a preview. Automatic subscription billing and some advanced features are not live yet; the Free plan is available to get started."
		},
		{
			question: "Can customers pay online?",
			answer: "Online payment processing is not currently available. Contact your restaurant about its accepted payment methods."
		},
		{
			question: "How can I get help?",
			answer: "Email the AmarMenu team at support@amarmenu.app or use the Contact page."
		}
	];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("FAQ")} · AmarMenu`,
		"description": t("Answers to common questions about AmarMenu QR menus, restaurant accounts, pricing, and ordering."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 md:py-24"> <p class="eyebrow text-mute">${t("Frequently asked questions")}</p> <h1 class="display-xl mt-4 max-w-3xl text-ink">${t("Clear answers for restaurant owners and guests.")}</h1> <p class="mt-5 max-w-xl text-base leading-6 text-body"> ${t("Learn about setup, digital menus, table ordering, and what is available today.")} </p> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-16 md:py-20"> <div class="mx-auto max-w-3xl space-y-3"> ${questions.map((item, index) => renderTemplate`<details class="group rounded-md border border-hairline bg-elevated p-5 shadow-whisper sm:p-6"${addAttribute(index === 0, "open")}> <summary class="flex cursor-pointer list-none items-start justify-between gap-4 text-base font-semibold leading-6 text-ink [&amp;::-webkit-details-marker]:hidden"> <span>${t(item.question)}</span> <span aria-hidden="true" class="shrink-0 text-lg font-normal text-mute transition-transform group-open:rotate-45">+</span> </summary> <p class="mt-3 max-w-2xl pr-8 text-sm leading-6 text-body"> ${t(item.answer).replace("support@amarmenu.app", supportEmail)} </p> </details>`)} </div> <div class="mx-auto mt-10 max-w-3xl rounded-md border border-hairline bg-hairline-soft p-5 sm:p-6"> <p class="text-base font-semibold text-ink">${t("Still have a question?")}</p> <p class="mt-1 text-sm text-body">${t("We’re happy to help you find the right next step.")}</p> <a href="/contact" class="mt-4 inline-flex items-center gap-2 text-sm font-medium text-link hover:text-link-deep"> ${t("Contact AmarMenu")} <span aria-hidden="true">→</span> </a> </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/faq.astro", void 0);
var $$file = "/app/src/pages/faq.astro";
var $$url = "/faq";
// \0virtual:astro:page:src/pages/faq@_@astro
var page = () => faq_exports;
export { page };
