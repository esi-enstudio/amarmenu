import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as $$PlatformShell, t as $$PlatformForbidden } from "./PlatformForbidden_d2L6VkTb.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$Notice } from "./Notice_3OddJ6ij.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { a as loadPlatformSession } from "./dashboard_D7KR1hzr.mjs";
import { c as formatDateTime, f as initials, p as inputClass, y as roleLabel } from "./ui_DcJEgFmU.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/platform-admin/users.astro
var users_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Users,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Users = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Users;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const session = await loadPlatformSession(Astro.cookies, isSecureRequest(Astro.request));
	if (session.state === "unauthenticated") return Astro.redirect("/login?next=/platform-admin/users");
	if (session.state === "forbidden") Astro.response.status = 403;
	const search = (Astro.url.searchParams.get("q") || "").trim();
	const statusFilter = Astro.url.searchParams.get("status") || "";
	const roleFilter = Astro.url.searchParams.get("role") || "";
	const cursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	let users = [];
	let usersMeta = parseCursorMeta(null, 20);
	let loadError = null;
	if (session.state === "ok") {
		const params = new URLSearchParams({ per_page: "20" });
		if (search) params.set("q", search);
		if (statusFilter) params.set("status", statusFilter);
		if (roleFilter) params.set("role", roleFilter);
		if (cursor) params.set("cursor", cursor);
		const res = await apiFetch(Astro.cookies, `/platform/users?${params.toString()}`);
		if (res.status >= 200 && res.status < 300) {
			users = res.body.data ?? [];
			usersMeta = parseCursorMeta(res.body.meta, 20);
		} else loadError = res.body.errors?.[0]?.message || t("Could not load users.");
	}
	const error = Astro.url.searchParams.get("error");
	const notice = Astro.url.searchParams.get("notice");
	const currentQuery = new URLSearchParams();
	if (search) currentQuery.set("q", search);
	if (statusFilter) currentQuery.set("status", statusFilter);
	if (roleFilter) currentQuery.set("role", roleFilter);
	if (cursor) currentQuery.set("cursor", cursor);
	const returnTo = `/platform-admin/users${currentQuery.toString() ? `?${currentQuery.toString()}` : ""}`;
	const superAdminCount = users.filter((user) => user.is_super_admin).length;
	const suspendedCount = users.filter((user) => user.status === "suspended").length;
	const roleOptions = [
		{
			value: "",
			label: "All roles"
		},
		{
			value: "super_admin",
			label: "Super admin"
		},
		{
			value: "owner",
			label: "Owner"
		},
		{
			value: "manager",
			label: "Manager"
		},
		{
			value: "cashier",
			label: "Cashier"
		},
		{
			value: "waiter",
			label: "Waiter"
		},
		{
			value: "kitchen",
			label: "Kitchen"
		}
	];
	return renderTemplate`${session.state === "forbidden" ? renderTemplate`${renderComponent($$result, "PlatformForbidden", $$PlatformForbidden, {})}` : session.state === "ok" ? renderTemplate`${renderComponent($$result, "PlatformShell", $$PlatformShell, {
		"title": `${t("Platform users")} · AmarMenu`,
		"active": "users",
		"user": session.user
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Platform")}`,
		"title": t("Platform users"),
		"description": t("Every account registered on AmarMenu and its roles.")
	})} ${error && renderTemplate`${maybeRenderHead($$result)}<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`}${renderComponent($$result, "Notice", $$Notice, { "message": notice })} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`}<section class="mt-6 grid gap-4 sm:grid-cols-3"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Users on this page")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${users.length}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Super admins on this page")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${superAdminCount}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Suspended on this page")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${suspendedCount}</p> </article> </section> <form method="get" action="/platform-admin/users" class="mt-6 grid gap-3 rounded-md border border-hairline bg-elevated p-4 shadow-whisper md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"> ${renderComponent($$result, "FormField", $$FormField, { "label": t("Search") }, { "default": ($$result) => renderTemplate` <input name="q"${addAttribute(search, "value")}${addAttribute(t("Name, email or phone"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Status") }, { "default": ($$result) => renderTemplate` <select name="status"${addAttribute(inputClass, "class")}> <option value=""${addAttribute(statusFilter === "", "selected")}>${t("All statuses")}</option> <option value="active"${addAttribute(statusFilter === "active", "selected")}>${t("Active")}</option> <option value="suspended"${addAttribute(statusFilter === "suspended", "selected")}>${t("Suspended")}</option> </select> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Role") }, { "default": ($$result) => renderTemplate` <select name="role"${addAttribute(inputClass, "class")}> ${roleOptions.map((option) => renderTemplate`<option${addAttribute(option.value, "value")}${addAttribute(roleFilter === option.value, "selected")}>${t(option.label)}</option>`)} </select> ` })} <div class="flex items-end gap-2"> <button class="inline-flex h-9 items-center rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Apply")} </button> <a href="/platform-admin/users" class="inline-flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Reset")} </a> </div> </form> <div class="mt-4 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[1040px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("User")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Email")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Role")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Status")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Last login")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Action")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${users.length === 0 && !loadError && renderTemplate`<tr> <td class="px-4 py-8 text-center text-sm text-mute" colspan="6">${t("No users match this filter.")}</td> </tr>`} ${users.map((user) => {
		const isSelf = user.id === session.user.id;
		const nextStatus = user.status === "active" ? "suspended" : "active";
		return renderTemplate`<tr> <td class="px-4 py-3"> <div class="flex items-center gap-3"> <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-hairline bg-canvas text-xs font-medium text-ink"> ${initials(user.name)} </span> <div> <div class="font-medium text-ink">${user.name}</div> ${user.phone && renderTemplate`<div class="mt-0.5 font-mono text-xs text-mute">${user.phone}</div>`} </div> </div> </td> <td class="px-4 py-3 text-body">${user.email}</td> <td class="px-4 py-3"> <div class="flex flex-wrap items-center gap-1.5"> ${user.is_super_admin && renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, {
			"label": "Super admin",
			"tone": "positive"
		})}`} ${user.memberships.map((membership) => renderTemplate`<span class="inline-flex items-center rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-xs text-body"> ${t(roleLabel(membership.role))}${membership.restaurant ? ` · ${membership.restaurant.name}` : ""} </span>`)} ${!user.is_super_admin && user.memberships.length === 0 && renderTemplate`<span class="text-xs text-mute">${t("No workspace role")}</span>`} </div> </td> <td class="px-4 py-3"> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": user.status })} </td> <td class="px-4 py-3 text-body"> ${user.last_login_at ? formatDateTime(user.last_login_at) : t("Never")} </td> <td class="px-4 py-3"> ${isSelf ? renderTemplate`<span class="text-xs font-medium text-mute">${t("You")}</span>` : renderTemplate`<div class="flex flex-wrap items-center gap-x-3 gap-y-2"> <form method="post" action="/api/platform/users"${addAttribute(user.status === "active" ? t("Suspend user") : t("Activate user"), "data-confirm-title")}${addAttribute(user.status === "active" ? `${t("Suspend")} ${user.name}? ${t("They will be signed out and blocked from logging in.")}` : `${t("Reactivate")} ${user.name}? ${t("They will be able to log in again.")}`, "data-confirm")}${addAttribute(user.status === "active" ? t("Suspend") : t("Activate"), "data-confirm-label")}${addAttribute(user.status === "active" ? "danger" : "default", "data-confirm-tone")}> <input type="hidden" name="intent" value="update_user"> <input type="hidden" name="id"${addAttribute(user.id, "value")}> <input type="hidden" name="status"${addAttribute(nextStatus, "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> <button${addAttribute(user.status === "active" ? "text-xs font-medium text-error hover:text-error-deep hover:underline" : "text-xs font-medium text-link hover:text-link-deep hover:underline", "class")}> ${user.status === "active" ? t("Suspend") : t("Activate")} </button> </form> <form method="post" action="/api/platform/users"${addAttribute(user.is_super_admin ? t("Remove super admin") : t("Grant super admin"), "data-confirm-title")}${addAttribute(user.is_super_admin ? `${t("Remove platform super admin access from")} ${user.name}?` : `${t("Give")} ${user.name} ${t("full platform super admin access?")}`, "data-confirm")}${addAttribute(user.is_super_admin ? t("Remove access") : t("Grant access"), "data-confirm-label")}${addAttribute(user.is_super_admin ? "danger" : "default", "data-confirm-tone")}> <input type="hidden" name="intent" value="update_user"> <input type="hidden" name="id"${addAttribute(user.id, "value")}> <input type="hidden" name="is_super_admin"${addAttribute(user.is_super_admin ? "false" : "true", "value")}> <input type="hidden" name="return_to"${addAttribute(returnTo, "value")}> <button class="text-xs font-medium text-link hover:text-link-deep hover:underline"> ${user.is_super_admin ? t("Remove super admin") : t("Make super admin")} </button> </form> </div>`} </td> </tr>`;
	})} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/platform-admin/users",
		"params": {
			q: search,
			status: statusFilter,
			role: roleFilter
		},
		"nextCursor": usersMeta.next_cursor,
		"prevCursor": usersMeta.prev_cursor,
		"perPage": usersMeta.per_page,
		"itemCount": users.length,
		"ariaLabel": "User pagination"
	})} ` })}` : null}`;
}, "/src/pages/platform-admin/users.astro", void 0);
var $$file = "/app/src/pages/platform-admin/users.astro";
var $$url = "/platform-admin/users";
// \0virtual:astro:page:src/pages/platform-admin/users@_@astro
var page = () => users_exports;
export { page };
