import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, x as spreadAttributes } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as $$PlatformShell, t as $$PlatformForbidden } from "./PlatformForbidden_d2L6VkTb.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$Notice } from "./Notice_3OddJ6ij.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { a as loadPlatformSession } from "./dashboard_D7KR1hzr.mjs";
import { t as consumeFormState } from "./form-state_B-GDLPS_.mjs";
import { l as formatMoney, n as buttonPrimaryClass, p as inputClass, t as billingPeriodLabel } from "./ui_DcJEgFmU.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/lib/platform-settings.ts
var PAYMENT_FIELDS = [
	"bkash_number",
	"nagad_number",
	"bank_name",
	"bank_account_name",
	"bank_account_number",
	"bank_branch",
	"routing_number",
	"payment_instructions"
];
var PAYMENT_INSTRUCTIONS_LIMIT = 2e3;
function canSavePaymentAccounts(currentSettings, submittedValues) {
	return PAYMENT_FIELDS.some((field) => Boolean(currentSettings[field]?.trim() || submittedValues[field]?.trim()));
}
function getPaymentInstructionsStatus(value) {
	const count = Array.from(value).length;
	return {
		count,
		exceeded: count > PAYMENT_INSTRUCTIONS_LIMIT
	};
}
// src/pages/platform-admin/settings.astro
var settings_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Settings,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Settings = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Settings;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const session = await loadPlatformSession(Astro.cookies, isSecureRequest(Astro.request));
	if (session.state === "unauthenticated") return Astro.redirect("/login?next=/platform-admin/settings");
	if (session.state === "forbidden") Astro.response.status = 403;
	let settings = {
		bkash_number: null,
		nagad_number: null,
		bank_name: null,
		bank_account_name: null,
		bank_account_number: null,
		bank_branch: null,
		routing_number: null,
		payment_instructions: null,
		require_manual_approval: true,
		default_subscription_plan_id: null,
		default_currency: "BDT",
		default_timezone: "Asia/Dhaka",
		support_email: null
	};
	let plans = [];
	let loadError = null;
	let oldValues = {};
	if (session.state === "ok") {
		const [settingsRes, plansRes] = await Promise.all([apiFetch(Astro.cookies, "/platform/settings"), apiFetch(Astro.cookies, "/platform/plans")]);
		if (settingsRes.status >= 200 && settingsRes.status < 300 && settingsRes.body.data) settings = settingsRes.body.data;
		else loadError = settingsRes.body.errors?.[0]?.message || t("Could not load platform settings.");
		if (plansRes.status >= 200 && plansRes.status < 300) plans = plansRes.body.data ?? [];
		oldValues = await consumeFormState(Astro.session, "platform_settings");
	}
	const error = Astro.url.searchParams.get("error");
	const errorField = Astro.url.searchParams.get("error_field");
	const errorSection = Astro.url.searchParams.get("error_section") || "payment";
	const notice = Astro.url.searchParams.get("notice");
	const activePlans = [...plans].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)).filter((plan) => plan.is_active);
	const old = (field) => {
		if (typeof oldValues[field] === "string") return oldValues[field];
		const current = settings[field];
		return current === null || current === void 0 ? "" : String(current);
	};
	const oldRequireManualApproval = typeof oldValues.require_manual_approval === "string" ? oldValues.require_manual_approval === "1" : settings.require_manual_approval;
	const paymentInstructions = old("payment_instructions");
	const paymentInstructionsStatus = getPaymentInstructionsStatus(paymentInstructions);
	const canSaveAccounts = canSavePaymentAccounts(settings, oldValues);
	const hasConfiguredAccounts = canSavePaymentAccounts(settings, {});
	const selectedPlanId = old("default_subscription_plan_id");
	const selectedPlanIsActive = activePlans.some((plan) => plan.id === selectedPlanId);
	const unavailablePlanId = selectedPlanId && !selectedPlanIsActive ? selectedPlanId : null;
	const formError = error && ![
		"bkash_number",
		"nagad_number",
		"bank_name",
		"bank_account_name",
		"bank_account_number",
		"bank_branch",
		"routing_number",
		"payment_instructions",
		"require_manual_approval",
		"default_subscription_plan_id",
		"default_currency",
		"default_timezone",
		"support_email"
	].includes(errorField) ? t(error) : void 0;
	const fieldError = (name) => error && errorField === name ? t(error) : void 0;
	const timezoneOptions = Array.from(/* @__PURE__ */ new Set([
		"Asia/Dhaka",
		"Asia/Kolkata",
		"Asia/Karachi",
		"Asia/Dubai",
		"UTC",
		old("default_timezone")
	])).filter(Boolean);
	const fieldClass = (name) => `${inputClass}${errorField === name ? " border-error focus:border-error focus:ring-error/20" : ""}`;
	const fieldErrorProps = (name) => errorField === name ? {
		"aria-invalid": "true",
		"aria-describedby": `settings-${name}-error`
	} : {};
	const bankConfigured = Boolean(settings.bank_name || settings.bank_account_name || settings.bank_account_number || settings.bank_branch || settings.routing_number);
	const configuredMethods = [
		settings.bkash_number ? t("bKash") : null,
		settings.nagad_number ? t("Nagad") : null,
		bankConfigured ? t("Bank transfer") : null
	].filter((method) => Boolean(method));
	return renderTemplate`${session.state === "forbidden" ? renderTemplate`${renderComponent($$result, "PlatformForbidden", $$PlatformForbidden, {})}` : session.state === "ok" ? renderTemplate`${renderComponent($$result, "PlatformShell", $$PlatformShell, {
		"title": `${t("Platform settings")} · AmarMenu`,
		"active": "settings",
		"user": session.user
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Platform")}`,
		"title": t("Platform settings"),
		"description": t("Configure payment receiving accounts, restaurant onboarding defaults, and support contact details.")
	})} ${renderComponent($$result, "Notice", $$Notice, { "message": notice ? t(notice) : null })} ${maybeRenderHead($$result)}<section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Payment receiving accounts")}</h2> <p class="mt-1 text-sm text-body"> ${t("These details appear to restaurant owners in the Submit a payment section based on their selected payment method.")} </p> ${loadError ? renderTemplate`<div class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"> ${loadError} ${t("Editing is disabled because the current payment receiving accounts could not be loaded. Reload the page before saving changes.")} <a href="/platform-admin/settings" class="ml-1 font-medium underline">${t("Reload settings")}</a> </div>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${formError && errorSection === "payment" && renderTemplate`<p id="settings-form-error" class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"> ${formError} </p>`} <form method="post" action="/api/platform/settings" class="mt-5 grid gap-4 md:grid-cols-2" data-payment-settings${addAttribute(String(hasConfiguredAccounts), "data-has-configured-accounts")}> <input type="hidden" name="intent" value="update_settings"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("bKash number"),
		"error": fieldError("bkash_number"),
		"errorId": "settings-bkash_number-error"
	}, { "default": ($$result) => renderTemplate` <input name="bkash_number" type="number" inputmode="numeric" data-input-filter="digits" min="0" step="1"${addAttribute(old("bkash_number"), "value")} placeholder="01XXXXXXXXX"${addAttribute(fieldClass("bkash_number"), "class")}${spreadAttributes(fieldErrorProps("bkash_number"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Nagad number"),
		"error": fieldError("nagad_number"),
		"errorId": "settings-nagad_number-error"
	}, { "default": ($$result) => renderTemplate` <input name="nagad_number" type="number" inputmode="numeric" data-input-filter="digits" min="0" step="1"${addAttribute(old("nagad_number"), "value")} placeholder="01XXXXXXXXX"${addAttribute(fieldClass("nagad_number"), "class")}${spreadAttributes(fieldErrorProps("nagad_number"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Bank name"),
		"error": fieldError("bank_name"),
		"errorId": "settings-bank_name-error"
	}, { "default": ($$result) => renderTemplate` <input name="bank_name" type="text" maxlength="255"${addAttribute(old("bank_name"), "value")}${addAttribute(t("e.g. City Bank"), "placeholder")}${addAttribute(fieldClass("bank_name"), "class")}${spreadAttributes(fieldErrorProps("bank_name"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Bank account name"),
		"error": fieldError("bank_account_name"),
		"errorId": "settings-bank_account_name-error"
	}, { "default": ($$result) => renderTemplate` <input name="bank_account_name" type="text" maxlength="255"${addAttribute(old("bank_account_name"), "value")}${addAttribute(t("Account holder name"), "placeholder")}${addAttribute(fieldClass("bank_account_name"), "class")}${spreadAttributes(fieldErrorProps("bank_account_name"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Bank account number"),
		"error": fieldError("bank_account_number"),
		"errorId": "settings-bank_account_number-error"
	}, { "default": ($$result) => renderTemplate` <input name="bank_account_number" type="text" inputmode="numeric" data-input-filter="digits" pattern="[0-9]*" maxlength="64"${addAttribute(old("bank_account_number"), "value")}${addAttribute(t("Account number"), "placeholder")}${addAttribute(fieldClass("bank_account_number"), "class")}${spreadAttributes(fieldErrorProps("bank_account_number"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Bank branch"),
		"error": fieldError("bank_branch"),
		"errorId": "settings-bank_branch-error"
	}, { "default": ($$result) => renderTemplate` <input name="bank_branch" type="text" maxlength="255"${addAttribute(old("bank_branch"), "value")}${addAttribute(t("Branch name"), "placeholder")}${addAttribute(fieldClass("bank_branch"), "class")}${spreadAttributes(fieldErrorProps("bank_branch"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Routing number"),
		"error": fieldError("routing_number"),
		"errorId": "settings-routing_number-error"
	}, { "default": ($$result) => renderTemplate` <input name="routing_number" type="number" inputmode="numeric" min="0" step="1" data-input-filter="digits"${addAttribute(old("routing_number"), "value")}${addAttribute(t("Routing number"), "placeholder")}${addAttribute(fieldClass("routing_number"), "class")}${spreadAttributes(fieldErrorProps("routing_number"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Payment instructions"),
		"class": "block text-sm md:col-span-2",
		"error": fieldError("payment_instructions"),
		"errorId": "settings-payment_instructions-error"
	}, { "default": ($$result) => renderTemplate` <textarea name="payment_instructions" rows="3"${addAttribute(t("Optional instructions shown with the payment details"), "placeholder")}${addAttribute(fieldClass("payment_instructions"), "class")}${spreadAttributes(fieldErrorProps("payment_instructions"))}>${paymentInstructions}</textarea> ` })} <span${addAttribute(`mt-1 block text-xs ${paymentInstructionsStatus.exceeded ? "text-error" : "text-mute"} md:col-span-2`, "class")} data-payment-instructions-counter${addAttribute(t("Characters: {count} / 2000"), "data-template")} aria-live="polite"> ${t("Characters: {count} / 2000").replace("{count}", String(paymentInstructionsStatus.count))} </span> <span class="mt-1 block text-xs text-error md:col-span-2" data-payment-instructions-warning role="alert"${addAttribute(!paymentInstructionsStatus.exceeded, "hidden")}> ${t("Payment instructions exceed the 2000-character limit.")} </span> <div class="flex justify-end md:col-span-2"> <button${addAttribute(buttonPrimaryClass, "class")}${addAttribute(!canSaveAccounts, "disabled")}>${t("Save accounts")}</button> </div> <p class="text-xs text-mute md:col-span-2" data-payment-empty-hint${addAttribute(canSaveAccounts, "hidden")}> ${t("Add payment details before saving.")} </p> </form> ` })}`} </section> ${!loadError && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <section class="mt-6 rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Restaurant onboarding")}</h2> <p class="mt-1 text-sm text-body"> ${t("These defaults apply to new restaurants when they register or are created.")} </p> ${formError && errorSection === "onboarding" && renderTemplate`<p id="settings-form-error" class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"> ${formError} </p>`} <form method="post" action="/api/platform/settings" class="mt-5 grid gap-4 md:grid-cols-2"> <input type="hidden" name="intent" value="update_onboarding"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Require manual approval"),
		"hint": t("When enabled, new restaurants stay pending until a platform admin approves them."),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-start gap-2.5 text-sm md:col-span-2",
		"labelClass": "block font-medium text-ink",
		"error": fieldError("require_manual_approval"),
		"errorId": "settings-require_manual_approval-error"
	}, { "default": ($$result) => renderTemplate` <input name="require_manual_approval" type="checkbox"${addAttribute(oldRequireManualApproval, "checked")} class="mt-0.5"${spreadAttributes(fieldErrorProps("require_manual_approval"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Default trial plan"),
		"class": "block text-sm md:col-span-2",
		"error": fieldError("default_subscription_plan_id"),
		"errorId": "settings-default_subscription_plan_id-error"
	}, { "default": ($$result) => renderTemplate` <select name="default_subscription_plan_id"${addAttribute(fieldClass("default_subscription_plan_id"), "class")}${spreadAttributes(fieldErrorProps("default_subscription_plan_id"))}> <option value=""${addAttribute(!selectedPlanId, "selected")}>${t("Automatic (first active plan)")}</option> ${unavailablePlanId && renderTemplate`<option${addAttribute(unavailablePlanId, "value")} selected>${t("Unavailable plan")}</option>`} ${activePlans.map((plan) => renderTemplate`<option${addAttribute(plan.id, "value")}${addAttribute(plan.id === selectedPlanId, "selected")}> ${plan.name} — ${formatMoney(plan.price, plan.currency)} ${t(billingPeriodLabel(plan.billing_period))} </option>`)} </select> ` })} <span class="mt-1 block text-xs text-mute md:col-span-2"> ${t("Only active plans can be selected. Leave it automatic to use the first active plan by display order.")} </span> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Default currency"),
		"required": true,
		"error": fieldError("default_currency"),
		"errorId": "settings-default_currency-error"
	}, { "default": ($$result) => renderTemplate` <input name="default_currency" type="text" data-input-filter="letters" required pattern="[A-Za-z]{3}" maxlength="3"${addAttribute(old("default_currency"), "value")} placeholder="BDT"${addAttribute(`${fieldClass("default_currency")} uppercase`, "class")}${spreadAttributes(fieldErrorProps("default_currency"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Default timezone"),
		"required": true,
		"error": fieldError("default_timezone"),
		"errorId": "settings-default_timezone-error"
	}, { "default": ($$result) => renderTemplate` <select name="default_timezone" required${addAttribute(fieldClass("default_timezone"), "class")}${spreadAttributes(fieldErrorProps("default_timezone"))}> ${timezoneOptions.map((timezone) => renderTemplate`<option${addAttribute(timezone, "value")}${addAttribute(timezone === old("default_timezone"), "selected")}>${timezone}</option>`)} </select> ` })} <div class="flex justify-end md:col-span-2"> <button${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Save onboarding defaults")}</button> </div> </form> </section> <div class="mt-6 grid gap-4 lg:grid-cols-2"> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Billing & notifications")}</h2> <p class="mt-1 text-sm text-body">${t("Manage the support contact shown on the public Contact and FAQ pages.")}</p> ${formError && errorSection === "billing" && renderTemplate`<p id="settings-form-error" class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert"> ${formError} </p>`} <form method="post" action="/api/platform/settings" class="mt-4 space-y-4"> <input type="hidden" name="intent" value="update_billing"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Support email"),
		"error": fieldError("support_email"),
		"errorId": "settings-support_email-error"
	}, { "default": ($$result) => renderTemplate` <input name="support_email" type="email" inputmode="email" maxlength="255"${addAttribute(old("support_email"), "value")} placeholder="support@amarmenu.app"${addAttribute(fieldClass("support_email"), "class")}${spreadAttributes(fieldErrorProps("support_email"))}> ` })} <div class="flex justify-end"> <button${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Save support email")}</button> </div> </form> <dl class="mt-5 divide-y divide-hairline border-t border-hairline text-sm"> <div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${t("Accepted manual methods")}</dt> <dd class="text-right font-medium text-ink"> ${configuredMethods.length > 0 ? configuredMethods.join(", ") : t("None configured yet.")} </dd> </div> </dl> </section> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <div class="flex items-start justify-between gap-3"> <div> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Active plan prices")}</h2> <p class="mt-1 text-sm text-body">${t("Prices come from the plans managed on the Subscription plans page.")}</p> </div> <a href="/platform-admin/plans" class="text-sm font-medium text-link hover:text-link-deep hover:underline"> ${t("Manage plans")} </a> </div> ${activePlans.length === 0 ? renderTemplate`<p class="mt-4 rounded-sm border border-dashed border-hairline bg-canvas px-3 py-4 text-sm text-body"> ${t("No active plans yet.")} </p>` : renderTemplate`<dl class="mt-4 divide-y divide-hairline text-sm"> ${activePlans.map((plan) => renderTemplate`<div class="flex items-center justify-between gap-4 py-3"> <dt class="text-body">${plan.name}</dt> <dd class="font-mono text-ink"> ${formatMoney(plan.price, plan.currency)} <span class="text-mute">${t(billingPeriodLabel(plan.billing_period))}</span> </dd> </div>`)} </dl>`} </section> </div> ` })}`}` })}` : null}${renderScript($$result, "/src/pages/platform-admin/settings.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/platform-admin/settings.astro", void 0);
var $$file = "/app/src/pages/platform-admin/settings.astro";
var $$url = "/platform-admin/settings";
// \0virtual:astro:page:src/pages/platform-admin/settings@_@astro
var page = () => settings_exports;
export { page };
