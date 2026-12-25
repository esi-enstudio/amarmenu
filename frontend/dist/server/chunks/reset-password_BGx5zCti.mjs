import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$AuthShell } from "./AuthShell_BkDAKIdL.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { n as buttonPrimaryClass, p as inputClass } from "./ui_DcJEgFmU.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/reset-password.astro
var reset_password_exports = /* @__PURE__ */ __exportAll({
	default: () => $$ResetPassword,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$ResetPassword = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$ResetPassword;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const token = Astro.url.searchParams.get("token") ?? "";
	const email = Astro.url.searchParams.get("email") ?? "";
	const hasResetLink = Boolean(token && email);
	return renderTemplate`${renderComponent($$result, "AuthShell", $$AuthShell, {
		"title": "Password setup",
		"description": "Choose a new password for your AmarMenu account."
	}, { "default": ($$result) => renderTemplate`${!hasResetLink ? renderTemplate`${maybeRenderHead($$result)}<div class="mt-6 space-y-4"> <p class="rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"> ${t("Password reset link is invalid or expired. Request a new one.")} </p> <a class="text-sm font-medium text-link hover:text-link-deep hover:underline" href="/forgot-password"> ${t("Request a new reset link")} </a> </div>` : renderTemplate`<form id="reset-form"${addAttribute(t("Save new password"), "data-submit-text")}${addAttribute(t("Saving password..."), "data-busy-text")}${addAttribute(t("Password reset complete. You can now sign in."), "data-success-text")}${addAttribute(t("Password reset link is invalid or expired. Request a new one."), "data-invalid-text")}${addAttribute(t("Could not reset your password. Please try again."), "data-generic-error")}${addAttribute(t("Your password must be at least 8 characters."), "data-password-too-short")}${addAttribute(t("Your passwords do not match."), "data-password-mismatch")} class="mt-6 space-y-4" novalidate> <input type="hidden" name="token"${addAttribute(token, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Email address"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="email" type="email" required readonly${addAttribute(email, "value")} autocomplete="email"${addAttribute(inputClass, "class")}> ` })} <div> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Password"),
		"required": true,
		"hint": t("Choose a password with at least 8 characters.")
	}, { "default": ($$result) => renderTemplate` <input id="reset-password" name="password" type="password" required minlength="8" autocomplete="new-password" aria-describedby="reset-password-error"${addAttribute(inputClass, "class")}> ` })} <p id="reset-password-error" class="mt-1.5 hidden text-xs text-error" role="alert"></p> </div> <div> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Confirm password"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input id="reset-password-confirmation" name="password_confirmation" type="password" required autocomplete="new-password" aria-describedby="reset-password-confirmation-error"${addAttribute(inputClass, "class")}> ` })} <p id="reset-password-confirmation-error" class="mt-1.5 hidden text-xs text-error" role="alert"></p> </div> <p id="reset-message" class="hidden rounded-sm border px-3 py-2 text-sm" role="status"></p> <button id="reset-submit"${addAttribute([buttonPrimaryClass, "h-10 w-full"], "class:list")}>${t("Save new password")}</button> </form>`}<p class="mt-6 border-t border-hairline pt-4 text-sm text-body"> ${t("Remembered it?")} <a class="font-medium text-link hover:text-link-deep hover:underline" href="/login">${t("Back to sign in")}</a> </p> ` })}${renderScript($$result, "/src/pages/reset-password.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/reset-password.astro", void 0);
var $$file = "/app/src/pages/reset-password.astro";
var $$url = "/reset-password";
// \0virtual:astro:page:src/pages/reset-password@_@astro
var page = () => reset_password_exports;
export { page };
