import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$AuthShell } from "./AuthShell_BkDAKIdL.mjs";
import { n as buttonPrimaryClass } from "./ui_DcJEgFmU.mjs";
import { o as loadSession } from "./dashboard_D7KR1hzr.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/accept-invitation.astro
var accept_invitation_exports = /* @__PURE__ */ __exportAll({
	default: () => $$AcceptInvitation,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$AcceptInvitation = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$AcceptInvitation;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const token = Astro.url.searchParams.get("token")?.trim() ?? "";
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	const nextPath = token ? `/accept-invitation?token=${encodeURIComponent(token)}` : "/accept-invitation";
	const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;
	return renderTemplate`${renderComponent($$result, "AuthShell", $$AuthShell, {
		"title": "Staff invitation",
		"description": "Accept your invitation to join a restaurant team on AmarMenu."
	}, { "default": ($$result) => renderTemplate`${!token ? renderTemplate`${maybeRenderHead($$result)}<p class="mt-6 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"> ${t("This invitation is invalid or has expired.")} </p>` : !session ? renderTemplate`<div class="mt-6 space-y-4"> <p class="text-sm text-body">${t("Sign in to accept this invitation.")}</p> <a${addAttribute([buttonPrimaryClass, "inline-flex h-10 w-full items-center justify-center"], "class:list")}${addAttribute(loginHref, "href")}>${t("Sign in")}</a> </div>` : renderTemplate`<form id="accept-invitation-form"${addAttribute(t("Accept invitation"), "data-submit-text")}${addAttribute(t("Accepting invitation..."), "data-busy-text")}${addAttribute(t("Invitation accepted. Redirecting to your dashboard..."), "data-success-text")}${addAttribute(t("This invitation is invalid or has expired."), "data-invalid-text")}${addAttribute(t("Could not accept this invitation. Please try again."), "data-generic-error")} class="mt-6 space-y-4" novalidate> <input type="hidden" name="token"${addAttribute(token, "value")}> <p id="accept-invitation-message" class="hidden rounded-sm border px-3 py-2 text-sm" role="status"></p> <button id="accept-invitation-submit"${addAttribute([buttonPrimaryClass, "h-10 w-full"], "class:list")}>${t("Accept invitation")}</button> </form>`}<p class="mt-6 border-t border-hairline pt-4 text-sm text-body"> <a class="font-medium text-link hover:text-link-deep hover:underline" href="/dashboard">${t("Go to dashboard")}</a> </p> ` })}${renderScript($$result, "/src/pages/accept-invitation.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/accept-invitation.astro", void 0);
var $$file = "/app/src/pages/accept-invitation.astro";
var $$url = "/accept-invitation";
// \0virtual:astro:page:src/pages/accept-invitation@_@astro
var page = () => accept_invitation_exports;
export { page };
