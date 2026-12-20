import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout, r as renderScript } from "./BrandMark_D3I01R5A.mjs";
import { t as $$SiteNav } from "./SiteNav_Bh1zcwbu.mjs";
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
	const next = Astro.url.searchParams.get("next") || "/dashboard";
	const inputClass = "w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Login · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main class="relative overflow-hidden px-6 py-16 md:py-24"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-30"></div> <div class="relative mx-auto w-full max-w-md rounded-lg border border-hairline bg-elevated p-8 shadow-whisper"> <p class="eyebrow text-mute">Account</p> <h1 class="heading-lg mt-3 text-ink">Sign in</h1> <p class="mt-2 text-sm text-body">Sign in to manage your restaurant menu.</p> <form id="login-form"${addAttribute(next, "data-next")} class="mt-6 space-y-4" novalidate> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Email</span> <input name="email" type="email" required autocomplete="email" placeholder="you@restaurant.com"${addAttribute(inputClass, "class")}> </label> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Password</span> <input name="password" type="password" required autocomplete="current-password" placeholder="••••••••"${addAttribute(inputClass, "class")}> </label> <p id="login-error" class="hidden rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"></p> <button id="login-submit" class="flex h-10 w-full items-center justify-center rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b] disabled:opacity-60">
Sign in
</button> </form> <p class="mt-6 border-t border-hairline pt-4 text-sm text-body">
No account? <a class="font-medium text-link hover:text-link-deep hover:underline" href="/register">Register</a> </p> </div> </main> ` })}${renderScript($$result, "/src/pages/login.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/login.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/login.astro";
var $$url = "/login";
// \0virtual:astro:page:src/pages/login@_@astro
var page = () => login_exports;
export { page };
