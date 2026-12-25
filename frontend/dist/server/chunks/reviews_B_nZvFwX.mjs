import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName, s as $$Layout } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$SiteNav, t as $$SiteFooter } from "./SiteFooter_NFiuOSAk.mjs";
import { t as $$PreviewBanner } from "./PreviewBanner_CzSLf9GG.mjs";
// src/pages/reviews.astro
var reviews_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Reviews,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Reviews = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Reviews;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const testimonials = [
		{
			topic: "Menu management",
			quote: "Updating a dish or price in one place makes it easier to keep the menu guests see up to date."
		},
		{
			topic: "Guest experience",
			quote: "A table QR menu gives guests a quick way to browse without installing another app."
		},
		{
			topic: "Getting started",
			quote: "The setup feels straightforward: add the menu, share the link, and let guests browse on their phones."
		}
	];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": t("Restaurant owner reviews · AmarMenu"),
		"description": t("Illustrative testimonial previews for AmarMenu's restaurant menu and QR ordering platform."),
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main> <section class="relative overflow-hidden border-b border-hairline bg-canvas"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40"></div> <div class="relative mx-auto max-w-[1200px] px-6 py-20 md:py-24"> <p class="eyebrow text-mute">${t("Restaurant stories")}</p> <h1 class="display-xl mt-4 max-w-3xl text-ink">${t("A better menu experience for owners and guests.")}</h1> <p class="mt-5 max-w-xl text-base leading-6 text-body"> ${t("See how a clear digital menu can make everyday restaurant work feel simpler.")} </p> ${renderComponent($$result, "PreviewBanner", $$PreviewBanner, { "phase": t("Testimonials") }, { "default": ($$result) => renderTemplate`${t("These testimonial cards are illustrative sample copy, not real customer reviews. Replace them with verified restaurant-owner feedback before publishing.")}` })} </div> </section> <section class="border-b border-hairline bg-canvas px-6 py-20 md:py-24"> <div class="mx-auto grid max-w-[1200px] gap-4 md:grid-cols-3"> ${testimonials.map((testimonial, index) => renderTemplate`<article class="flex flex-col rounded-lg border border-hairline bg-elevated p-6 shadow-whisper md:p-7"> <p class="eyebrow text-faint">${t("Sample review")} · ${String(index + 1).padStart(2, "0")}</p> <blockquote class="mt-5 flex-1 text-lg font-medium leading-7 tracking-[-0.3px] text-ink">
“${t(testimonial.quote)}”
</blockquote> <div class="mt-7 border-t border-hairline pt-4"> <p class="text-sm font-semibold text-ink">${t("Restaurant owner")}</p> <p class="mt-1 text-xs text-mute">${t(testimonial.topic)} · ${t("illustrative sample")}</p> </div> </article>`)} </div> </section> <section class="border-b border-hairline bg-hairline-soft px-6 py-16 text-center md:py-20"> <div class="mx-auto max-w-2xl"> <p class="eyebrow text-mute">${t("Your restaurant, your menu")}</p> <h2 class="heading-lg mt-3 text-ink">${t("Ready to make your own menu?")}</h2> <p class="mt-4 text-base leading-6 text-body">${t("Create an owner account and see how AmarMenu fits your restaurant.")}</p> <a href="/register" class="mt-7 inline-flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Register restaurant")} </a> </div> </section> </main> ${renderComponent($$result, "SiteFooter", $$SiteFooter, {})} ` })}`;
}, "/src/pages/reviews.astro", void 0);
var $$file = "/app/src/pages/reviews.astro";
var $$url = "/reviews";
// \0virtual:astro:page:src/pages/reviews@_@astro
var page = () => reviews_exports;
export { page };
