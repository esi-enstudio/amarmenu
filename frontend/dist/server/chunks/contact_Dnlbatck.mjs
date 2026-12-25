import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
import { i as publicApiFetch } from "./api_DrMzr9fs.mjs";
// src/pages/contact.astro
var contact_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Contact,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Contact = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Contact;
	let supportEmail = "support@amarmenu.app";
	try {
		const res = await publicApiFetch("/public/platform-settings");
		if (res.status === 200 && res.body.data?.support_email) supportEmail = res.body.data.support_email;
	} catch {}
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("Contact")} · AmarMenu`,
		"description": t("Contact AmarMenu for help with restaurant setup, QR menus, and the platform."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 md:py-24"> <p class="eyebrow text-mute">${t("Contact")}</p> <h1 class="display-xl mt-4 max-w-3xl text-ink">${t("Let’s make your restaurant menu easier to manage.")}</h1> <p class="mt-5 max-w-xl text-base leading-6 text-body"> ${t("Questions about getting started, your restaurant account, or QR ordering? Reach out to the AmarMenu team.")} </p> </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-16 md:py-20"> <div class="mx-auto grid max-w-[1000px] gap-4 md:grid-cols-[1.2fr_0.8fr]"> <article class="rounded-lg border border-hairline bg-elevated p-6 shadow-whisper sm:p-8"> <p class="eyebrow text-mute">${t("Email support")}</p> <h2 class="mt-3 text-2xl font-semibold tracking-[-0.8px] text-ink">${t("Talk to a real person.")}</h2> <p class="mt-3 max-w-lg text-sm leading-6 text-body"> ${t("Send a note about restaurant setup, product questions, or support. We’ll get back to you by email.")} </p> <a${addAttribute(`mailto:${supportEmail}?subject=AmarMenu%20support`, "href")} class="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-primary px-6 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Email")} ${supportEmail} </a> </article> <aside class="rounded-lg border border-hairline bg-hairline-soft p-6 sm:p-8"> <p class="eyebrow text-mute">${t("Quick links")}</p> <h2 class="mt-3 text-xl font-semibold tracking-[-0.4px] text-ink">${t("Looking for something specific?")}</h2> <ul class="mt-5 space-y-3 text-sm"> <li><a href="/register" class="font-medium text-link hover:text-link-deep">${t("Register your restaurant")} <span aria-hidden="true">→</span></a></li> <li><a href="/pricing" class="font-medium text-link hover:text-link-deep">${t("Compare plans")} <span aria-hidden="true">→</span></a></li> <li><a href="/faq" class="font-medium text-link hover:text-link-deep">${t("Browse FAQs")} <span aria-hidden="true">→</span></a></li> </ul> </aside> </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/contact.astro", void 0);
var $$file = "/app/src/pages/contact.astro";
var $$url = "/contact";
// \0virtual:astro:page:src/pages/contact@_@astro
var page = () => contact_exports;
export { page };
