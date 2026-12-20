import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$AppHeader } from "./AppHeader_CPG2OqvM.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/dashboard/index.astro
var dashboard_exports = /* @__PURE__ */ __exportAll({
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
	const { user, memberships } = body.data;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Dashboard · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "AppHeader", $$AppHeader, {}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/dashboard/settings" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Settings
</a> <form method="post" action="/api/auth/logout"> <button class="flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Logout
</button> </form> ` })} <main class="mx-auto max-w-[1200px] px-6 py-12"> <div class="flex flex-wrap items-end justify-between gap-4"> <div> <p class="eyebrow text-mute">Overview</p> <h1 class="heading-lg mt-2 text-ink">Dashboard</h1> <p class="mt-2 text-sm text-body">
Welcome, <span class="font-medium text-ink">${user.name}</span> (${user.email})
</p> </div> <div class="flex flex-wrap gap-2"> <a href="/dashboard/menu" class="flex h-9 items-center rounded-sm bg-primary px-3 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Manage menu
</a> <a href="/dashboard/tables" class="flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Tables
</a> <a href="/dashboard/orders" class="flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Orders
</a> <a href="/dashboard/settings" class="flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Settings
</a> ${user.is_super_admin && renderTemplate`<a href="/platform-admin" class="flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Platform admin
</a>`} </div> </div> <section class="mt-10"> <div class="flex items-center justify-between gap-4"> <h2 class="text-xl font-semibold leading-7 tracking-[-0.4px] text-ink">Your restaurants</h2> <span class="font-mono text-xs text-mute">${memberships.length} total</span> </div> ${memberships.length === 0 ? renderTemplate`<div class="mt-4 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">No restaurant memberships yet.</p> <a href="/register" class="mt-4 inline-flex h-9 items-center rounded-sm bg-primary px-3 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Register a restaurant
</a> </div>` : renderTemplate`<ul class="mt-4 grid gap-4 md:grid-cols-2"> ${memberships.map((m) => renderTemplate`<li class="rounded-md border border-hairline bg-elevated p-6 shadow-whisper"> <div class="flex items-start justify-between gap-4"> <div> <h3 class="text-base font-semibold tracking-[-0.4px] text-ink">${m.restaurant.name}</h3> <p class="mt-1 font-mono text-xs text-mute">/menu/${m.restaurant.slug}</p> </div> <span class="rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-xs font-medium capitalize text-body"> ${m.restaurant.status} </span> </div> <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-sm"> <div> <dt class="text-xs text-mute">Role</dt> <dd class="mt-0.5 font-medium capitalize text-ink">${m.role}</dd> </div> <div> <dt class="text-xs text-mute">Membership</dt> <dd class="mt-0.5 font-medium capitalize text-ink">${m.status}</dd> </div> </dl> <div class="mt-5 flex flex-wrap gap-2"> <a${addAttribute(`/menu/${m.restaurant.slug}`, "href")} target="_blank" class="flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
View public menu
</a> <a href="/dashboard/menu" class="flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Manage menu
</a> <a href="/dashboard/tables" class="flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Tables
</a> <a href="/dashboard/orders" class="flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Orders
</a> </div> </li>`)} </ul>`} </section> <div class="mt-10 flex flex-wrap gap-5 border-t border-hairline pt-6 text-sm"> <a class="text-link hover:text-link-deep hover:underline" href="/dashboard/menu">Manage menu</a> <a class="text-link hover:text-link-deep hover:underline" href="/dashboard/tables">Tables</a> <a class="text-link hover:text-link-deep hover:underline" href="/dashboard/orders">Orders</a> <a class="text-link hover:text-link-deep hover:underline" href="/dashboard/settings">Settings</a> ${user.is_super_admin && renderTemplate`<a class="text-link hover:text-link-deep hover:underline" href="/platform-admin">Platform admin</a>`} </div> </main> ` })}`;
}, "/src/pages/dashboard/index.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/dashboard/index.astro";
var $$url = "/dashboard";
// \0virtual:astro:page:src/pages/dashboard/index@_@astro
var page = () => dashboard_exports;
export { page };
