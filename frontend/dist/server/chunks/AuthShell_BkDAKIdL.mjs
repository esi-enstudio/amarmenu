import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, j as renderSlot } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, s as $$Layout, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
// src/components/AuthShell.astro
createAstro("https://astro.build");
var $$AuthShell = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$AuthShell;
	const { title, description, wide = false } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t(title)} · AmarMenu`,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<div class="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]"> <section class="relative hidden overflow-hidden border-r border-hairline bg-canvas p-12 lg:flex lg:flex-col lg:justify-between"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-0 opacity-50"></div> <div class="relative flex items-center justify-between gap-4"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <div class="flex items-center gap-2"> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} </div> </div> <div class="relative max-w-md"> <p class="eyebrow text-mute">AmarMenu</p> <h2 class="heading-lg mt-4 text-ink">${t("Make every order a better experience.")}</h2> <p class="mt-4 text-base leading-6 text-body"> ${t("One simple platform for restaurant menus, QR ordering and day-to-day operations.")} </p> </div> <p class="relative text-xs text-mute">${t("Built for independent restaurants in Bangladesh.")}</p> </section> <main class="flex items-center justify-center px-6 py-12"> <div${addAttribute(["w-full", wide ? "max-w-lg" : "max-w-md"], "class:list")}> <div class="flex items-center justify-between gap-4 lg:hidden"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <div class="flex items-center gap-2"> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} </div> </div> <p class="eyebrow mt-8 text-mute lg:mt-0">${t("Account")}</p> <h1 class="heading-lg mt-2 text-ink">${t(title)}</h1> ${description && renderTemplate`<p class="mt-2 text-sm text-body">${t(description)}</p>`} ${renderSlot($$result, $$slots["default"])} </div> </main> </div> ` })}`;
}, "/src/components/AuthShell.astro", void 0);
export { $$AuthShell as t };
