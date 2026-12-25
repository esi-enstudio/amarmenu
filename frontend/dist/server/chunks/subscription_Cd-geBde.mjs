import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, x as spreadAttributes } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$Notice } from "./Notice_3OddJ6ij.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { t as consumeFormState } from "./form-state_B-GDLPS_.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { c as formatDateTime, h as paymentMethodLabel, l as formatMoney, n as buttonPrimaryClass, p as inputClass, s as formatDate, t as billingPeriodLabel, v as planLimitLabel } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/subscription.astro
var subscription_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Subscription,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Subscription = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Subscription;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const selected = selectMembership(active, Astro.url.searchParams.get("restaurant"));
	const rid = selected?.restaurant.id ?? "";
	const paymentCursor = Astro.url.searchParams.get("cursor")?.trim() || "";
	const error = Astro.url.searchParams.get("error");
	const errorField = Astro.url.searchParams.get("error_field");
	const notice = Astro.url.searchParams.get("notice");
	const formError = error && ![
		"subscription_plan_id",
		"method",
		"amount",
		"transaction_id",
		"sender_reference",
		"notes"
	].includes(errorField ?? "") ? t(error) : void 0;
	const fieldError = (field) => error && errorField === field ? t(error) : void 0;
	const fieldErrorProps = (field) => errorField === field ? {
		"aria-invalid": "true",
		"aria-describedby": `subscription-${field}-error`
	} : {};
	let plan = null;
	let expiresAt = null;
	let plans = [];
	let payments = [];
	let paymentsMeta = parseCursorMeta(null, 10);
	let paymentsError = null;
	let paymentAccounts = null;
	let loadError = null;
	const canSubmit = selected?.role === "owner" || Boolean(user.is_super_admin);
	if (selected) {
		const paymentParams = new URLSearchParams({ per_page: "10" });
		if (paymentCursor) paymentParams.set("cursor", paymentCursor);
		const [res, paymentsRes] = await Promise.all([apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/subscription`), canSubmit ? apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/subscription/payments?${paymentParams.toString()}`) : Promise.resolve(null)]);
		if (res.status >= 200 && res.status < 300 && res.body.data) {
			plan = res.body.data.plan;
			expiresAt = res.body.data.expires_at;
			plans = res.body.data.plans ?? [];
			paymentAccounts = res.body.data.payment_accounts ?? null;
		} else loadError = res.body.errors?.[0]?.message || t("Could not load subscription details.");
		if (paymentsRes) {
			if (paymentsRes.status >= 200 && paymentsRes.status < 300) {
				payments = paymentsRes.body.data ?? [];
				paymentsMeta = parseCursorMeta(paymentsRes.body.meta, 10);
			} else paymentsError = paymentsRes.body.errors?.[0]?.message || t("Could not load payment history.");
		}
	}
	const currentPath = selected ? `/dashboard/subscription?restaurant=${encodeURIComponent(rid)}` : "/dashboard/subscription";
	const paidPlans = plans.filter((candidate) => Number(candidate.price) > 0);
	const expired = expiresAt ? new Date(expiresAt).getTime() < Date.now() : false;
	const planStatusLabel = expired ? "Expired" : "Active";
	const planStatusTone = expired ? "danger" : "positive";
	const oldPayment = selected ? await consumeFormState(Astro.session, `subscription_payment:${rid}`) : {};
	const oldPlanId = paidPlans.some((candidate) => candidate.id === oldPayment.subscription_plan_id) ? oldPayment.subscription_plan_id : paidPlans[0]?.id ?? "";
	const oldMethod = [
		"bkash",
		"nagad",
		"bank_transfer"
	].includes(oldPayment.method) ? oldPayment.method : "bkash";
	const oldAmount = oldPayment.amount ?? paidPlans[0]?.price ?? "";
	const oldTransactionId = oldPayment.transaction_id ?? "";
	const oldSenderReference = oldPayment.sender_reference ?? "";
	const oldNotes = oldPayment.notes ?? "";
	const bankTransfer = paymentAccounts?.bank_transfer ?? null;
	const bankRows = bankTransfer ? [
		{
			label: t("Bank"),
			value: bankTransfer.bank_name
		},
		{
			label: t("Account name"),
			value: bankTransfer.account_name
		},
		{
			label: t("Account number"),
			value: bankTransfer.account_number
		},
		{
			label: t("Branch"),
			value: bankTransfer.branch
		},
		{
			label: t("Routing number"),
			value: bankTransfer.routing_number
		}
	].filter((row) => Boolean(row.value)) : [];
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Subscription")} · AmarMenu`,
		"active": "subscription",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Subscription")}`,
		"title": t("Subscription & billing"),
		"description": t("Review your plan, submit manual payments and track verification.")
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<a href="/pricing" class="inline-flex h-9 items-center rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Compare plans")} </a> ` })} ${renderComponent($$result, "Notice", $$Notice, { "message": notice })} ${loadError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${loadError}</p>`}${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to view subscription billing.")}</p> </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <div class="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Submit a payment")}</h2> <p class="mt-1 text-sm text-body"> ${t("Send the plan amount via bKash, Nagad or bank transfer, then submit the transaction details for verification.")} </p> ${formError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${formError}</p>`} ${canSubmit ? paidPlans.length === 0 ? renderTemplate`<div class="mt-5 rounded-sm border border-dashed border-hairline bg-canvas p-4 text-sm text-body"> ${t("No paid plans are currently available for submission.")} </div>` : renderTemplate`<form method="post" action="/api/billing/action" class="mt-5 space-y-3" data-subscription-payment-form> <input type="hidden" name="intent" value="submit_payment"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="return_to"${addAttribute(currentPath, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Subscription plan"),
		"required": true,
		"error": fieldError("subscription_plan_id"),
		"errorId": "subscription-subscription_plan_id-error"
	}, { "default": ($$result) => renderTemplate` <select name="subscription_plan_id" required${addAttribute(inputClass, "class")} data-billing-plan${spreadAttributes(fieldErrorProps("subscription_plan_id"))}> ${paidPlans.map((candidate) => renderTemplate`<option${addAttribute(candidate.id, "value")}${addAttribute(candidate.price, "data-price")}${addAttribute(candidate.id === oldPlanId, "selected")}> ${candidate.name} — ${formatMoney(candidate.price, candidate.currency)} ${t(billingPeriodLabel(candidate.billing_period))} </option>`)} </select> ` })} <div class="grid gap-3 sm:grid-cols-2"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Payment method"),
		"required": true,
		"error": fieldError("method"),
		"errorId": "subscription-method-error"
	}, { "default": ($$result) => renderTemplate` <select name="method" required${addAttribute(inputClass, "class")} data-payment-method${spreadAttributes(fieldErrorProps("method"))}> <option value="bkash"${addAttribute(oldMethod === "bkash", "selected")}>bKash</option> <option value="nagad"${addAttribute(oldMethod === "nagad", "selected")}>Nagad</option> <option value="bank_transfer"${addAttribute(oldMethod === "bank_transfer", "selected")}>${t("Bank transfer")}</option> </select> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Amount (BDT)"),
		"required": true,
		"error": fieldError("amount"),
		"errorId": "subscription-amount-error"
	}, { "default": ($$result) => renderTemplate` <input name="amount" type="number" min="1" step="0.01" required${addAttribute(oldAmount, "value")}${addAttribute(inputClass, "class")} data-billing-amount${spreadAttributes(fieldErrorProps("amount"))}> ` })} </div> <div class="rounded-sm border border-hairline bg-canvas p-4 text-sm"> <p class="font-mono text-[11px] uppercase tracking-[0.6px] text-mute">${t("Pay to")}</p> <div class="mt-2 space-y-2" data-payment-details="bkash"${addAttribute(oldMethod !== "bkash", "hidden")}> ${paymentAccounts?.bkash?.account_number ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="text-body">${t("Send the plan amount to this bKash number, then submit the transaction details below.")}</p> <p class="font-mono text-base font-semibold text-ink">${paymentAccounts.bkash.account_number}</p> ` })}` : renderTemplate`<p class="text-body">${t("bKash receiving number is not configured yet. Contact platform support.")}</p>`} </div> <div class="mt-2 space-y-2" data-payment-details="nagad"${addAttribute(oldMethod !== "nagad", "hidden")}> ${paymentAccounts?.nagad?.account_number ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="text-body">${t("Send the plan amount to this Nagad number, then submit the transaction details below.")}</p> <p class="font-mono text-base font-semibold text-ink">${paymentAccounts.nagad.account_number}</p> ` })}` : renderTemplate`<p class="text-body">${t("Nagad receiving number is not configured yet. Contact platform support.")}</p>`} </div> <div class="mt-2 space-y-2" data-payment-details="bank_transfer"${addAttribute(oldMethod !== "bank_transfer", "hidden")}> ${bankRows.length > 0 ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="text-body">${t("Send the plan amount to this bank account, then submit the transaction details below.")}</p> <dl class="space-y-1.5"> ${bankRows.map((row) => renderTemplate`<div class="flex flex-wrap gap-x-2"> <dt class="text-mute">${row.label}:</dt> <dd class="break-all font-medium text-ink">${row.value}</dd> </div>`)} </dl> ` })}` : renderTemplate`<p class="text-body">${t("Bank transfer details are not configured yet. Contact platform support.")}</p>`} </div> ${paymentAccounts?.payment_instructions && renderTemplate`<p class="mt-3 border-t border-hairline pt-3 whitespace-pre-line text-body">${paymentAccounts.payment_instructions}</p>`} </div> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Transaction ID"),
		"required": true,
		"error": fieldError("transaction_id"),
		"errorId": "subscription-transaction_id-error"
	}, { "default": ($$result) => renderTemplate` <input name="transaction_id" required maxlength="255"${addAttribute(oldTransactionId, "value")}${addAttribute(t("e.g. TXN-7A91XX"), "placeholder")}${addAttribute(inputClass, "class")}${spreadAttributes(fieldErrorProps("transaction_id"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Sender number"),
		"required": true,
		"error": fieldError("sender_reference"),
		"errorId": "subscription-sender_reference-error"
	}, { "default": ($$result) => renderTemplate` <input name="sender_reference" required inputmode="numeric" pattern="[0-9]{11}" minlength="11" maxlength="11"${addAttribute(oldSenderReference, "value")} placeholder="01XXXXXXXXX"${addAttribute(t("Sender number must be exactly 11 digits."), "title")}${addAttribute(inputClass, "class")}${spreadAttributes(fieldErrorProps("sender_reference"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Note (optional)"),
		"error": fieldError("notes"),
		"errorId": "subscription-notes-error"
	}, { "default": ($$result) => renderTemplate` <textarea name="notes" rows="2" maxlength="1000"${addAttribute(t("Anything platform review should know"), "placeholder")}${addAttribute(inputClass, "class")}${spreadAttributes(fieldErrorProps("notes"))}>${oldNotes}</textarea> ` })} <button type="submit" data-payment-submit${addAttribute(t("Submit for verification"), "data-idle-label")}${addAttribute(t("Submitting for verification..."), "data-submitting-label")}${addAttribute([buttonPrimaryClass, "w-full"], "class:list")}> <span class="hidden size-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" data-payment-submit-spinner aria-hidden="true"></span> <span data-payment-submit-label aria-live="polite">${t("Submit for verification")}</span> </button> </form>` : renderTemplate`<div class="mt-5 rounded-sm border border-dashed border-hairline bg-canvas p-4 text-sm text-body"> ${t("Only restaurant owners can submit subscription payments. Ask the owner on your team to submit this payment.")} </div>`} </section> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <div class="flex items-start justify-between gap-3"> <div> <p class="eyebrow text-mute">${t("Current plan")}</p> <h2 class="mt-1.5 text-2xl font-semibold tracking-[-0.8px] text-ink">${plan?.name ?? t("No plan assigned")}</h2> </div> ${plan && renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, {
		"label": planStatusLabel,
		"tone": planStatusTone
	})}`} </div> ${plan ? renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <p class="mt-4 text-4xl font-semibold tracking-[-1.6px] text-ink"> ${formatMoney(plan.price, plan.currency)} <span class="text-sm font-medium tracking-normal text-mute"> ${t(billingPeriodLabel(plan.billing_period))}</span> </p> <p class="mt-2 text-sm text-body"> ${expiresAt ? `${expired ? t("Expired on") : t("Next renewal")}: ${formatDate(expiresAt)}` : Number(plan.price) === 0 ? t("Free plan — no renewal required.") : t("No renewal date set yet.")} </p> ${plan.description && renderTemplate`<p class="mt-3 text-sm text-body">${plan.description}</p>`} <ul class="mt-5 space-y-2.5 border-t border-hairline pt-5 text-sm text-ink"> ${plan.features.length === 0 && renderTemplate`<li class="text-mute">${t("No feature details configured for this plan.")}</li>`} ${plan.features.map((feature) => renderTemplate`<li class="flex items-start gap-2.5"><span aria-hidden="true" class="text-link">✓</span>${feature}</li>`)} </ul> <dl class="mt-5 grid grid-cols-2 gap-2 border-t border-hairline pt-4 text-center sm:grid-cols-4"> <div class="rounded-sm border border-hairline bg-canvas px-2 py-2"> <dt class="text-[11px] text-mute">${t("Products")}</dt> <dd class="mt-1 text-xs font-medium text-ink">${planLimitLabel(plan.max_products, "product", locale)}</dd> </div> <div class="rounded-sm border border-hairline bg-canvas px-2 py-2"> <dt class="text-[11px] text-mute">${t("Tables")}</dt> <dd class="mt-1 text-xs font-medium text-ink">${planLimitLabel(plan.max_tables, "table", locale)}</dd> </div> <div class="rounded-sm border border-hairline bg-canvas px-2 py-2"> <dt class="text-[11px] text-mute">${t("Staff")}</dt> <dd class="mt-1 text-xs font-medium text-ink">${planLimitLabel(plan.max_staff, "account", locale)}</dd> </div> <div class="rounded-sm border border-hairline bg-canvas px-2 py-2"> <dt class="text-[11px] text-mute">${t("Images per product")}</dt> <dd class="mt-1 text-xs font-medium text-ink"> ${planLimitLabel(plan.max_images_per_product, "image", locale)} ${t("per product")} </dd> </div> </dl> ` })}` : renderTemplate`<p class="mt-4 text-sm text-body"> ${t("No subscription plan is active for this restaurant yet. Choose a plan and submit a payment below, or contact platform support.")} </p>`} </section> </div> ${canSubmit ? renderTemplate`<section class="mt-6"> <div class="flex items-center justify-between gap-3"> <h2 id="payment-history" class="scroll-mt-24 text-lg font-semibold tracking-[-0.4px] text-ink">${t("Payment history")}</h2> <span class="font-mono text-xs text-mute">${payments.length} ${t("payments")}</span> </div> ${paymentsError && renderTemplate`<p class="mt-3 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${paymentsError}</p>`} <div class="mt-3 overflow-x-auto rounded-md border border-hairline bg-elevated shadow-whisper"> <table class="w-full min-w-[760px] text-left text-sm"> <thead class="border-b border-hairline bg-canvas"> <tr class="font-mono text-[11px] uppercase text-mute"> <th scope="col" class="px-4 py-3 font-medium">${t("Date")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Plan")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Method")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Reference")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Amount")}</th> <th scope="col" class="px-4 py-3 font-medium">${t("Status")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${payments.length === 0 && !loadError && !paymentsError && renderTemplate`<tr> <td class="px-4 py-8 text-center text-sm text-mute" colspan="6">${t("No payments submitted yet.")}</td> </tr>`} ${payments.map((payment) => renderTemplate`<tr> <td class="px-4 py-3 text-body">${formatDateTime(payment.created_at)}</td> <td class="px-4 py-3 text-ink">${payment.plan?.name ?? "—"}</td> <td class="px-4 py-3 text-body">${t(paymentMethodLabel(payment.method))}</td> <td class="px-4 py-3"> <div class="font-mono text-xs text-body">${payment.transaction_id}</div> <div class="mt-0.5 font-mono text-[11px] text-mute">${payment.sender_reference}</div> </td> <td class="px-4 py-3 font-mono text-ink">${formatMoney(payment.amount, payment.currency)}</td> <td class="px-4 py-3"> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": payment.status })} ${payment.rejection_reason && renderTemplate`<p class="mt-1 max-w-xs text-xs text-error">${payment.rejection_reason}</p>`} ${payment.review_notes && renderTemplate`<p class="mt-1 max-w-xs text-xs text-mute">${payment.review_notes}</p>`} </td> </tr>`)} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/subscription",
		"params": { restaurant: rid },
		"nextCursor": paymentsMeta.next_cursor,
		"prevCursor": paymentsMeta.prev_cursor,
		"perPage": paymentsMeta.per_page,
		"itemCount": payments.length,
		"ariaLabel": "Payment history pagination"
	})} </section>` : renderTemplate`<p class="mt-6 rounded-sm border border-dashed border-hairline bg-elevated px-4 py-3 text-sm text-body"> ${t("Only restaurant owners can view subscription payment history.")} </p>`} ` })}`}` })}${renderScript($$result, "/src/pages/dashboard/subscription.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/subscription.astro", void 0);
var $$file = "/app/src/pages/dashboard/subscription.astro";
var $$url = "/dashboard/subscription";
// \0virtual:astro:page:src/pages/dashboard/subscription@_@astro
var page = () => subscription_exports;
export { page };
