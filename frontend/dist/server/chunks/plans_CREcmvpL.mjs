import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as $$PlatformShell, t as $$PlatformForbidden } from "./PlatformForbidden_d2L6VkTb.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$Notice } from "./Notice_3OddJ6ij.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { a as loadPlatformSession } from "./dashboard_D7KR1hzr.mjs";
import { l as formatMoney, n as buttonPrimaryClass, o as buttonSmallSecondaryClass, p as inputClass, t as billingPeriodLabel, v as planLimitLabel } from "./ui_DcJEgFmU.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as PLAN_FEATURES, r as planFeatureEnabled, t as DEFAULT_PLAN_FEATURES } from "./plan-features_4El-65DB.mjs";
// src/pages/platform-admin/plans.astro
var plans_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Plans,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Plans = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Plans;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const session = await loadPlatformSession(Astro.cookies, isSecureRequest(Astro.request));
	if (session.state === "unauthenticated") return Astro.redirect("/login?next=/platform-admin/plans");
	if (session.state === "forbidden") Astro.response.status = 403;
	let plans = [];
	let loadError = null;
	if (session.state === "ok") {
		const res = await apiFetch(Astro.cookies, "/platform/plans");
		if (res.status >= 200 && res.status < 300) plans = res.body.data ?? [];
		else loadError = res.body.errors?.[0]?.message || t("Could not load plans.");
	}
	const error = Astro.url.searchParams.get("error");
	const notice = Astro.url.searchParams.get("notice");
	const sorted = [...plans].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
	const activeCount = sorted.filter((plan) => plan.is_active).length;
	const subscriberCount = sorted.reduce((sum, plan) => sum + plan.restaurants_count, 0);
	const periods = [
		{
			value: "monthly",
			label: "Monthly"
		},
		{
			value: "yearly",
			label: "Yearly"
		},
		{
			value: "one_time",
			label: "One-time"
		}
	];
	return renderTemplate`${session.state === "forbidden" ? renderTemplate`${renderComponent($$result, "PlatformForbidden", $$PlatformForbidden, {})}` : session.state === "ok" ? renderTemplate`${renderComponent($$result, "PlatformShell", $$PlatformShell, {
		"title": `${t("Subscription plans")} · AmarMenu`,
		"active": "plans",
		"user": session.user
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Platform")}`,
		"title": t("Subscription plans"),
		"description": t("Define what each restaurant plan includes and how it is priced.")
	})} ${error && renderTemplate`${maybeRenderHead($$result)}<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${error}</p>`}${renderComponent($$result, "Notice", $$Notice, { "message": notice })} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`}<section class="mt-6 grid gap-4 sm:grid-cols-3"> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Total plans")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${sorted.length}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Active plans")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${activeCount}</p> </article> <article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <p class="text-xs text-mute">${t("Restaurant subscriptions")}</p> <p class="mt-2 text-3xl font-semibold tracking-[-1.2px] text-ink">${subscriberCount}</p> </article> </section> <section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Create a plan")}</h2> <p class="mt-1 text-sm text-body">${t("New active plans become available to restaurant owners immediately.")}</p> <form method="post" action="/api/platform/plans" class="mt-4 grid gap-4 md:grid-cols-2"> <input type="hidden" name="intent" value="create_plan"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Plan name"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(t("e.g. Standard"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Slug (optional)") }, { "default": ($$result) => renderTemplate` <input name="slug" maxlength="255"${addAttribute(t("generated from the name"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Price (BDT)"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="price" type="number" min="0" step="0.01" value="0" required${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Billing period") }, { "default": ($$result) => renderTemplate` <select name="billing_period"${addAttribute(inputClass, "class")}> ${periods.map((period) => renderTemplate`<option${addAttribute(period.value, "value")}>${t(period.label)}</option>`)} </select> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Max menu products") }, { "default": ($$result) => renderTemplate` <input name="max_products" type="number" min="0"${addAttribute(t("Unlimited"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Max dine-in tables") }, { "default": ($$result) => renderTemplate` <input name="max_tables" type="number" min="0"${addAttribute(t("Unlimited"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Max staff accounts") }, { "default": ($$result) => renderTemplate` <input name="max_staff" type="number" min="0"${addAttribute(t("Unlimited"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Max images per product"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="max_images_per_product" type="number" min="1" value="1" required${addAttribute(inputClass, "class")}> ` })} <fieldset class="md:col-span-2"> <legend class="text-sm font-medium text-ink">${t("Plan features")}</legend> <div class="mt-2 grid gap-2 sm:grid-cols-2"> ${PLAN_FEATURES.map((feature) => renderTemplate`${renderComponent($$result, "FormField", $$FormField, {
		"label": t(feature.label),
		"hint": t(feature.description),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-start gap-2 text-sm text-body",
		"labelClass": "text-sm text-body"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="feature_flags[]"${addAttribute(feature.key, "value")}${addAttribute(DEFAULT_PLAN_FEATURES[feature.key], "checked")}> ` })}`)} </div> </fieldset> ${renderComponent($$result, "FormField", $$FormField, { "label": t("Display order") }, { "default": ($$result) => renderTemplate` <input name="sort_order" type="number" min="0"${addAttribute(sorted.length + 1, "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Description"),
		"class": "block text-sm md:col-span-2"
	}, { "default": ($$result) => renderTemplate` <input name="description" maxlength="2000"${addAttribute(t("Short summary shown to restaurants"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Features (one per line)"),
		"class": "block text-sm md:col-span-2"
	}, { "default": ($$result) => renderTemplate` <textarea name="features" rows="4"${addAttribute(`${t("Unlimited menu products")}\n${t("Reports and staff access")}`, "placeholder")}${addAttribute(inputClass, "class")}></textarea> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Available to restaurants"),
		"layout": "inline",
		"controlFirst": true
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="is_active" checked> ` })} <div class="flex justify-end"> <button${addAttribute(buttonPrimaryClass, "class")}>${t("Create plan")}</button> </div> </form> </section> <section class="mt-8"> <div class="flex items-center justify-between gap-3"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Plans")}</h2> <span class="font-mono text-xs text-mute">${sorted.length} ${t("plans")}</span> </div> ${sorted.length === 0 && !loadError && renderTemplate`<p class="mt-4 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center text-sm text-body"> ${t("No plans yet. Create the first plan above.")} </p>`} <div class="mt-3 grid gap-4 xl:grid-cols-2"> ${sorted.map((plan) => renderTemplate`<article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <div class="flex flex-wrap items-start justify-between gap-4"> <div class="min-w-0"> <div class="flex flex-wrap items-center gap-2"> <h3 class="text-xl font-semibold tracking-[-0.4px] text-ink">${plan.name}</h3> ${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": plan.is_active ? "Active" : "Inactive",
		"tone": plan.is_active ? "positive" : "warning"
	})} </div> <p class="mt-1 text-sm text-body">${plan.description || t("No description")}</p> <p class="mt-2 font-mono text-xs text-mute"> ${plan.slug} · ${t("display order")} #${plan.sort_order} · ${plan.restaurants_count} ${plan.restaurants_count === 1 ? t("restaurant") : t("restaurants")} </p> </div> <div class="text-right"> <p class="text-2xl font-semibold tracking-[-0.8px] text-ink">${formatMoney(plan.price, plan.currency)}</p> <p class="text-xs text-mute">${t(billingPeriodLabel(plan.billing_period))}</p> </div> </div> <div class="mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-4"> <div class="rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs"> <p class="text-mute">${t("Menu products")}</p> <p class="mt-1 font-medium text-ink">${planLimitLabel(plan.max_products, "product", locale)}</p> </div> <div class="rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs"> <p class="text-mute">${t("Dine-in tables")}</p> <p class="mt-1 font-medium text-ink">${planLimitLabel(plan.max_tables, "table", locale)}</p> </div> <div class="rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs"> <p class="text-mute">${t("Staff accounts")}</p> <p class="mt-1 font-medium text-ink">${planLimitLabel(plan.max_staff, "account", locale)}</p> </div> <div class="rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs"> <p class="text-mute">${t("Images per product")}</p> <p class="mt-1 font-medium text-ink">${planLimitLabel(plan.max_images_per_product, "image", locale)} ${t("per product")}</p> </div> </div> <ul class="mt-5 space-y-2 border-t border-hairline pt-4 text-sm text-ink"> ${plan.features.length === 0 && renderTemplate`<li class="text-mute">${t("No feature bullets added.")}</li>`} ${plan.features.map((feature) => renderTemplate`<li class="flex items-start gap-2.5"><span aria-hidden="true" class="text-link">✓</span>${feature}</li>`)} </ul> <details class="mt-5 border-t border-hairline pt-4"> <summary class="cursor-pointer text-sm font-medium text-link hover:text-link-deep">${t("Edit plan")}</summary> <form method="post" action="/api/platform/plans" class="mt-4 grid gap-3 md:grid-cols-2"> <input type="hidden" name="intent" value="update_plan"> <input type="hidden" name="id"${addAttribute(plan.id, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Name"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(plan.name, "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Slug"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="slug" required maxlength="255"${addAttribute(plan.slug, "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Price (BDT)"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="price" type="number" min="0" step="0.01" required${addAttribute(plan.price, "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Billing period") }, { "default": ($$result) => renderTemplate` <select name="billing_period"${addAttribute(inputClass, "class")}> ${periods.map((period) => renderTemplate`<option${addAttribute(period.value, "value")}${addAttribute(period.value === plan.billing_period, "selected")}>${t(period.label)}</option>`)} </select> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Max menu products") }, { "default": ($$result) => renderTemplate` <input name="max_products" type="number" min="0"${addAttribute(t("Unlimited"), "placeholder")}${addAttribute(plan.max_products ?? "", "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Max dine-in tables") }, { "default": ($$result) => renderTemplate` <input name="max_tables" type="number" min="0"${addAttribute(t("Unlimited"), "placeholder")}${addAttribute(plan.max_tables ?? "", "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Max staff accounts") }, { "default": ($$result) => renderTemplate` <input name="max_staff" type="number" min="0"${addAttribute(t("Unlimited"), "placeholder")}${addAttribute(plan.max_staff ?? "", "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Max images per product"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input name="max_images_per_product" type="number" min="1"${addAttribute(plan.max_images_per_product, "value")} required${addAttribute(inputClass, "class")}> ` })} <fieldset class="md:col-span-2"> <legend class="text-sm font-medium text-ink">${t("Plan features")}</legend> <div class="mt-2 grid gap-2 sm:grid-cols-2"> ${PLAN_FEATURES.map((feature) => renderTemplate`${renderComponent($$result, "FormField", $$FormField, {
		"label": t(feature.label),
		"hint": t(feature.description),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-start gap-2 text-sm text-body",
		"labelClass": "text-sm text-body"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="feature_flags[]"${addAttribute(feature.key, "value")}${addAttribute(planFeatureEnabled(plan.feature_flags, feature.key), "checked")}> ` })}`)} </div> </fieldset> ${renderComponent($$result, "FormField", $$FormField, { "label": t("Display order") }, { "default": ($$result) => renderTemplate` <input name="sort_order" type="number" min="0"${addAttribute(plan.sort_order, "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Description"),
		"class": "block text-sm md:col-span-2"
	}, { "default": ($$result) => renderTemplate` <input name="description" maxlength="2000"${addAttribute(plan.description ?? "", "value")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Features (one per line)"),
		"class": "block text-sm md:col-span-2"
	}, { "default": ($$result) => renderTemplate` <textarea name="features" rows="4"${addAttribute(inputClass, "class")}>${plan.features.join("\n")}</textarea> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Available to restaurants"),
		"layout": "inline",
		"controlFirst": true
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="is_active"${addAttribute(plan.is_active, "checked")}> ` })} <div class="flex flex-wrap items-center justify-end gap-2"> <button${addAttribute(buttonSmallSecondaryClass, "class")}>${t("Save changes")}</button> </div> </form> ${plan.restaurants_count === 0 ? renderTemplate`<form method="post" action="/api/platform/plans" class="mt-3 border-t border-hairline pt-3"${addAttribute(t("Delete plan"), "data-confirm-title")}${addAttribute(`${t("Delete the")} ${plan.name} ${t("plan? This cannot be undone.")}`, "data-confirm")}${addAttribute(t("Delete"), "data-confirm-label")} data-confirm-tone="danger"> <input type="hidden" name="intent" value="delete_plan"> <input type="hidden" name="id"${addAttribute(plan.id, "value")}> <button class="text-xs font-medium text-error hover:text-error-deep hover:underline">${t("Delete plan")}</button> </form>` : renderTemplate`<p class="mt-3 border-t border-hairline pt-3 text-xs text-mute"> ${t("Assigned to")} ${plan.restaurants_count} ${plan.restaurants_count === 1 ? t("restaurant") : t("restaurants")}; ${t("deactivate it to stop new subscriptions.")} </p>`} </details> </article>`)} </div> </section> ${sorted.length > 0 && renderTemplate`<section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Plan limits")}</h2> <div class="mt-4 overflow-x-auto"> <table class="w-full min-w-[560px] text-left text-sm"> <thead class="border-b border-hairline"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="py-2 pr-4 font-medium">${t("Feature")}</th> ${sorted.map((plan) => renderTemplate`<th scope="col" class="py-2 pr-4 font-medium">${plan.name}</th>`)} </tr> </thead> <tbody class="divide-y divide-hairline"> <tr> <td class="py-2.5 pr-4 font-medium text-ink">${t("Price")}</td> ${sorted.map((plan) => renderTemplate`<td class="py-2.5 pr-4 text-body"> ${formatMoney(plan.price, plan.currency)} <span class="text-mute">${t(billingPeriodLabel(plan.billing_period))}</span> </td>`)} </tr> <tr> <td class="py-2.5 pr-4 font-medium text-ink">${t("Menu products")}</td> ${sorted.map((plan) => renderTemplate`<td class="py-2.5 pr-4 text-body">${planLimitLabel(plan.max_products, "product", locale)}</td>`)} </tr> <tr> <td class="py-2.5 pr-4 font-medium text-ink">${t("Dine-in tables")}</td> ${sorted.map((plan) => renderTemplate`<td class="py-2.5 pr-4 text-body">${planLimitLabel(plan.max_tables, "table", locale)}</td>`)} </tr> <tr> <td class="py-2.5 pr-4 font-medium text-ink">${t("Staff accounts")}</td> ${sorted.map((plan) => renderTemplate`<td class="py-2.5 pr-4 text-body">${planLimitLabel(plan.max_staff, "account", locale)}</td>`)} </tr> <tr> <td class="py-2.5 pr-4 font-medium text-ink">${t("Images per product")}</td> ${sorted.map((plan) => renderTemplate`<td class="py-2.5 pr-4 text-body"> ${planLimitLabel(plan.max_images_per_product, "image", locale)} ${t("per product")} </td>`)} </tr> </tbody> </table> </div> </section>`}` })}` : null}`;
}, "/src/pages/platform-admin/plans.astro", void 0);
var $$file = "/app/src/pages/platform-admin/plans.astro";
var $$url = "/platform-admin/plans";
// \0virtual:astro:page:src/pages/platform-admin/plans@_@astro
var page = () => plans_exports;
export { page };
