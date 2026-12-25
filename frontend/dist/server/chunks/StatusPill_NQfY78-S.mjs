import { F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { _ as pillToneClass, b as statusTone, g as pillClass } from "./ui_DcJEgFmU.mjs";
// src/components/StatusPill.astro
createAstro("https://astro.build");
var $$StatusPill = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$StatusPill;
	const { label, tone } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const resolved = tone ?? statusTone(label);
	return renderTemplate`${maybeRenderHead($$result)}<span${addAttribute([pillClass, pillToneClass(resolved)], "class:list")}>${translate(locale, label)}</span>`;
}, "/src/components/StatusPill.astro", void 0);
export { $$StatusPill as t };
