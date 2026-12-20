import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$AppHeader } from "./AppHeader_CPG2OqvM.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/dashboard/settings.astro
var settings_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Settings,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Settings = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Settings;
	const { status, body } = await apiFetch(Astro.cookies, "/auth/me");
	if (status !== 200 || !body.data) return Astro.redirect("/login");
	const { user } = body.data;
	const rows = [
		{
			label: "Name",
			value: user.name
		},
		{
			label: "Email",
			value: user.email
		},
		{
			label: "Phone",
			value: user.phone || "—"
		}
	];
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Settings · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "AppHeader", $$AppHeader, {}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/dashboard/menu" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Menu
</a> ` })} <main class="mx-auto max-w-2xl px-6 py-12"> <p class="eyebrow text-mute">Account</p> <h1 class="heading-lg mt-2 text-ink">Settings</h1> <p class="mt-2 text-sm text-body">Phase 1 profile view (editing comes in a later phase).</p> <dl class="mt-8 divide-y divide-hairline rounded-lg border border-hairline bg-elevated px-6 shadow-whisper"> ${rows.map((row) => renderTemplate`<div class="flex items-center justify-between gap-4 py-4 text-sm"> <dt class="text-mute">${row.label}</dt> <dd class="font-medium text-ink">${row.value}</dd> </div>`)} </dl> <a class="mt-8 inline-block text-sm font-medium text-link hover:text-link-deep hover:underline" href="/dashboard">
Back to dashboard
</a> </main> ` })}`;
}, "/src/pages/dashboard/settings.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/dashboard/settings.astro";
var $$url = "/dashboard/settings";
// \0virtual:astro:page:src/pages/dashboard/settings@_@astro
var page = () => settings_exports;
export { page };
