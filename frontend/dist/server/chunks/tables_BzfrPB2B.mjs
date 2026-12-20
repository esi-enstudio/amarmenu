import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, I as addAttribute, M as maybeRenderHead, j as renderTemplate, w as Fragment } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout } from "./BrandMark_D3I01R5A.mjs";
import { t as $$AppHeader } from "./AppHeader_CPG2OqvM.mjs";
import { t as apiFetch } from "./api_BAf34-OY.mjs";
// src/pages/dashboard/tables.astro
var tables_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Tables,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Tables = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Tables;
	const { status, body } = await apiFetch(Astro.cookies, "/auth/me");
	if (status !== 200 || !body.data) return Astro.redirect("/login");
	const query = Astro.url.searchParams;
	const active = body.data.memberships.filter((m) => m.status === "active");
	const selected = active.find((m) => m.restaurant.id === query.get("restaurant")) ?? active[0];
	const error = query.get("error");
	const rid = selected?.restaurant.id ?? "";
	let tables = [];
	let tablesError = null;
	if (selected) {
		const res = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/tables`);
		if (res.status >= 200 && res.status < 300) tables = res.body.data ?? [];
		else tablesError = res.body.errors?.[0]?.message || "Could not load tables.";
	}
	const canManageTables = selected?.role === "owner" || selected?.role === "manager";
	const inputClass = "min-w-0 flex-1 rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	const buttonClass = "inline-flex h-9 items-center justify-center rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]";
	const subtleButtonClass = "inline-flex h-8 items-center justify-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft";
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Tables · AmarMenu" }, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "AppHeader", $$AppHeader, {}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/dashboard/menu" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Menu
</a> <a href="/dashboard/orders" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Orders
</a> ` })} <main class="mx-auto max-w-[1100px] px-6 py-12"> ${!selected ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="eyebrow text-mute">Tables</p> <h1 class="heading-lg mt-2 text-ink">Table management</h1> <p class="mt-3 text-sm text-body">You need an active restaurant membership to manage tables.</p> <a class="mt-6 inline-block text-sm font-medium text-link hover:text-link-deep hover:underline" href="/dashboard">Back to dashboard</a> ` })}` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <div class="flex flex-wrap items-end justify-between gap-4"> <div> <p class="eyebrow text-mute">Tables</p> <h1 class="heading-lg mt-2 text-ink">Table management</h1> <p class="mt-2 text-sm text-body">${selected.restaurant.name} · <span class="font-mono text-xs">${selected.restaurant.slug}</span></p> </div> <div class="flex flex-wrap gap-2"> <a${addAttribute(`/dashboard/menu?restaurant=${encodeURIComponent(rid)}`, "href")}${addAttribute(subtleButtonClass, "class")}>Menu</a> <a${addAttribute(`/dashboard/orders?restaurant=${encodeURIComponent(rid)}`, "href")}${addAttribute(subtleButtonClass, "class")}>Orders</a> <a href="/dashboard"${addAttribute(subtleButtonClass, "class")}>Back to dashboard</a> </div> </div> ${active.length > 1 && renderTemplate`<form method="get" action="/dashboard/tables" class="mt-4 flex gap-2 text-sm"> <select name="restaurant" class="rounded-sm border border-hairline bg-elevated px-3 py-2 text-ink"> ${active.map((m) => renderTemplate`<option${addAttribute(m.restaurant.id, "value")}${addAttribute(m.restaurant.id === rid, "selected")}>${m.restaurant.name}</option>`)} </select> <button${addAttribute(subtleButtonClass, "class")}>Switch</button> </form>`} ${error && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`} ${tablesError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${tablesError}</p>`} ${canManageTables && renderTemplate`<section class="mt-8 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">Add table</h2> <form method="post" action="/api/tables/action" class="mt-3 flex flex-wrap gap-3"> <input type="hidden" name="intent" value="create_table"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input name="name" required maxlength="255" placeholder="Table name"${addAttribute(inputClass, "class")}> <button${addAttribute(buttonClass, "class")}>Add table</button> </form> </section>`} <section class="mt-8"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">Tables</h2> <ul class="mt-3 grid gap-4 md:grid-cols-2"> ${tables.length === 0 && !tablesError && renderTemplate`<li class="text-sm text-body">No tables yet.</li>`} ${tables.map((table) => renderTemplate`<li class="flex items-start justify-between gap-4 rounded-md border border-hairline bg-elevated p-4 shadow-whisper"> <div> <div class="font-medium text-ink">${table.name}</div> <div class="mt-1 flex items-center gap-2 text-xs"> <span${addAttribute(["rounded-full border px-2 py-0.5 font-medium", table.is_active ? "border-hairline bg-canvas text-body" : "border-warning/30 bg-warning-soft text-warning-deep"], "class:list")}> ${table.is_active ? "Active" : "Inactive"} </span> <span class="font-mono text-mute">/t/${table.code}</span> </div> <a class="mt-2 inline-block text-sm font-medium text-link hover:text-link-deep hover:underline"${addAttribute(`/t/${encodeURIComponent(table.code)}`, "href")}>
Open table ordering page
</a> ${table.is_active && renderTemplate`<div class="mt-3"> <img${addAttribute(`/api/public/tables/${encodeURIComponent(table.code)}/qr`, "src")}${addAttribute(`QR code for ${table.name}`, "alt")} width="144" height="144" class="h-36 w-36 rounded-sm border border-hairline bg-elevated"> </div>`} </div> ${canManageTables && renderTemplate`<form method="post" action="/api/tables/action"> <input type="hidden" name="intent" value="delete_table"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(table.id, "value")}> <button class="text-sm font-medium text-error hover:text-error-deep hover:underline">Delete</button> </form>`} </li>`)} </ul> </section> ` })}`} </main> ` })}`;
}, "/src/pages/dashboard/tables.astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/dashboard/tables.astro";
var $$url = "/dashboard/tables";
// \0virtual:astro:page:src/pages/dashboard/tables@_@astro
var page = () => tables_exports;
export { page };
