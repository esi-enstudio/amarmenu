import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { t as consumeFormState } from "./form-state_B-GDLPS_.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { f as initials, o as buttonSmallSecondaryClass, y as roleLabel } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/staff.astro
var staff_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Staff,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Staff = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Staff;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error");
	const errorField = Astro.url.searchParams.get("error_field");
	const notice = Astro.url.searchParams.get("notice");
	const cursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	const oldValues = error && rid ? await consumeFormState(Astro.session, `staff_member:${rid}`) : {};
	let members = [];
	let membersMeta = parseCursorMeta(null, 10);
	let memberSummary = {
		total_members: 0,
		active_members: 0
	};
	let loadError = null;
	if (selected) {
		const params = new URLSearchParams({ per_page: "10" });
		if (cursor) params.set("cursor", cursor);
		const [res, summaryRes] = await Promise.all([apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/members?${params.toString()}`), apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/members/summary`)]);
		if (res.status >= 200 && res.status < 300) {
			members = res.body.data ?? [];
			membersMeta = parseCursorMeta(res.body.meta, 10);
		} else loadError = res.body.errors?.[0]?.message || t("Could not load staff members.");
		if (summaryRes.status >= 200 && summaryRes.status < 300) memberSummary = summaryRes.body.data ?? memberSummary;
		else if (!loadError) loadError = summaryRes.body.errors?.[0]?.message || t("Could not load staff members.");
	}
	const canManage = selected?.role === "owner" || selected?.role === "manager";
	const submittedRole = oldValues.role ?? "cashier";
	const roles = [
		"owner",
		"manager",
		"cashier",
		"waiter",
		"kitchen"
	];
	const inlineErrorField = [
		"email",
		"name",
		"role"
	].includes(errorField ?? "") ? errorField : null;
	const noticeMessage = notice === "member_invited" ? t("Invitation sent. The staff member will get access after they accept the invitation.") : notice === "member_added" ? t("Staff member added.") : null;
	const roleHints = {
		owner: "Full access including restaurant settings and billing.",
		manager: "Menu, orders, reports, tables and staff management.",
		cashier: "Orders only — take and review customer orders.",
		waiter: "Orders only — take and review customer orders.",
		kitchen: "Kitchen order view only."
	};
	const selectClass = "rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft";
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Staff")} · AmarMenu`,
		"active": "staff",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Staff")}`,
		"title": t("Staff & permissions"),
		"description": t("Invite team members and control their access.")
	})} ${!selected ? renderTemplate`${maybeRenderHead($$result)}<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to manage staff.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${error && !inlineErrorField && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`} ${noticeMessage && renderTemplate`<p class="mt-4 rounded-sm border border-success/20 bg-success-soft/40 px-3 py-2 text-sm text-success-deep" role="status">${noticeMessage}</p>`} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`} <section class="mt-6 grid gap-4 sm:grid-cols-3"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Team members")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${memberSummary.total_members}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Active access")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${memberSummary.active_members}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Your role")}</p> <p class="mt-2 text-sm font-medium text-ink">${t(roleLabel(selected.role))}</p> <p class="mt-1 text-xs text-mute">${canManage ? t("You can manage team access.") : t("Read-only access.")}</p> </article> </section> ${canManage && renderTemplate`<section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Add team member")}</h2> <p class="mt-1 text-sm text-body">${t("New users receive a password setup link; existing users receive an invitation to join.")}</p> <form method="post" action="/api/staff/action" class="mt-4 grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"> <input type="hidden" name="intent" value="create_member"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Email address"),
		"required": true,
		"error": inlineErrorField === "email" ? error ?? void 0 : void 0,
		"errorId": "staff-email-error"
	}, { "default": ($$result) => renderTemplate` <input name="email" type="email" required${addAttribute(oldValues.email ?? "", "value")} placeholder="member@restaurant.com"${addAttribute(inlineErrorField === "email" ? "true" : void 0, "aria-invalid")}${addAttribute(inlineErrorField === "email" ? "staff-email-error" : void 0, "aria-describedby")}${addAttribute(inlineErrorField === "email" ? `w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft border-error focus:border-error focus:ring-error/20` : "w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Name (optional)"),
		"error": inlineErrorField === "name" ? error ?? void 0 : void 0,
		"errorId": "staff-name-error"
	}, { "default": ($$result) => renderTemplate` <input name="name" type="text" maxlength="255"${addAttribute(oldValues.name ?? "", "value")}${addAttribute(t("Team member"), "placeholder")}${addAttribute(inlineErrorField === "name" ? "true" : void 0, "aria-invalid")}${addAttribute(inlineErrorField === "name" ? "staff-name-error" : void 0, "aria-describedby")}${addAttribute(inlineErrorField === "name" ? `w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft border-error focus:border-error focus:ring-error/20` : "w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Role"),
		"error": inlineErrorField === "role" ? error ?? void 0 : void 0,
		"errorId": "staff-role-error"
	}, { "default": ($$result) => renderTemplate` <select name="role"${addAttribute(inlineErrorField === "role" ? "true" : void 0, "aria-invalid")}${addAttribute(inlineErrorField === "role" ? "staff-role-error" : void 0, "aria-describedby")}${addAttribute(inlineErrorField === "role" ? `w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft border-error focus:border-error focus:ring-error/20` : "w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ${roles.map((role) => renderTemplate`<option${addAttribute(role, "value")}${addAttribute(role === submittedRole, "selected")}>${t(roleLabel(role))}</option>`)} </select> ` })} <div class="flex items-end"> <button${addAttribute(["inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "w-full md:w-auto"], "class:list")}>${t("Add member")}</button> </div> </form> </section>`} <section class="mt-6"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Team members")}</h2> <span class="font-mono text-xs text-mute">${memberSummary.total_members} ${t("people")}</span> </div> <div class="mt-3 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[880px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Team member")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Role")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Email / phone")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Status")}</th> ${canManage && renderTemplate`<th scope="col" class="px-4 py-3 font-medium">${t("Action")}</th>`} </tr> </thead> <tbody class="divide-y divide-hairline"> ${members.length === 0 && !loadError && renderTemplate`<tr><td class="px-4 py-8 text-center text-sm text-mute"${addAttribute(canManage ? 5 : 4, "colspan")}>${t("No staff members found.")}</td></tr>`} ${members.map((member) => renderTemplate`<tr> <td class="px-4 py-3"> <div class="flex items-center gap-3"> <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-hairline bg-canvas text-xs font-medium text-ink"> ${initials(member.user?.name ?? (member.invitation_pending ? t("Invited member") : t("Member")))} </span> <div> <div class="font-medium text-ink">${member.user?.name ?? (member.invitation_pending ? t("Invited member") : t("Team member"))}</div> ${member.user?.id === user.id && renderTemplate`<div class="mt-0.5 text-xs text-mute">${t("You")}</div>`} </div> </div> </td> <td class="px-4 py-3"> ${canManage ? renderTemplate`<form method="post" action="/api/staff/action" class="flex items-center gap-2"> <input type="hidden" name="intent" value="update_member"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(member.id, "value")}> <input type="hidden" name="status"${addAttribute(member.status, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": `${t("Role for")} ${member.user?.name ?? t("member")}`,
		"labelClass": "sr-only",
		"class": "inline-flex"
	}, { "default": ($$result) => renderTemplate` <select name="role"${addAttribute(selectClass, "class")}> ${roles.map((role) => renderTemplate`<option${addAttribute(role, "value")}${addAttribute(role === member.role, "selected")}>${t(roleLabel(role))}</option>`)} </select> ` })} <button${addAttribute(buttonSmallSecondaryClass, "class")}>${t("Save")}</button> </form>` : renderTemplate`<span class="text-body">${t(roleLabel(member.role))}</span>`} </td> <td class="px-4 py-3"> <div class="text-ink">${member.user?.email ?? "—"}</div> ${member.user?.phone && renderTemplate`<div class="mt-0.5 font-mono text-xs text-mute">${member.user.phone}</div>`} </td> <td class="px-4 py-3"> ${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": member.invitation_pending ? t("Invitation pending") : member.status,
		"tone": member.status === "active" ? "positive" : "warning"
	})} </td> ${canManage && renderTemplate`<td class="px-4 py-3"> <div class="flex flex-wrap items-center gap-2"> ${!member.invitation_pending && renderTemplate`<form method="post" action="/api/staff/action"> <input type="hidden" name="intent" value="update_member"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(member.id, "value")}> <input type="hidden" name="role"${addAttribute(member.role, "value")}> <input type="hidden" name="status"${addAttribute(member.status === "active" ? "inactive" : "active", "value")}> <button class="text-xs font-medium text-link hover:text-link-deep hover:underline"> ${member.status === "active" ? t("Deactivate") : t("Activate")} </button> </form>`} <form method="post" action="/api/staff/action"${addAttribute(t("Remove team member"), "data-confirm-title")}${addAttribute(t("Remove this member from the restaurant?"), "data-confirm")}${addAttribute(t("Remove"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="delete_member"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="id"${addAttribute(member.id, "value")}> <button class="text-xs font-medium text-error hover:text-error-deep hover:underline">${t("Remove")}</button> </form> </div> </td>`} </tr>`)} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/staff",
		"params": { restaurant: rid },
		"nextCursor": membersMeta.next_cursor,
		"prevCursor": membersMeta.prev_cursor,
		"perPage": membersMeta.per_page,
		"itemCount": members.length,
		"ariaLabel": "Staff pagination"
	})} </section> <section class="mt-6 grid gap-4 md:grid-cols-2"> ${roles.map((role) => renderTemplate`<article class="rounded-md border border-hairline bg-elevated p-4 shadow-whisper"> <h3 class="text-sm font-semibold text-ink">${t(roleLabel(role))}</h3> <p class="mt-1 text-sm text-body">${t(roleHints[role])}</p> </article>`)} </section> ` })}`}` })}${renderScript($$result, "/src/pages/dashboard/staff.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/staff.astro", void 0);
var $$file = "/app/src/pages/dashboard/staff.astro";
var $$url = "/dashboard/staff";
// \0virtual:astro:page:src/pages/dashboard/staff@_@astro
var page = () => staff_exports;
export { page };
