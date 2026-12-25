import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, j as renderSlot } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, c as renderScript, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, s as $$Layout, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as $$NavIcon } from "./PageHeader_4sq_J67z.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { c as formatDateTime, f as initials, l as formatMoney, y as roleLabel } from "./ui_DcJEgFmU.mjs";
import { r as fetchRestaurantNotifications, t as fetchPlacedOrderCount } from "./dashboard_D7KR1hzr.mjs";
// src/components/DashboardShell.astro
createAstro("https://astro.build");
var $$DashboardShell = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$DashboardShell;
	const { title, active, user, memberships, selected = null } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const activeMemberships = memberships.filter((m) => m.status === "active");
	const restaurantNotifications = selected?.role === "owner" ? await fetchRestaurantNotifications(Astro.cookies, selected.restaurant.id) : null;
	const notificationItems = restaurantNotifications?.data.items ?? [];
	const unreadCount = restaurantNotifications?.data.unread_count ?? 0;
	const notificationError = restaurantNotifications?.error ? t("Could not load notifications.") : null;
	const notificationEndpoint = selected ? `/api/dashboard/notifications?restaurant=${encodeURIComponent(selected.restaurant.id)}` : "";
	const notificationHref = selected ? `/dashboard/subscription?restaurant=${encodeURIComponent(selected.restaurant.id)}#payment-history` : "/dashboard/subscription";
	const placedOrderCount = selected ? await fetchPlacedOrderCount(Astro.cookies, selected.restaurant.id) : 0;
	const ordersCountEndpoint = selected ? `/api/dashboard/orders-count?restaurant=${encodeURIComponent(selected.restaurant.id)}` : "";
	const notificationTarget = (item) => item.type === "order.placed" && item.order_id ? `/dashboard/orders/${encodeURIComponent(item.order_id)}?restaurant=${encodeURIComponent(selected?.restaurant.id ?? "")}` : notificationHref;
	const renewalReminderDescription = (item) => {
		return `${item.days_remaining === 0 ? t("Subscription expires today") : item.days_remaining === 1 ? t("Subscription expires tomorrow") : item.days_remaining === 7 ? t("Subscription expires in 7 days") : item.days_remaining === 30 ? t("Subscription expires in 30 days") : t("Subscription renewal reminder")}${item.plan_name ? ` · ${item.plan_name}` : ""}${item.subscription_expires_at ? ` · ${formatDateTime(item.subscription_expires_at)}` : ""}`;
	};
	const orderNotificationDescription = (item) => {
		return [
			item.fulfillment_type === "dine_in" ? `${t("Dine-in")}${item.table_name ? ` · ${item.table_name}` : ""}` : t("Takeaway"),
			item.items_count != null ? `${item.items_count} ${t("items")}` : "",
			item.total ? formatMoney(item.total, item.currency || "BDT") : ""
		].filter(Boolean).join(" · ");
	};
	const restaurantParam = selected ? `?restaurant=${encodeURIComponent(selected.restaurant.id)}` : "";
	const href = (path) => `${path}${restaurantParam}`;
	const pathname = Astro.url.pathname;
	const role = selected?.role ?? "";
	const canViewKitchen = [
		"owner",
		"manager",
		"kitchen"
	].includes(role);
	const canViewServing = [
		"owner",
		"manager",
		"waiter"
	].includes(role);
	const canManageBills = [
		"owner",
		"manager",
		"cashier"
	].includes(role);
	const workspaceLinks = [
		{
			key: "overview",
			label: "Overview",
			icon: "overview",
			href: href("/dashboard")
		},
		{
			key: "orders",
			label: "Orders",
			icon: "orders",
			href: href("/dashboard/orders")
		},
		...canViewKitchen ? [{
			key: "kitchen",
			label: "Kitchen",
			icon: "orders",
			href: href("/dashboard/kitchen")
		}] : [],
		...canViewServing ? [{
			key: "serving",
			label: "Serving",
			icon: "tables",
			href: href("/dashboard/serving")
		}] : [],
		{
			key: "products",
			label: "Menu & Products",
			icon: "products",
			href: href("/dashboard/products")
		},
		{
			key: "categories",
			label: "Categories",
			icon: "categories",
			href: href("/dashboard/categories")
		},
		{
			key: "tables",
			label: "Tables & QR",
			icon: "tables",
			href: href("/dashboard/tables")
		},
		...canManageBills ? [{
			key: "bills",
			label: "Bills",
			icon: "payments",
			href: href("/dashboard/bills")
		}] : []
	];
	const managementLinks = [
		...selected && (user.is_super_admin === true || ["owner", "manager"].includes(role)) ? [{
			key: "reports",
			label: "Reports",
			icon: "reports",
			href: href("/dashboard/reports")
		}] : [],
		{
			key: "staff",
			label: "Staff",
			icon: "staff",
			href: href("/dashboard/staff")
		},
		{
			key: "settings",
			label: "Settings",
			icon: "settings",
			href: href("/dashboard/settings")
		},
		{
			key: "subscription",
			label: "Subscription",
			icon: "subscription",
			href: href("/dashboard/subscription")
		}
	];
	const allLinks = [...workspaceLinks, ...managementLinks];
	const linkClass = (key) => `flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm transition-colors ${key === active ? "bg-hairline-soft font-medium text-ink" : "text-body hover:bg-hairline-soft hover:text-ink"}`;
	return renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": title,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<header class="sticky top-0 z-30 border-b border-hairline bg-canvas/90 backdrop-blur"> <div class="flex h-14 items-center justify-between gap-4 px-4 md:px-6"> <div class="flex min-w-0 items-center gap-3"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> ${selected && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <span class="hidden h-4 w-px bg-hairline sm:block"></span> <span class="hidden min-w-0 items-center gap-2 text-sm text-body sm:flex"> <span class="truncate font-medium text-ink">${selected.restaurant.name}</span> <span class="font-mono text-xs text-mute">· ${t(roleLabel(selected.role))}</span> </span> ` })}`} </div> <div class="flex items-center gap-2"> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} ${selected?.role === "owner" && renderTemplate`<div class="relative" data-restaurant-notifications${addAttribute(notificationEndpoint, "data-notifications-endpoint")}${addAttribute(selected.restaurant.id, "data-restaurant-id")}> <button type="button" data-notifications-toggle${addAttribute(unreadCount > 0 ? `${t("Notifications")} (${unreadCount} ${t("unread")})` : t("Notifications"), "aria-label")} aria-haspopup="true" aria-expanded="false" aria-controls="restaurant-notifications-menu" class="relative inline-flex h-8 w-8 items-center justify-center rounded-sm border border-hairline bg-elevated text-ink transition-colors hover:bg-hairline-soft"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"></path> <path d="M13.7 21a2 2 0 0 1-3.4 0"></path> </svg> <span data-notifications-badge${addAttribute(["absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-error px-1 font-mono text-[10px] font-semibold leading-4 text-white", unreadCount === 0 ? "hidden" : ""], "class:list")}> ${unreadCount > 9 ? "9+" : unreadCount} </span> </button> <div id="restaurant-notifications-menu" data-notifications-menu class="absolute right-0 top-10 z-40 hidden w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-hairline bg-elevated shadow-floating"> <div class="flex items-center justify-between gap-3 border-b border-hairline px-4 py-3"> <div> <p class="text-sm font-semibold tracking-[-0.28px] text-ink">${t("Notifications")}</p> <p class="mt-0.5 font-mono text-[11px] text-mute" data-notifications-unread>${unreadCount} ${t("unread")}</p> </div> <button type="button" data-notifications-read-all${addAttribute(["text-xs font-medium text-link hover:text-link-deep hover:underline", unreadCount === 0 && "hidden"], "class:list")}> ${t("Mark all read")} </button> </div> <p${addAttribute(["border-b border-error/20 bg-error/5 px-4 py-2 text-xs text-error", !notificationError && "hidden"], "class:list")} data-notifications-error role="alert"> ${notificationError} </p> <div class="max-h-80 divide-y divide-hairline overflow-y-auto" data-notifications-list> ${notificationItems.length === 0 && !notificationError && renderTemplate`<div class="px-4 py-8 text-center" data-notifications-empty> <p class="text-sm font-medium text-ink">${t("No notifications yet")}</p> <p class="mt-1 text-xs text-mute">${t("New order alerts and payment updates will appear here.")}</p> </div>`} ${notificationItems.map((item) => renderTemplate`<div class="flex items-start gap-2.5 px-4 py-3 hover:bg-hairline-soft"> <span${addAttribute(["mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", !item.read_at ? "bg-link" : "bg-hairline"], "class:list")} aria-hidden="true"${addAttribute(item.id, "data-notification-dot")}></span> <a${addAttribute(notificationTarget(item), "href")}${addAttribute(["min-w-0 flex-1", !item.read_at && "bg-link-soft/20"], "class:list")}${addAttribute(item.id, "data-notification-item")}${addAttribute(notificationTarget(item), "data-notification-href")}> <p class="truncate text-sm font-medium text-ink"> ${item.type === "order.placed" ? `${t("New order")} ${item.order_number ?? ""}`.trim() : item.type === "subscription.renewal_reminder" ? t("Subscription renewal reminder") : item.restaurant_name} </p> ${item.type === "order.placed" ? renderTemplate`<p class="mt-0.5 text-xs text-body">${orderNotificationDescription(item)}</p>` : item.type === "subscription.renewal_reminder" ? renderTemplate`<p class="mt-0.5 text-xs text-body">${renewalReminderDescription(item)}</p>` : renderTemplate`<p class="mt-0.5 text-xs text-body">${t(item.type === "subscription_payment.verified" ? "Payment verified" : item.type === "subscription_payment.rejected" ? "Payment rejected" : "Payment submitted")}${item.plan_name ? ` ${t("for")} ${item.plan_name}` : ""}${item.amount ? ` — ${item.currency} ${item.amount}` : ""}${item.method ? ` ${t("via")} ${t(item.method === "bank_transfer" ? "Bank transfer" : item.method === "bkash" ? "bKash" : "Nagad")}` : ""}</p>`} ${(item.rejection_reason || item.review_notes) && renderTemplate`<p class="mt-1 line-clamp-2 text-xs text-body"> ${item.rejection_reason ? `${t("Reason")}: ${item.rejection_reason}` : item.review_notes} </p>`} <p class="mt-1 font-mono text-[11px] text-mute">${formatDateTime(item.created_at)}</p> </a> ${!item.read_at && renderTemplate`<button type="button"${addAttribute(item.id, "data-notification-read")}${addAttribute(t("Mark as read"), "aria-label")} class="shrink-0 text-xs font-medium text-body hover:text-ink hover:underline"> ${t("Mark as read")} </button>`} </div>`)} </div> <a${addAttribute(notificationHref, "href")} class="block border-t border-hairline px-4 py-2.5 text-center text-xs font-medium text-link hover:text-link-deep hover:underline"> ${t("View subscription payment history")} </a> </div> </div>`} <div class="relative" data-account> <button type="button" data-account-toggle aria-haspopup="true" aria-expanded="false" aria-controls="dashboard-account-menu" class="flex items-center gap-2 rounded-sm px-1 py-1 text-left text-sm text-body transition-colors hover:bg-hairline-soft"> <span class="grid h-8 w-8 place-items-center rounded-full border border-hairline bg-elevated text-xs font-medium text-ink"> ${initials(user.name)} </span> <span class="hidden max-w-[160px] truncate font-medium text-ink md:inline">${user.name}</span> <svg viewBox="0 0 24 24" aria-hidden="true" class="hidden h-3.5 w-3.5 text-mute md:block" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="m6 9 6 6 6-6"></path> </svg> </button> <div id="dashboard-account-menu" data-account-menu class="absolute right-0 top-10 z-40 hidden w-60 overflow-hidden rounded-md border border-hairline bg-elevated shadow-floating"> <div class="border-b border-hairline px-3 py-2.5"> <p class="truncate text-sm font-medium tracking-[-0.28px] text-ink">${user.name}</p> <p class="mt-0.5 truncate text-xs text-mute">${user.email}</p> </div> <div class="p-1.5"> <a${addAttribute(href("/dashboard/settings"), "href")} class="flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4 text-mute" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"></path> <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"></path> </svg> ${t("Settings")} </a> <a${addAttribute(href("/dashboard/subscription"), "href")} class="flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4 text-mute" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <rect x="2" y="5" width="20" height="14" rx="2"></rect> <path d="M2 10h20"></path> </svg> ${t("Subscription")} </a> ${user.is_super_admin && renderTemplate`<a href="/platform-admin" class="flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4 text-mute" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"></path> </svg> ${t("Platform admin")} </a>`} </div> <div class="border-t border-hairline p-1.5"> <form method="post" action="/api/auth/logout"> <button type="submit" class="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> <svg viewBox="0 0 24 24" aria-hidden="true" class="h-4 w-4 text-mute" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"></path> </svg> ${t("Sign out")} </button> </form> </div> </div> </div> </div> </div> <nav${addAttribute(t("Dashboard"), "aria-label")} class="border-t border-hairline px-4 lg:hidden"> <div class="flex gap-1 overflow-x-auto py-1.5"> ${allLinks.map((link) => renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(["inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors", link.key === active ? "bg-hairline-soft font-medium text-ink" : "text-body hover:bg-hairline-soft hover:text-ink"], "class:list")}> ${t(link.label)} ${link.key === "orders" && renderTemplate`<span data-orders-count-badge${addAttribute(["grid min-w-4 place-items-center rounded-full bg-error px-1 font-mono text-[10px] font-semibold leading-4 text-white", placedOrderCount === 0 && "hidden"], "class:list")}> ${placedOrderCount > 9 ? "9+" : placedOrderCount} </span>`} </a>`)} </div> </nav> </header> <div class="grid min-h-[calc(100vh-3.5rem)] lg:grid-cols-[232px_minmax(0,1fr)]"${addAttribute(ordersCountEndpoint, "data-orders-count-endpoint")}${addAttribute(placedOrderCount, "data-orders-count")}> <aside class="hidden border-r border-hairline lg:block"> <div class="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto px-4 py-5"> <div class="rounded-md border border-hairline bg-elevated p-3 shadow-whisper"> <p class="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-mute">${t("Restaurant workspace")}</p> ${selected ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="mt-2 truncate text-sm font-medium text-ink">${selected.restaurant.name}</p> <p class="truncate font-mono text-xs text-mute">/menu/${selected.restaurant.slug}</p> ${activeMemberships.length > 1 && renderTemplate`<form method="get"${addAttribute(pathname, "action")} class="mt-3 flex gap-1.5"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Switch restaurant"),
		"labelClass": "sr-only",
		"class": "min-w-0 flex-1"
	}, { "default": ($$result) => renderTemplate` <select name="restaurant" class="w-full min-w-0 rounded-sm border border-hairline bg-canvas px-2 py-1 text-xs text-ink"> ${activeMemberships.map((m) => renderTemplate`<option${addAttribute(m.restaurant.id, "value")}${addAttribute(m.restaurant.id === selected.restaurant.id, "selected")}> ${m.restaurant.name} </option>`)} </select> ` })} <button class="rounded-sm border border-hairline bg-elevated px-2 py-1 text-xs font-medium text-ink hover:bg-hairline-soft"> ${t("Go")} </button> </form>`} ` })}` : renderTemplate`<p class="mt-2 text-sm text-body">${t("No active restaurant")}</p>`} </div> <p class="mt-5 px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-mute">${t("Workspace")}</p> <nav class="mt-1 space-y-0.5"> ${workspaceLinks.map((link) => renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(linkClass(link.key), "class")}${addAttribute(link.key === active ? "page" : void 0, "aria-current")}> ${renderComponent($$result, "NavIcon", $$NavIcon, { "name": link.icon })} ${t(link.label)} ${link.key === "orders" && renderTemplate`<span data-orders-count-badge${addAttribute(["ml-auto grid min-w-5 place-items-center rounded-full bg-error px-1.5 font-mono text-[10px] font-semibold leading-5 text-white", placedOrderCount === 0 && "hidden"], "class:list")}> ${placedOrderCount > 9 ? "9+" : placedOrderCount} </span>`} </a>`)} </nav> <p class="mt-5 px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-mute">${t("Management")}</p> <nav class="mt-1 space-y-0.5"> ${managementLinks.map((link) => renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(linkClass(link.key), "class")}${addAttribute(link.key === active ? "page" : void 0, "aria-current")}> ${renderComponent($$result, "NavIcon", $$NavIcon, { "name": link.icon })} ${t(link.label)} </a>`)} </nav> ${selected && renderTemplate`<div class="mt-6 border-t border-hairline pt-4"> <a${addAttribute(`/menu/${selected.restaurant.slug}`, "href")} target="_blank" class="flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> ${t("Open public menu ↗")} </a> ${selected.role === "owner" && renderTemplate`<a${addAttribute(`/order/${selected.restaurant.slug}`, "href")} target="_blank" class="flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink"> ${t("Open takeaway page ↗")} </a>`} </div>`} </div> </aside> <main class="min-w-0 px-4 py-8 md:px-6 md:py-10"> ${renderSlot($$result, $$slots["default"])} </main> </div> ` })}${renderScript($$result, "/src/components/DashboardShell.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/components/DashboardShell.astro", void 0);
export { $$DashboardShell as t };
