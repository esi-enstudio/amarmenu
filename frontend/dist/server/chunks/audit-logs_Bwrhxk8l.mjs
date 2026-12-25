import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as $$PlatformShell, t as $$PlatformForbidden } from "./PlatformForbidden_d2L6VkTb.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { a as loadPlatformSession } from "./dashboard_D7KR1hzr.mjs";
import { c as formatDateTime, p as inputClass } from "./ui_DcJEgFmU.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/pages/platform-admin/audit-logs.astro
var audit_logs_exports = /* @__PURE__ */ __exportAll({
	default: () => $$AuditLogs,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$AuditLogs = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$AuditLogs;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const session = await loadPlatformSession(Astro.cookies, isSecureRequest(Astro.request));
	if (session.state === "unauthenticated") return Astro.redirect("/login?next=/platform-admin/audit-logs");
	if (session.state === "forbidden") Astro.response.status = 403;
	const search = (Astro.url.searchParams.get("q") || "").trim();
	const actionFilter = (Astro.url.searchParams.get("action") || "").trim();
	const cursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	let logs = [];
	let logsMeta = parseCursorMeta(null, 25);
	let loadError = null;
	if (session.state === "ok") {
		const params = new URLSearchParams({ per_page: "25" });
		if (search) params.set("q", search);
		if (actionFilter) params.set("action", actionFilter);
		if (cursor) params.set("cursor", cursor);
		const res = await apiFetch(Astro.cookies, `/platform/audit-logs?${params.toString()}`);
		if (res.status >= 200 && res.status < 300) {
			logs = res.body.data ?? [];
			logsMeta = parseCursorMeta(res.body.meta, 25);
		} else loadError = res.body.errors?.[0]?.message || t("Could not load audit logs.");
	}
	const resourceLabel = (log) => {
		const metadata = log.metadata ?? {};
		const pick = (value) => typeof value === "string" && value.trim() !== "" ? value.trim() : null;
		const detail = pick(metadata.name) ?? pick(metadata.email) ?? pick(metadata.transaction_id) ?? log.restaurant?.name ?? log.entity_id;
		const type = log.entity_type.split("\\").pop() || t("Record");
		return detail ? `${type} · ${detail}` : type;
	};
	return renderTemplate`${session.state === "forbidden" ? renderTemplate`${renderComponent($$result, "PlatformForbidden", $$PlatformForbidden, {})}` : session.state === "ok" ? renderTemplate`${renderComponent($$result, "PlatformShell", $$PlatformShell, {
		"title": `${t("Audit logs")} · AmarMenu`,
		"active": "audit-logs",
		"user": session.user
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Platform")}`,
		"title": t("Audit logs"),
		"description": t("Trace important actions across restaurant workspaces and the platform.")
	})} ${loadError && renderTemplate`${maybeRenderHead($$result)}<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`}<form method="get" action="/platform-admin/audit-logs" class="mt-6 grid gap-3 rounded-md border border-hairline bg-elevated p-4 shadow-whisper md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto]"> ${renderComponent($$result, "FormField", $$FormField, { "label": t("Search") }, { "default": ($$result) => renderTemplate` <input name="q"${addAttribute(search, "value")}${addAttribute(t("Action, actor, restaurant or IP"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Exact action") }, { "default": ($$result) => renderTemplate` <input name="action"${addAttribute(actionFilter, "value")}${addAttribute(t("e.g. restaurant.approved"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} <div class="flex items-end gap-2"> <button class="inline-flex h-9 items-center rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Filter")} </button> <a href="/platform-admin/audit-logs" class="inline-flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Reset")} </a> </div> </form> <p class="mt-4 font-mono text-xs text-mute">${logs.length} ${logs.length === 1 ? t("log entry") : t("log entries")}</p> <div class="mt-2 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[980px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Timestamp")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Actor")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Action")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Resource")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Restaurant")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("IP address")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${logs.length === 0 && !loadError && renderTemplate`<tr> <td class="px-4 py-8 text-center text-sm text-mute" colspan="6">${t("No audit log entries match this filter.")}</td> </tr>`} ${logs.map((log) => renderTemplate`<tr> <td class="px-4 py-3 whitespace-nowrap text-body">${formatDateTime(log.created_at)}</td> <td class="px-4 py-3"> <div class="font-medium text-ink">${log.actor?.name ?? t("System")}</div> ${log.actor?.email && renderTemplate`<div class="mt-0.5 text-xs text-mute">${log.actor.email}</div>`} </td> <td class="px-4 py-3 font-mono text-xs text-link-deep">${log.action}</td> <td class="px-4 py-3 text-body">${resourceLabel(log)}</td> <td class="px-4 py-3 text-body">${log.restaurant?.name ?? "—"}</td> <td class="px-4 py-3 font-mono text-xs text-mute">${log.ip_address ?? "—"}</td> </tr>`)} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/platform-admin/audit-logs",
		"params": {
			q: search,
			action: actionFilter
		},
		"nextCursor": logsMeta.next_cursor,
		"prevCursor": logsMeta.prev_cursor,
		"perPage": logsMeta.per_page,
		"itemCount": logs.length,
		"ariaLabel": "Audit log pagination"
	})} ` })}` : null}`;
}, "/src/pages/platform-admin/audit-logs.astro", void 0);
var $$file = "/app/src/pages/platform-admin/audit-logs.astro";
var $$url = "/platform-admin/audit-logs";
// \0virtual:astro:page:src/pages/platform-admin/audit-logs@_@astro
var page = () => audit_logs_exports;
export { page };
