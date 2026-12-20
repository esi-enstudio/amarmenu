import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$AppHeader } from "./AppHeader_CPG2OqvM.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/platform-admin/restaurants.astro
var restaurants_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Restaurants,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Restaurants = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Restaurants;
	const me = await apiFetch(Astro.cookies, "/auth/me");
	if (me.status !== 200 || !me.body.data) return Astro.redirect("/login");
	let restaurants = [];
	const isAdmin = me.body.data.user.is_super_admin;
	if (isAdmin) {
		const res = await apiFetch(Astro.cookies, "/restaurants");
		restaurants = Array.isArray(res.body.data) ? res.body.data : [];
	} else Astro.response.status = 403;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Restaurants · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "AppHeader", $$AppHeader, {})} ${!isAdmin ? renderTemplate`${maybeRenderHead($$result)}<main class="mx-auto max-w-2xl px-6 py-16"> <p class="eyebrow text-mute">Platform admin</p> <h1 class="heading-lg mt-2 text-ink">Forbidden</h1> <p class="mt-3 text-sm text-body">Super admin access required.</p> </main>` : renderTemplate`<main class="mx-auto max-w-[1200px] px-6 py-12"> <div class="flex flex-wrap items-end justify-between gap-4"> <div> <p class="eyebrow text-mute">Platform</p> <h1 class="heading-lg mt-2 text-ink">Restaurants</h1> </div> <a href="/platform-admin" class="flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
← Back
</a> </div> <div class="mt-8 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="min-w-full text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr> <th class="px-5 py-3 font-mono text-xs font-medium uppercase text-mute">Name</th> <th class="px-5 py-3 font-mono text-xs font-medium uppercase text-mute">Slug</th> <th class="px-5 py-3 font-mono text-xs font-medium uppercase text-mute">Status</th> </tr> </thead> <tbody> ${restaurants.map((r) => renderTemplate`<tr class="border-t border-hairline first:border-t-0"> <td class="px-5 py-3.5 font-medium text-ink">${r.name}</td> <td class="px-5 py-3.5 font-mono text-xs text-body">${r.slug}</td> <td class="px-5 py-3.5"> <span class="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-xs font-medium capitalize text-body"> <span${addAttribute(`h-1.5 w-1.5 rounded-full ${r.status === "active" || r.status === "approved" ? "bg-link" : "bg-warning"}`, "class")}></span> ${r.status} </span> </td> </tr>`)} ${restaurants.length === 0 && renderTemplate`<tr> <td class="px-5 py-8 text-center text-sm text-mute" colspan="3">No restaurants found.</td> </tr>`} </tbody> </table> </div> <p class="mt-4 text-xs text-mute">Approve/reject/suspend actions are available via API (UI actions can be added next).</p> </main>`}` })}`;
}, "/src/pages/platform-admin/restaurants.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/platform-admin/restaurants.astro";
var $$url = "/platform-admin/restaurants";
// \0virtual:astro:page:src/pages/platform-admin/restaurants@_@astro
var page = () => restaurants_exports;
export { page };
