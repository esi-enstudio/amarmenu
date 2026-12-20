import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$AppHeader } from "./AppHeader_CPG2OqvM.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/platform-admin/index.astro
var platform_admin_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Index = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Index;
	const { status, body } = await apiFetch(Astro.cookies, "/auth/me");
	if (status !== 200 || !body.data) return Astro.redirect("/login");
	if (!body.data.user.is_super_admin) Astro.response.status = 403;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Platform Admin · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "AppHeader", $$AppHeader, {})} ${!body.data.user.is_super_admin ? renderTemplate`${maybeRenderHead($$result)}<main class="mx-auto max-w-2xl px-6 py-16"> <p class="eyebrow text-mute">Platform admin</p> <h1 class="heading-lg mt-2 text-ink">Forbidden</h1> <p class="mt-3 text-sm text-body">Super admin access required.</p> <a class="mt-6 inline-block text-sm font-medium text-link hover:text-link-deep hover:underline" href="/dashboard">
Go to dashboard
</a> </main>` : renderTemplate`<main class="mx-auto max-w-[1200px] px-6 py-12"> <p class="eyebrow text-mute">Platform</p> <h1 class="heading-lg mt-2 text-ink">Platform Admin</h1> <p class="mt-2 text-sm text-body">Welcome, ${body.data.user.name}.</p> <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"> <a href="/platform-admin/restaurants" class="group rounded-md border border-hairline bg-elevated p-6 shadow-whisper transition-colors hover:bg-hairline-soft"> <p class="font-mono text-xs font-medium text-faint">01</p> <h2 class="mt-4 text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">Manage restaurants</h2> <p class="mt-2 text-sm text-body">Review restaurant accounts and their status.</p> <span class="mt-4 inline-block text-sm font-medium text-link group-hover:text-link-deep">Open →</span> </a> </div> </main>`}` })}`;
}, "/src/pages/platform-admin/index.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/platform-admin/index.astro";
var $$url = "/platform-admin";
// \0virtual:astro:page:src/pages/platform-admin/index@_@astro
var page = () => platform_admin_exports;
export { page };
