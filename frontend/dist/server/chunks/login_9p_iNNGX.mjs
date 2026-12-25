import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$AuthShell } from "./AuthShell_BkDAKIdL.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { n as buttonPrimaryClass, p as inputClass } from "./ui_DcJEgFmU.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/login.astro
var login_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Login,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Login = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Login;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const rawNext = Astro.url.searchParams.get("next") || "/dashboard";
	const next = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\") ? rawNext : "/dashboard";
	return renderTemplate`${renderComponent($$result, "AuthShell", $$AuthShell, {
		"title": "Welcome back",
		"description": "Sign in to manage your restaurant menu."
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<form id="login-form"${addAttribute(next, "data-next")} class="mt-6 space-y-4" novalidate> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Username"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="username" type="text" required autocomplete="username" placeholder="you@restaurant.com or 01XXXXXXXXX"${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Password"),
		"required": true,
		"labelClass": "mb-1.5 flex items-center gap-3 font-medium tracking-[-0.28px] text-ink"
	}, {
		"default": ($$result) => renderTemplate`  <div class="relative"> <input id="login-password" name="password" type="password" required autocomplete="current-password" placeholder="••••••••"${addAttribute([inputClass, "pr-10"], "class:list")}> <button id="toggle-password" type="button" class="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-sm text-mute transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link-soft"${addAttribute(t("Show password"), "aria-label")} aria-pressed="false" aria-controls="login-password"> <svg id="password-eye" viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"></path> <circle cx="12" cy="12" r="3"></circle> </svg> <svg id="password-eye-off" viewBox="0 0 24 24" aria-hidden="true" class="hidden h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M10.7 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.4 3.4M6.6 6.6A17.7 17.7 0 0 0 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1M2 2l20 20M9.9 9.9a3 3 0 0 0 4.2 4.2"></path> </svg> </button> </div> `,
		"label-action": ($$result) => renderTemplate`<a class="ml-auto text-xs font-medium text-link hover:text-link-deep hover:underline" href="/forgot-password">${t("Forgot password?")}</a>`
	})} <p id="login-error" class="hidden rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"></p> <button id="login-submit"${addAttribute([buttonPrimaryClass, "h-10 w-full"], "class:list")}>${t("Sign in")}</button> </form> <p class="mt-6 border-t border-hairline pt-4 text-sm text-body"> ${t("No account?")} <a class="font-medium text-link hover:text-link-deep hover:underline" href="/register">${t("Register your restaurant")}</a> </p> <p class="mt-2 text-sm text-body"> <a class="text-mute transition-colors hover:text-ink" href="/">← ${t("Back to home")}</a> </p> ` })}${renderScript($$result, "/src/pages/login.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/login.astro", void 0);
var $$file = "/app/src/pages/login.astro";
var $$url = "/login";
// \0virtual:astro:page:src/pages/login@_@astro
var page = () => login_exports;
export { page };
