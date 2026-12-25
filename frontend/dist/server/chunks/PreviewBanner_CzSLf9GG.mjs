import { F as maybeRenderHead, P as renderTemplate, j as renderSlot } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/components/PreviewBanner.astro
createAstro("https://astro.build");
var $$PreviewBanner = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$PreviewBanner;
	const { phase } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	return renderTemplate`${maybeRenderHead($$result)}<div class="mt-6 flex flex-wrap items-start gap-3 rounded-md border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning-deep" role="note"> <span class="rounded-full border border-warning/40 bg-elevated px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em]"> ${translate(locale, "Preview")} · ${phase} </span> <p class="min-w-0 flex-1">${renderSlot($$result, $$slots["default"])}</p> </div>`;
}, "/src/components/PreviewBanner.astro", void 0);
export { $$PreviewBanner as t };
