import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$AuthShell } from "./AuthShell_BkDAKIdL.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { n as buttonPrimaryClass, p as inputClass } from "./ui_DcJEgFmU.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/register.astro
var register_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Register,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Register = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Register;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	return renderTemplate`${renderComponent($$result, "AuthShell", $$AuthShell, {
		"title": "Register your restaurant",
		"description": "Create an owner account. Restaurant approval may be required.",
		"wide": true
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<form id="register-form" class="mt-6 space-y-4" novalidate> <div class="grid gap-4 sm:grid-cols-2"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Your name"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="name" required autocomplete="name"${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Email"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input id="register-email" name="email" type="email" required autocomplete="email"${addAttribute(inputClass, "class")} aria-describedby="email-error"> ` })} <span id="email-error" class="mt-1 hidden text-xs text-error" role="alert"></span> </div> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Phone"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input id="register-phone" name="phone" type="tel" required autocomplete="tel" inputmode="numeric" pattern="[0-9]{11}" minlength="11" maxlength="11" placeholder="01XXXXXXXXX"${addAttribute(inputClass, "class")} aria-describedby="phone-error"> ` })} <span id="phone-error" class="mt-1 hidden text-xs text-error" role="alert"></span> <div class="grid gap-4 sm:grid-cols-2"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Restaurant name"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input id="restaurant-name" name="restaurant_name" required${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Slug"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input id="restaurant-slug" name="restaurant_slug" required autocomplete="off"${addAttribute(inputClass, "class")} placeholder="food-corner"> ` })} </div> <div class="grid gap-4 sm:grid-cols-2"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Password"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <div class="relative"> <input id="register-password" name="password" type="password" required minlength="8" autocomplete="new-password"${addAttribute([inputClass, "pr-10"], "class:list")}> <button id="toggle-register-password" type="button" class="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-sm text-mute transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link-soft"${addAttribute(t("Show password"), "aria-label")} aria-pressed="false" aria-controls="register-password"> <svg id="register-password-eye" viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"></path> <circle cx="12" cy="12" r="3"></circle> </svg> <svg id="register-password-eye-off" viewBox="0 0 24 24" aria-hidden="true" class="hidden h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M10.7 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.4 3.4M6.6 6.6A17.7 17.7 0 0 0 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1M2 2l20 20M9.9 9.9a3 3 0 0 0 4.2 4.2"></path> </svg> </button> </div> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Confirm password"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <div class="relative"> <input id="register-password-confirmation" name="password_confirmation" type="password" required minlength="8" autocomplete="new-password"${addAttribute([inputClass, "pr-10"], "class:list")}> <button id="toggle-register-password-confirmation" type="button" class="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-sm text-mute transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link-soft"${addAttribute(t("Show confirm password"), "aria-label")} aria-pressed="false" aria-controls="register-password-confirmation"> <svg id="register-password-confirmation-eye" viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"></path> <circle cx="12" cy="12" r="3"></circle> </svg> <svg id="register-password-confirmation-eye-off" viewBox="0 0 24 24" aria-hidden="true" class="hidden h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M10.7 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.4 3.4M6.6 6.6A17.7 17.7 0 0 0 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1M2 2l20 20M9.9 9.9a3 3 0 0 0 4.2 4.2"></path> </svg> </button> </div> ` })} </div> <p id="register-error" class="hidden rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"></p> <button id="register-submit"${addAttribute([buttonPrimaryClass, "h-10 w-full"], "class:list")}>${t("Create account")}</button> </form> <p class="mt-6 border-t border-hairline pt-4 text-sm text-body"> ${t("Already have an account?")} <a class="font-medium text-link hover:text-link-deep hover:underline" href="/login">${t("Login")}</a> </p> <p class="mt-2 text-sm text-body"> <a class="text-mute transition-colors hover:text-ink" href="/">← ${t("Back to home")}</a> </p> ` })}${renderScript($$result, "/src/pages/register.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/register.astro", void 0);
var $$file = "/app/src/pages/register.astro";
var $$url = "/register";
// \0virtual:astro:page:src/pages/register@_@astro
var page = () => register_exports;
export { page };
