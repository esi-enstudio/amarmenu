import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, j as renderSlot } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, c as renderScript, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, s as $$Layout, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
import { c as formatDateTime, f as initials, h as paymentMethodLabel } from "./ui_DcJEgFmU.mjs";
import { n as fetchPlatformNotifications } from "./dashboard_D7KR1hzr.mjs";
import { n as $$NavIcon } from "./PageHeader_4sq_J67z.mjs";
// src/lib/platform-notifications.ts
function platformNotificationHref(type) {
	if (type === "restaurant.registered") return "/platform-admin/restaurants?status=pending";
	if (type === "subscription_payment.submitted") return "/platform-admin/payments";
	return "/platform-admin";
}
// src/components/PlatformShell.astro
createAstro("https://astro.build");
var $$PlatformShell = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$PlatformShell;
	const { title, active, user } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const notifications = await fetchPlatformNotifications(Astro.cookies);
	const unreadCount = notifications.unread_count;
	const notificationItems = notifications.items;
	const currentPath = Astro.url.pathname + Astro.url.search;
	const links = [
		{
			key: "overview",
			label: "Overview",
			icon: "overview",
			href: "/platform-admin"
		},
		{
			key: "restaurants",
			label: "Restaurants",
			icon: "restaurants",
			href: "/platform-admin/restaurants"
		},
		{
			key: "plans",
			label: "Subscription Plans",
			icon: "plans",
			href: "/platform-admin/plans"
		},
		{
			key: "payments",
			label: "Payments",
			icon: "payments",
			href: "/platform-admin/payments"
		},
		{
			key: "users",
			label: "Users",
			icon: "users",
			href: "/platform-admin/users"
		},
		{
			key: "audit-logs",
			label: "Audit Logs",
			icon: "audit",
			href: "/platform-admin/audit-logs"
		},
		{
			key: "settings",
			label: "Platform Settings",
			icon: "settings",
			href: "/platform-admin/settings"
		}
	];
	const linkClass = (key) => `flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm transition-colors ${key === active ? "bg-hairline-soft font-medium text-ink" : "text-body hover:bg-hairline-soft hover:text-ink"}`;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": title,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<header class="sticky top-0 z-30 border-b border-hairline bg-canvas/90 backdrop-blur"> <div class="flex h-14 items-center justify-between gap-4 px-4 md:px-6"> <div class="flex min-w-0 items-center gap-3"> <a href="/platform-admin" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <span class="hidden h-4 w-px bg-hairline sm:block"></span> <span class="hidden items-center gap-2 text-sm text-body sm:flex"> <span class="font-medium text-ink">${t("Platform admin")}</span> <span class="font-mono text-xs text-mute">· ${t("super admin")}</span> </span> </div> <div class="flex items-center gap-2"> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} <div class="relative" data-account> <button type="button" data-account-toggle aria-haspopup="true" aria-expanded="false" aria-controls="platform-account-menu" class="flex items-center gap-2 rounded-sm px-1 py-1 text-left text-sm text-body transition-colors hover:bg-hairline-soft"> <span class="grid h-8 w-8 place-items-center rounded-full border border-hairline bg-elevated text-xs font-medium text-ink"> ${initials(user.name)} </span> <span class="hidden max-w-[160px] truncate font-medium text-ink md:inline">${user.name}</span> <svg viewBox="0 0 24 24" aria-hidden="true" class="hidden h-3.5 w-3.5 text-mute md:block" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="m6 9 6 6 6-6"></path> </svg> </button> <div id="platform-account-menu" data-account-menu class="absolute right-0 top-10 z-40 hidden w-60 overflow-hidden rounded-md border border-hairline bg-elevated shadow-floating"> <div class="border-b border-hairline px-3 py-2.5"> <p class="truncate text-sm font-medium tracking-[-0.28px] text-ink">${user.name}</p> <p class="mt-0.5 truncate text-xs text-mute">${user.email}</p> </div> <div class="p-1.5"> <a href="/dashboard" class="flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4 text-mute" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6M3 9h18"></path> </svg> ${t("Restaurant dashboard")} </a> </div> <div class="border-t border-hairline p-1.5"> <form method="post" action="/api/auth/logout"> <button type="submit" class="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4 text-mute" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"></path> </svg> ${t("Sign out")} </button> </form> </div> </div> </div> <div class="relative" data-notifications data-notifications-endpoint="/api/platform/notifications"> <button type="button" data-notifications-toggle${addAttribute(unreadCount > 0 ? `${t("Notifications")} (${unreadCount} ${t("unread")})` : t("Notifications"), "aria-label")} aria-haspopup="true" aria-expanded="false" aria-controls="platform-notifications-menu" class="relative inline-flex h-8 w-8 items-center justify-center rounded-sm border border-hairline bg-elevated text-ink transition-colors hover:bg-hairline-soft"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"></path> <path d="M13.7 21a2 2 0 0 1-3.4 0"></path> </svg> <span data-notifications-badge${addAttribute(["absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-error px-1 font-mono text-[10px] font-semibold leading-4 text-white", unreadCount === 0 ? "hidden" : ""], "class:list")}> ${unreadCount > 9 ? "9+" : unreadCount} </span> </button> <div id="platform-notifications-menu" data-notifications-menu class="absolute right-0 top-10 z-40 hidden w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-hairline bg-elevated shadow-floating"> <div class="flex items-center justify-between gap-3 border-b border-hairline px-4 py-3"> <div> <p class="text-sm font-semibold tracking-[-0.28px] text-ink">${t("Notifications")}</p> <p class="mt-0.5 font-mono text-[11px] text-mute" data-notifications-unread>${unreadCount} ${t("unread")}</p> </div> <form method="post" action="/api/platform/notifications"${addAttribute([unreadCount === 0 && "hidden"], "class:list")} data-notifications-read-all> <input type="hidden" name="intent" value="read_all"> <input type="hidden" name="next"${addAttribute(currentPath, "value")}> <button class="text-xs font-medium text-link hover:text-link-deep hover:underline">${t("Mark all read")}</button> </form> </div> <div class="max-h-80 divide-y divide-hairline overflow-y-auto" data-notifications-list> ${notificationItems.length === 0 && renderTemplate`<div class="px-4 py-8 text-center"> <p class="text-sm font-medium text-ink">${t("No notifications yet")}</p> <p class="mt-1 text-xs text-mute">${t("New restaurant registrations will appear here.")}</p> </div>`} ${notificationItems.map((item) => renderTemplate`<div${addAttribute(["cursor-pointer px-4 py-3 hover:bg-hairline-soft", !item.read_at && "bg-link-soft/20"], "class:list")}${addAttribute(item.id, "data-notification-item")}${addAttribute(platformNotificationHref(item.type), "data-notification-href")}> <div class="flex items-start gap-2.5"> <span${addAttribute(["mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", !item.read_at ? "bg-link" : "bg-hairline"], "class:list")} aria-hidden="true"></span> <div class="min-w-0 flex-1"> <p class="truncate text-sm font-medium text-ink">${item.restaurant_name ?? t("Platform notification")}</p> <p class="mt-0.5 text-xs text-body"> ${item.type === "restaurant.registered" ? `${t("New restaurant onboarded")}${item.owner_name ? ` ${t("by")} ${item.owner_name}` : ""}` : item.type === "subscription_payment.submitted" ? `${t("Payment submitted")}${item.plan_name ? ` ${t("for")} ${item.plan_name}` : ""}${item.amount ? ` — ${item.currency ?? "BDT"} ${item.amount}` : ""}${item.method ? ` ${t("via")} ${t(paymentMethodLabel(item.method))}` : ""}` : t("Platform update")} </p> <p class="mt-1 font-mono text-[11px] text-mute">${formatDateTime(item.created_at)}</p> <div class="mt-2 flex flex-wrap items-center gap-3"> ${item.type === "restaurant.registered" && renderTemplate`<a${addAttribute(platformNotificationHref(item.type), "href")} class="text-xs font-medium text-link hover:text-link-deep hover:underline"> ${t("Review restaurant →")} </a>`} ${item.type === "subscription_payment.submitted" && renderTemplate`<a${addAttribute(platformNotificationHref(item.type), "href")} class="text-xs font-medium text-link hover:text-link-deep hover:underline"> ${t("Review payment →")} </a>`} ${!item.read_at && renderTemplate`<form method="post" action="/api/platform/notifications"> <input type="hidden" name="intent" value="read"> <input type="hidden" name="notification_id"${addAttribute(item.id, "value")}> <input type="hidden" name="next"${addAttribute(currentPath, "value")}> <button class="text-xs font-medium text-body hover:text-ink hover:underline">${t("Mark as read")}</button> </form>`} </div> </div> </div> </div>`)} </div> </div> </div> </div> </div> <nav${addAttribute(t("Platform admin"), "aria-label")} class="border-t border-hairline px-4 lg:hidden"> <div class="flex gap-1 overflow-x-auto py-1.5"> ${links.map((link) => renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(["whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors", link.key === active ? "bg-hairline-soft font-medium text-ink" : "text-body hover:bg-hairline-soft hover:text-ink"], "class:list")}> ${t(link.label)} </a>`)} </div> </nav> </header> <div class="grid lg:grid-cols-[232px_minmax(0,1fr)]"> <aside class="hidden border-r border-hairline lg:block"> <div class="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto px-4 py-5"> <div class="rounded-md border border-hairline bg-elevated p-3 shadow-whisper"> <p class="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-mute">${t("Platform")}</p> <p class="mt-2 flex items-center gap-2 text-sm font-medium text-ink"> ${renderComponent($$result, "NavIcon", $$NavIcon, {
		"name": "platform",
		"class": "h-4 w-4 text-link"
	})} ${t("Super admin")} </p> </div> <nav class="mt-5 space-y-0.5"> ${links.map((link) => renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(linkClass(link.key), "class")}${addAttribute(link.key === active ? "page" : void 0, "aria-current")}> ${renderComponent($$result, "NavIcon", $$NavIcon, { "name": link.icon })} ${t(link.label)} </a>`)} </nav> </div> </aside> <main class="min-w-0 px-4 py-8 md:px-6 md:py-10"> ${renderSlot($$result, $$slots["default"])} </main> </div> ` })}${renderScript($$result, "/src/components/PlatformShell.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/components/PlatformShell.astro", void 0);
// src/components/PlatformForbidden.astro
createAstro("https://astro.build");
var $$PlatformForbidden = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$PlatformForbidden;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("Forbidden")} · AmarMenu`,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<main class="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center"> <div class="flex w-full items-center justify-between gap-4"> <a href="/" class="inline-flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} </div> <p class="eyebrow mt-8 text-mute">${t("Platform admin")}</p> <h1 class="heading-lg mt-2 text-ink">${t("Forbidden")}</h1> <p class="mt-3 text-sm text-body">${t("Super admin access is required to open this page.")}</p> <a href="/dashboard" class="mt-8 inline-flex h-10 items-center rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${t("Go to dashboard")} </a> </main> ` })}`;
}, "/src/components/PlatformForbidden.astro", void 0);
export { $$PlatformShell as n, $$PlatformForbidden as t };
