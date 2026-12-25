import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$AuthShell } from "./AuthShell_BkDAKIdL.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { n as buttonPrimaryClass, p as inputClass } from "./ui_DcJEgFmU.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/forgot-password.astro
var forgot_password_exports = /* @__PURE__ */ __exportAll({
	default: () => $$ForgotPassword,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$ForgotPassword = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$ForgotPassword;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	return renderTemplate`${renderComponent($$result, "AuthShell", $$AuthShell, {
		"title": "Reset password",
		"description": "Enter your email and we'll send a reset link if an account exists."
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<form id="forgot-form" class="mt-6 space-y-4" novalidate> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Email address"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="email" type="email" required autocomplete="email" placeholder="you@restaurant.com"${addAttribute(inputClass, "class")}> ` })} <p id="forgot-message" class="hidden rounded-sm border px-3 py-2 text-sm" role="status"></p> <button id="forgot-submit"${addAttribute([buttonPrimaryClass, "h-10 w-full"], "class:list")}>${t("Send reset link")}</button> </form> <p class="mt-6 border-t border-hairline pt-4 text-sm text-body"> ${t("Remembered it?")} <a class="font-medium text-link hover:text-link-deep hover:underline" href="/login">${t("Back to sign in")}</a> </p> <p class="mt-2 text-sm text-body"> <a class="text-mute transition-colors hover:text-ink" href="/">← ${t("Back to home")}</a> </p> ` })}${renderScript($$result, "/src/pages/forgot-password.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/forgot-password.astro", void 0);
var $$file = "/app/src/pages/forgot-password.astro";
var $$url = "/forgot-password";
// \0virtual:astro:page:src/pages/forgot-password@_@astro
var page = () => forgot_password_exports;
export { page };
