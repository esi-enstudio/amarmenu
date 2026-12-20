import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout, r as renderScript } from "./BrandMark_D3I01R5A.mjs";
import { t as $$SiteNav } from "./SiteNav_Bh1zcwbu.mjs";
// src/pages/register.astro
var register_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Register,
	file: () => $$file,
	url: () => $$url
});
var $$Register = createComponent(($$result, $$props, $$slots) => {
	const inputClass = "w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Register · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "SiteNav", $$SiteNav, {})} ${maybeRenderHead($$result)}<main class="relative overflow-hidden px-6 py-16 md:py-24"> <div aria-hidden="true" class="hero-mesh pointer-events-none absolute inset-x-0 top-0 h-64 opacity-30"></div> <div class="relative mx-auto w-full max-w-lg rounded-lg border border-hairline bg-elevated p-8 shadow-whisper"> <p class="eyebrow text-mute">Restaurant onboarding</p> <h1 class="heading-lg mt-3 text-ink">Register your restaurant</h1> <p class="mt-2 text-sm text-body">Create an owner account. Restaurant approval may be required.</p> <form id="register-form" class="mt-6 space-y-4" novalidate> <div class="grid gap-4 sm:grid-cols-2"> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Your name</span> <input name="name" required autocomplete="name"${addAttribute(inputClass, "class")}> </label> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Email</span> <input name="email" type="email" required autocomplete="email"${addAttribute(inputClass, "class")}> </label> </div> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Phone (optional)</span> <input name="phone" type="tel" autocomplete="tel" placeholder="01XXXXXXXXX"${addAttribute(inputClass, "class")}> </label> <div class="grid gap-4 sm:grid-cols-2"> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Restaurant name</span> <input name="restaurant_name" required${addAttribute(inputClass, "class")}> </label> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Restaurant slug (optional)</span> <input name="restaurant_slug"${addAttribute(inputClass, "class")} placeholder="food-corner"> </label> </div> <div class="grid gap-4 sm:grid-cols-2"> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Password</span> <input name="password" type="password" required minlength="8" autocomplete="new-password"${addAttribute(inputClass, "class")}> </label> <label class="block text-sm"> <span class="mb-1.5 block font-medium tracking-[-0.28px] text-ink">Confirm password</span> <input name="password_confirmation" type="password" required minlength="8" autocomplete="new-password"${addAttribute(inputClass, "class")}> </label> </div> <p id="register-error" class="hidden rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"></p> <button id="register-submit" class="flex h-10 w-full items-center justify-center rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b] disabled:opacity-60">
Create account
</button> </form> <p class="mt-6 border-t border-hairline pt-4 text-sm text-body">
Already have an account? <a class="font-medium text-link hover:text-link-deep hover:underline" href="/login">Login</a> </p> </div> </main> ` })}${renderScript($$result, "/src/pages/register.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/register.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/register.astro";
var $$url = "/register";
// \0virtual:astro:page:src/pages/register@_@astro
var page = () => register_exports;
export { page };
