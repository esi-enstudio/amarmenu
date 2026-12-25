import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, s as $$Layout, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/404.astro
var _404_exports = /* @__PURE__ */ __exportAll({
	default: () => $$404,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$404 = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$404;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("Page not found")} · AmarMenu`,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<main class="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center"> <div class="flex w-full items-center justify-between gap-4"> <a href="/" class="inline-flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <div class="flex items-center gap-2"> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} </div> </div> <p class="eyebrow mt-8 text-mute">404</p> <h1 class="heading-lg mt-2 text-ink">${t("Page not found")}</h1> <p class="mt-3 text-sm text-body">${t("The page you are looking for does not exist or was moved.")}</p> <a href="/" class="mt-8 flex h-10 items-center rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Go home")} </a> </main> ` })}`;
}, "/src/pages/404.astro", void 0);
var $$file = "/app/src/pages/404.astro";
var $$url = "/404";
// \0virtual:astro:page:src/pages/404@_@astro
var page = () => _404_exports;
export { page };
