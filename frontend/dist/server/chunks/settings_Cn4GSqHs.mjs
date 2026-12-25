import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, x as spreadAttributes } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { t as consumeFormState } from "./form-state_B-GDLPS_.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { n as buttonPrimaryClass, p as inputClass } from "./ui_DcJEgFmU.mjs";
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
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const selected = selectMembership(active, Astro.url.searchParams.get("restaurant"));
	const rid = selected?.restaurant.id ?? "";
	const error = Astro.url.searchParams.get("error") ?? void 0;
	const errorField = Astro.url.searchParams.get("error_field") ?? void 0;
	const errorForm = Astro.url.searchParams.get("form") === "account" ? "account" : "restaurant";
	const noticeMessage = (Astro.url.searchParams.get("notice") ?? void 0) === "account_updated" ? t("Account profile updated.") : void 0;
	const canEdit = selected?.role === "owner";
	const restaurant = selected?.restaurant;
	const restaurantError = error && errorForm === "restaurant" ? error : void 0;
	const accountError = error && errorForm === "account" ? error : void 0;
	const oldValues = restaurantError && rid ? await consumeFormState(Astro.session, `restaurant_settings:${rid}`) : {};
	const accountOldValues = accountError ? await consumeFormState(Astro.session, "account_settings") : {};
	const mappedErrorFields = [
		"name",
		"description",
		"phone",
		"email",
		"address",
		"logo",
		"remove_logo",
		"cover",
		"remove_cover"
	];
	const mappedAccountFields = [
		"name",
		"email",
		"phone"
	];
	const hasMappedRestaurantError = Boolean(restaurantError && errorField && mappedErrorFields.includes(errorField));
	const hasMappedAccountError = Boolean(accountError && errorField && mappedAccountFields.includes(errorField));
	const formError = error && !hasMappedRestaurantError && !hasMappedAccountError ? t(error) : void 0;
	const fieldHasError = (field) => Boolean(restaurantError && errorField === field);
	const fieldError = (field) => fieldHasError(field) && restaurantError ? t(restaurantError) : void 0;
	const fieldClass = (field) => `${inputClass}${fieldHasError(field) ? " border-error focus:border-error focus:ring-error/20" : ""}`;
	const fieldErrorProps = (field) => fieldHasError(field) ? {
		"aria-invalid": "true",
		"aria-describedby": `settings-${field.replaceAll("_", "-")}-error`
	} : {};
	const restaurantValues = {
		name: oldValues.name ?? restaurant?.name ?? "",
		description: oldValues.description ?? restaurant?.description ?? "",
		phone: oldValues.phone ?? restaurant?.phone ?? "",
		email: oldValues.email ?? restaurant?.email ?? "",
		address: oldValues.address ?? restaurant?.address ?? ""
	};
	const removeLogoChecked = oldValues.remove_logo === "1";
	const removeCoverChecked = oldValues.remove_cover === "1";
	const accountFieldHasError = (field) => Boolean(accountError && errorField === field);
	const accountFieldError = (field) => accountFieldHasError(field) && accountError ? t(accountError) : void 0;
	const accountFieldClass = (field) => `${inputClass}${accountFieldHasError(field) ? " border-error focus:border-error focus:ring-error/20" : ""}`;
	const accountFieldErrorProps = (field) => accountFieldHasError(field) ? {
		"aria-invalid": "true",
		"aria-describedby": `account-${field}-error`
	} : {};
	const accountValues = {
		name: accountOldValues.name ?? user.name ?? "",
		email: accountOldValues.email ?? user.email ?? "",
		phone: accountOldValues.phone ?? user.phone ?? ""
	};
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Settings")} · AmarMenu`,
		"active": "settings",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Settings")}`,
		"title": t("Restaurant settings"),
		"description": t("Manage your restaurant profile and ordering preferences.")
	})} ${!selected || !restaurant ? renderTemplate`${maybeRenderHead($$result)}<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to view settings.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${formError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${formError}</p>`} ${noticeMessage && renderTemplate`<p class="mt-4 rounded-sm border border-success/20 bg-success-soft/40 px-3 py-2 text-sm text-success-deep" role="status">${noticeMessage}</p>`} <div class="mt-6 grid gap-4 lg:grid-cols-2"> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <div class="flex items-start justify-between gap-3"> <div> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Restaurant profile")}</h2> <p class="mt-1 text-sm text-body">${t("Shown on your public menu and order pages.")}</p> </div> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": restaurant.status })} </div> ${canEdit ? renderTemplate`<form method="post" action="/api/settings/action" enctype="multipart/form-data" class="mt-5 space-y-4"> <input type="hidden" name="intent" value="update_restaurant"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Restaurant name"),
		"required": true,
		"error": fieldError("name"),
		"errorId": "settings-name-error"
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(restaurantValues.name, "value")}${addAttribute(fieldClass("name"), "class")}${spreadAttributes(fieldErrorProps("name"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Description"),
		"error": fieldError("description"),
		"errorId": "settings-description-error"
	}, { "default": ($$result) => renderTemplate` <textarea name="description" rows="2"${addAttribute(fieldClass("description"), "class")}${spreadAttributes(fieldErrorProps("description"))}>${restaurantValues.description}</textarea> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Phone"),
		"error": fieldError("phone"),
		"errorId": "settings-phone-error"
	}, { "default": ($$result) => renderTemplate` <input name="phone" type="tel"${addAttribute(restaurantValues.phone, "value")} placeholder="01XXXXXXXXX"${addAttribute(fieldClass("phone"), "class")}${spreadAttributes(fieldErrorProps("phone"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Email"),
		"error": fieldError("email"),
		"errorId": "settings-email-error"
	}, { "default": ($$result) => renderTemplate` <input name="email" type="email"${addAttribute(restaurantValues.email, "value")}${addAttribute(fieldClass("email"), "class")}${spreadAttributes(fieldErrorProps("email"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Address"),
		"error": fieldError("address"),
		"errorId": "settings-address-error"
	}, { "default": ($$result) => renderTemplate` <textarea name="address" rows="2"${addAttribute(fieldClass("address"), "class")}${spreadAttributes(fieldErrorProps("address"))}>${restaurantValues.address}</textarea> ` })} <div class="grid gap-4 border-t border-hairline pt-4 md:grid-cols-2"> <section> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Logo"),
		"hint": t("JPG, PNG or WebP up to 5 MB."),
		"error": fieldError("logo"),
		"errorId": "settings-logo-error"
	}, { "default": ($$result) => renderTemplate` <input name="logo" type="file" accept="image/*" data-settings-logo${addAttribute(t("Logo preview"), "data-preview-alt")}${addAttribute(fieldClass("logo"), "class")}${spreadAttributes(fieldErrorProps("logo"))}> ` })} <div class="mt-3 flex flex-wrap items-center gap-3" data-settings-logo-preview> ${restaurant.logo_path && renderTemplate`<div class="flex items-center gap-3 rounded-sm border border-hairline bg-canvas p-2"> <img${addAttribute(`/storage/${restaurant.logo_path}`, "src")}${addAttribute(t("Restaurant logo"), "alt")} width="64" height="64" class="h-16 w-16 rounded-sm border border-hairline object-cover"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Remove logo"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2",
		"labelClass": "text-sm text-body",
		"error": fieldError("remove_logo"),
		"errorId": "settings-remove-logo-error"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="remove_logo"${addAttribute(removeLogoChecked, "checked")}${spreadAttributes(fieldErrorProps("remove_logo"))}> ` })} </div>`} <div data-settings-logo-selected class="flex flex-wrap gap-3" aria-live="polite"></div> </div> </section> <section> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Banner"),
		"hint": t("JPG, PNG or WebP up to 5 MB."),
		"error": fieldError("cover"),
		"errorId": "settings-cover-error"
	}, { "default": ($$result) => renderTemplate` <input name="cover" type="file" accept="image/*" data-settings-cover${addAttribute(t("Banner preview"), "data-preview-alt")}${addAttribute(fieldClass("cover"), "class")}${spreadAttributes(fieldErrorProps("cover"))}> ` })} <div class="mt-3 flex flex-wrap items-end gap-3" data-settings-cover-preview> ${restaurant.cover_path && renderTemplate`<div class="flex flex-col gap-2 rounded-sm border border-hairline bg-canvas p-2"> <img${addAttribute(`/storage/${restaurant.cover_path}`, "src")}${addAttribute(t("Restaurant banner"), "alt")} width="240" height="120" class="h-24 w-60 max-w-full rounded-sm border border-hairline object-cover"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Remove banner"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2",
		"labelClass": "text-sm text-body",
		"error": fieldError("remove_cover"),
		"errorId": "settings-remove-cover-error"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="remove_cover"${addAttribute(removeCoverChecked, "checked")}${spreadAttributes(fieldErrorProps("remove_cover"))}> ` })} </div>`} <div data-settings-cover-selected class="flex flex-wrap gap-3" aria-live="polite"></div> </div> </section> </div> <button${addAttribute(buttonPrimaryClass, "class")}>${t("Save profile")}</button> </form>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <dl class="mt-5 space-y-3 text-sm"> <div><dt class="text-xs text-mute">${t("Name")}</dt><dd class="mt-0.5 font-medium text-ink">${restaurant.name}</dd></div> <div><dt class="text-xs text-mute">${t("Description")}</dt><dd class="mt-0.5 text-body">${restaurant.description || "—"}</dd></div> <div><dt class="text-xs text-mute">${t("Phone")}</dt><dd class="mt-0.5 font-mono text-ink">${restaurant.phone || "—"}</dd></div> <div><dt class="text-xs text-mute">${t("Email")}</dt><dd class="mt-0.5 text-ink">${restaurant.email || "—"}</dd></div> <div><dt class="text-xs text-mute">${t("Address")}</dt><dd class="mt-0.5 text-body">${restaurant.address || "—"}</dd></div> </dl> <p class="mt-4 rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs text-body"> ${t("Only the restaurant owner can edit the restaurant profile.")} </p> ` })}`} </section> <div class="space-y-4"> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Ordering preferences")}</h2> <p class="mt-1 text-sm text-body">${t("Current live capabilities for this restaurant.")}</p> <dl class="mt-5 divide-y divide-hairline text-sm"> <div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${t("Dine-in QR ordering")}</dt> <dd class="flex items-center gap-2">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": "Enabled" })}</dd> </div> <div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${t("Takeaway / pickup")}</dt> <dd class="flex items-center gap-2">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": "Enabled" })}</dd> </div> <div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${t("Payment collection")}</dt> <dd class="font-medium text-ink">${t("Pay at counter")}</dd> </div> <div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${t("Currency")}</dt> <dd class="font-mono text-ink">${restaurant.currency || "BDT"}</dd> </div> <div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${t("Timezone")}</dt> <dd class="font-mono text-ink">${restaurant.timezone || "Asia/Dhaka"}</dd> </div> <div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${t("Public menu slug")}</dt> <dd class="font-mono text-ink">/menu/${restaurant.slug}</dd> </div> </dl> <p class="mt-4 rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs text-body"> ${t("Dine-in QR ordering is available for active tables, and takeaway ordering is available for active products. Availability is managed from the Tables and Menu sections; per-restaurant switches are not available in this release.")} </p> </section> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Your account")}</h2> <p class="mt-1 text-sm text-body">${t("Update the name, email and phone on your account.")}</p> <form method="post" action="/api/settings/action" class="mt-5 space-y-4"> <input type="hidden" name="intent" value="update_account"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Name"),
		"required": true,
		"error": accountFieldError("name"),
		"errorId": "account-name-error"
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(accountValues.name, "value")}${addAttribute(accountFieldClass("name"), "class")}${spreadAttributes(accountFieldErrorProps("name"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Email"),
		"required": true,
		"error": accountFieldError("email"),
		"errorId": "account-email-error"
	}, { "default": ($$result) => renderTemplate` <input name="email" type="email" required maxlength="255"${addAttribute(accountValues.email, "value")}${addAttribute(accountFieldClass("email"), "class")}${spreadAttributes(accountFieldErrorProps("email"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Phone"),
		"hint": t("11 digits, e.g. 01700000000."),
		"error": accountFieldError("phone"),
		"errorId": "account-phone-error"
	}, { "default": ($$result) => renderTemplate` <input name="phone" type="tel" inputmode="numeric" maxlength="11"${addAttribute(accountValues.phone, "value")}${addAttribute(accountFieldClass("phone"), "class")}${spreadAttributes(accountFieldErrorProps("phone"))}> ` })} <button${addAttribute(buttonPrimaryClass, "class")}>${t("Save account details")}</button> </form> </section> </div> </div> ` })}`}` })}${renderScript($$result, "/src/pages/dashboard/settings.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/settings.astro", void 0);
var $$file = "/app/src/pages/dashboard/settings.astro";
var $$url = "/dashboard/settings";
// \0virtual:astro:page:src/pages/dashboard/settings@_@astro
var page = () => settings_exports;
export { page };
