import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { n as parseCursorMeta, t as $$CursorPagination } from "./CursorPagination_Xx4RoeuP.mjs";
import { t as $$DashboardShell } from "./DashboardShell_DvHMFTlF.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { t as $$PageHeader } from "./PageHeader_4sq_J67z.mjs";
import { t as $$StatusPill } from "./StatusPill_NQfY78-S.mjs";
import { t as $$WorkflowLiveUpdates } from "./WorkflowLiveUpdates_CcFBEP4Z.mjs";
import { t as apiFetch } from "./api_DrMzr9fs.mjs";
import { t as consumeFormState } from "./form-state_B-GDLPS_.mjs";
import { o as loadSession, s as selectMembership } from "./dashboard_D7KR1hzr.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
import { t as workflowBillSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
import { d as humanize, l as formatMoney, p as inputClass, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
// src/pages/dashboard/bills.astro
var bills_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Bills,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Bills = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Bills;
	const session = await loadSession(Astro.cookies, isSecureRequest(Astro.request));
	if (!session) return Astro.redirect("/login");
	const { user, memberships, active } = session;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const requested = Astro.url.searchParams.get("restaurant");
	const selected = selectMembership(active, requested);
	const rid = selected?.restaurant.id ?? "";
	const role = selected?.role ?? "";
	const canViewBills = [
		"owner",
		"manager",
		"cashier"
	].includes(role);
	const canRecordPayments = [
		"owner",
		"manager",
		"cashier"
	].includes(role);
	const canRequestRefunds = [
		"owner",
		"manager",
		"cashier"
	].includes(role);
	const canApproveRefunds = ["owner", "manager"].includes(role);
	const canRecordRefunds = [
		"owner",
		"manager",
		"cashier"
	].includes(role);
	const error = Astro.url.searchParams.get("error");
	const errorField = Astro.url.searchParams.get("error_field");
	const notice = Astro.url.searchParams.get("notice");
	const perPage = 20;
	const tableCursor = Astro.url.searchParams.get("tables_cursor")?.trim() ?? "";
	const billCursor = Astro.url.searchParams.get("cursor")?.trim() ?? "";
	const orderCursor = Astro.url.searchParams.get("orders_cursor")?.trim() ?? "";
	const billOrdersCursor = Astro.url.searchParams.get("bill_orders_cursor")?.trim() ?? "";
	const paymentsCursor = Astro.url.searchParams.get("payments_cursor")?.trim() ?? "";
	const refundsCursor = Astro.url.searchParams.get("refunds_cursor")?.trim() ?? "";
	const restoredState = selected ? await consumeFormState(Astro.session, `table_bill_action:${rid}`) : {};
	const restoredPaymentState = selected ? await consumeFormState(Astro.session, `counter_payment_action:${rid}`) : {};
	const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
	const requestedTableId = Astro.url.searchParams.get("table_id") ?? restoredState.table_id ?? "";
	const requestedBillId = Astro.url.searchParams.get("bill") ?? restoredState.bill_id ?? "";
	const restoredOrderIds = (restoredState.order_ids ?? "").split(",").filter((id) => uuidPattern.test(id));
	const selectedOrderIds = new Set(restoredOrderIds);
	const restoredPaymentOrderIds = new Set((restoredPaymentState.payment_order_ids ?? "").split(",").filter((id) => uuidPattern.test(id)));
	const showTableFieldError = Boolean(error && errorField === "table_id" && restoredState.intent === "create_bill");
	const showCreateOrderFieldError = Boolean(error && errorField === "order_ids" && restoredState.intent === "create_bill");
	const showAppendOrderFieldError = Boolean(error && errorField === "order_ids" && restoredState.intent === "append_orders");
	const tablesHref = `/dashboard/tables${selected ? `?restaurant=${encodeURIComponent(rid)}` : ""}`;
	let tables = [];
	let tablesMeta = parseCursorMeta(null, perPage);
	let bills = [];
	let billsMeta = parseCursorMeta(null, perPage);
	let eligibleOrders = [];
	let eligibleOrdersMeta = parseCursorMeta(null, perPage);
	let selectedBill = null;
	let selectedBillOrders = [];
	let selectedBillOrdersMeta = parseCursorMeta(null, perPage);
	let payments = [];
	let paymentsMeta = parseCursorMeta(null, perPage);
	let refundRequests = [];
	let refundRequestsMeta = parseCursorMeta(null, perPage);
	let pageError = null;
	let tableId = "";
	let selectedBillId = "";
	if (selected && canViewBills) {
		const tableParams = new URLSearchParams({ per_page: String(perPage) });
		if (tableCursor) tableParams.set("cursor", tableCursor);
		const tableResult = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/tables?${tableParams.toString()}`);
		if (tableResult.status >= 200 && tableResult.status < 300 && Array.isArray(tableResult.body.data)) {
			tables = tableResult.body.data;
			tablesMeta = parseCursorMeta(tableResult.body.meta, perPage);
		} else pageError = tableResult.body.errors?.[0]?.message || "Could not load tables.";
		tableId = tables.some((table) => table.id === requestedTableId) ? requestedTableId : "";
		selectedBillId = uuidPattern.test(requestedBillId) ? requestedBillId : "";
		const billParams = new URLSearchParams({ per_page: String(perPage) });
		if (billCursor) billParams.set("cursor", billCursor);
		if (tableId) billParams.set("table_id", tableId);
		const billResult = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/table-bills?${billParams.toString()}`);
		if (billResult.status >= 200 && billResult.status < 300 && Array.isArray(billResult.body.data)) {
			bills = billResult.body.data;
			billsMeta = parseCursorMeta(billResult.body.meta, perPage);
		} else pageError ??= billResult.body.errors?.[0]?.message || "Could not load table bills.";
		if (tableId) {
			const orderParams = new URLSearchParams({
				per_page: String(perPage),
				table_id: tableId
			});
			if (orderCursor) orderParams.set("cursor", orderCursor);
			const orderResult = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/table-bills/eligible-orders?${orderParams.toString()}`);
			if (orderResult.status >= 200 && orderResult.status < 300 && Array.isArray(orderResult.body.data)) {
				eligibleOrders = orderResult.body.data;
				eligibleOrdersMeta = parseCursorMeta(orderResult.body.meta, perPage);
			} else pageError ??= orderResult.body.errors?.[0]?.message || "Could not load eligible orders.";
		}
		if (selectedBillId) {
			const billResult = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/table-bills/${encodeURIComponent(selectedBillId)}`);
			if (billResult.status >= 200 && billResult.status < 300 && billResult.body.data && billResult.body.data.restaurant_table_id === tableId) {
				selectedBill = billResult.body.data;
				const membershipParams = new URLSearchParams({ per_page: String(perPage) });
				if (billOrdersCursor) membershipParams.set("cursor", billOrdersCursor);
				const membershipResult = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/table-bills/${encodeURIComponent(selectedBillId)}/orders?${membershipParams.toString()}`);
				if (membershipResult.status >= 200 && membershipResult.status < 300 && Array.isArray(membershipResult.body.data)) {
					selectedBillOrders = membershipResult.body.data;
					selectedBillOrdersMeta = parseCursorMeta(membershipResult.body.meta, perPage);
				} else pageError ??= membershipResult.body.errors?.[0]?.message || "Could not load bill orders.";
				const paymentParams = new URLSearchParams({ per_page: String(perPage) });
				if (paymentsCursor) paymentParams.set("cursor", paymentsCursor);
				const paymentsResult = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/table-bills/${encodeURIComponent(selectedBillId)}/payments?${paymentParams.toString()}`);
				if (paymentsResult.status >= 200 && paymentsResult.status < 300 && Array.isArray(paymentsResult.body.data)) {
					payments = paymentsResult.body.data;
					paymentsMeta = parseCursorMeta(paymentsResult.body.meta, perPage);
				} else pageError ??= paymentsResult.body.errors?.[0]?.message || "Could not load payment history.";
				const refundParams = new URLSearchParams({ per_page: String(perPage) });
				if (refundsCursor) refundParams.set("cursor", refundsCursor);
				const refundsResult = await apiFetch(Astro.cookies, `/restaurants/${encodeURIComponent(rid)}/table-bills/${encodeURIComponent(selectedBillId)}/refund-requests?${refundParams.toString()}`);
				if (refundsResult.status >= 200 && refundsResult.status < 300 && Array.isArray(refundsResult.body.data)) {
					refundRequests = refundsResult.body.data;
					refundRequestsMeta = parseCursorMeta(refundsResult.body.meta, perPage);
				} else pageError ??= refundsResult.body.errors?.[0]?.message || "Could not load refund requests.";
			} else {
				pageError ??= billResult.body.errors?.[0]?.message || "Could not load the selected bill.";
				selectedBillId = "";
			}
		}
	} else if (selected) pageError = "You do not have permission to view table bills.";
	const pageParams = (overrides = {}) => {
		const params = {
			restaurant: rid,
			table_id: tableId || null,
			bill: selectedBillId || null,
			cursor: billCursor || null,
			orders_cursor: orderCursor || null,
			bill_orders_cursor: billOrdersCursor || null,
			payments_cursor: paymentsCursor || null,
			refunds_cursor: refundsCursor || null
		};
		for (const [key, value] of Object.entries(overrides)) params[key] = value;
		return params;
	};
	const billBackParams = new URLSearchParams({ restaurant: rid });
	if (tableId) billBackParams.set("table_id", tableId);
	if (billCursor) billBackParams.set("cursor", billCursor);
	if (orderCursor) billBackParams.set("orders_cursor", orderCursor);
	if (billOrdersCursor) billBackParams.set("bill_orders_cursor", billOrdersCursor);
	if (paymentsCursor) billBackParams.set("payments_cursor", paymentsCursor);
	if (refundsCursor) billBackParams.set("refunds_cursor", refundsCursor);
	if (selectedBillId) billBackParams.set("bill", selectedBillId);
	const backTo = `/dashboard/bills?${billBackParams.toString()}`;
	const pollParams = new URLSearchParams({
		resource: "bills",
		restaurant: rid,
		per_page: String(perPage)
	});
	if (tableId) pollParams.set("table_id", tableId);
	if (billCursor) pollParams.set("cursor", billCursor);
	if (orderCursor) pollParams.set("orders_cursor", orderCursor);
	const pollEndpoint = `/api/dashboard/workflow-updates?${pollParams.toString()}`;
	const initialSnapshot = workflowBillSnapshot(bills, eligibleOrders);
	const paymentErrorField = errorField ?? "";
	const actionError = Boolean(error && restoredPaymentState.intent);
	const showPaymentMethodError = Boolean(error && paymentErrorField === "payment_method");
	const showPaymentAmountError = Boolean(error && paymentErrorField === "payment_amount");
	const showRefundAmountError = Boolean(error && paymentErrorField === "refund_amount");
	const showRefundReasonError = Boolean(error && paymentErrorField === "refund_reason");
	const showAdjustmentAmountError = Boolean(error && paymentErrorField === "adjustment_amount");
	const showAdjustmentReasonError = Boolean(error && paymentErrorField === "adjustment_reason");
	const showDecisionReasonError = Boolean(error && paymentErrorField === "decision_reason");
	const paymentIdempotencyKey = restoredPaymentState.intent === "record_payment" ? restoredPaymentState.idempotency_key ?? globalThis.crypto.randomUUID() : globalThis.crypto.randomUUID();
	const billHasDue = selectedBill !== null && !/^0+(?:\.0+)?$/.test(selectedBill.due_amount);
	return renderTemplate`${renderComponent($$result, "DashboardShell", $$DashboardShell, {
		"title": `${t("Table bills")} · AmarMenu`,
		"active": "bills",
		"user": user,
		"memberships": memberships,
		"selected": selected
	}, { "default": ($$result) => renderTemplate` ${renderComponent($$result, "PageHeader", $$PageHeader, {
		"eyebrow": `AmarMenu · ${t("Table bills")}`,
		"title": t("Consolidated table billing"),
		"description": t("Group eligible orders from one table into an open bill, then record counter payments and approved refunds.")
	}, { "default": ($$result) => renderTemplate`${selected && renderTemplate`${maybeRenderHead($$result)}<a${addAttribute(tablesHref, "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Tables & QR")}</a>`}` })} ${!selected ? renderTemplate`<section class="mt-8 rounded-md border border-dashed border-hairline bg-elevated p-8 text-center"> <p class="text-sm text-body">${t("You need an active restaurant membership to manage table bills.")}</p> </section>` : !canViewBills ? renderTemplate`<section class="mt-8 rounded-md border border-error/20 bg-error/5 p-5 text-sm text-error" role="alert"> ${t("You do not have permission to view table bills.")} </section>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${error && !showTableFieldError && !showCreateOrderFieldError && !showAppendOrderFieldError && !actionError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${t(error)}</p>`} ${notice && renderTemplate`<p class="mt-4 rounded-sm border border-success/20 bg-success/5 px-3 py-2 text-sm text-success" role="status">${t(notice)}</p>`} ${pageError && renderTemplate`<p class="mt-4 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${t(pageError)}</p>`} ${renderComponent($$result, "WorkflowLiveUpdates", $$WorkflowLiveUpdates, {
		"endpoint": pollEndpoint,
		"initialSnapshot": initialSnapshot,
		"restaurantId": rid,
		"audience": "bills"
	})} <section class="mt-6 grid gap-5 xl:grid-cols-[minmax(240px,0.75fr)_minmax(0,1.5fr)]"> <div class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Choose a table")}</h2> <form method="get" action="/dashboard/bills" class="mt-4 space-y-3"> <input type="hidden" name="restaurant"${addAttribute(rid, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Restaurant table"),
		"required": true,
		"error": showTableFieldError ? t(error ?? "") : void 0,
		"errorId": "table_id-error"
	}, { "default": ($$result) => renderTemplate` <select name="table_id" required${addAttribute(inputClass, "class")}${addAttribute(showTableFieldError ? "true" : void 0, "aria-invalid")}${addAttribute(showTableFieldError ? "table_id-error" : void 0, "aria-describedby")}> <option value="">${t("Select a table")}</option> ${tables.filter((table) => table.is_active).map((table) => renderTemplate`<option${addAttribute(table.id, "value")}${addAttribute(table.id === tableId, "selected")}>${table.name} · ${t(humanize(table.status))}</option>`)} </select> ` })} <button type="submit"${addAttribute(buttonSecondaryClass, "class")}>${t("Load table orders")}</button> </form> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/bills",
		"params": { restaurant: rid },
		"nextCursor": tablesMeta.next_cursor,
		"prevCursor": tablesMeta.prev_cursor,
		"perPage": perPage,
		"itemCount": tables.length,
		"ariaLabel": "Table pages",
		"cursorKey": "tables_cursor"
	})} ${tableId && renderTemplate`<p class="mt-4 border-t border-hairline pt-4 text-xs leading-5 text-body"> ${t("A table cannot be released while active orders, open bills, or outstanding balances remain.")} </p>`} </div> <section class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <div class="flex flex-wrap items-start justify-between gap-3"> <div> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Eligible orders")}</h2> <p class="mt-1 text-xs text-mute">${tableId ? t("Only unpaid, active dine-in orders from the selected table are eligible.") : t("Choose a table to load eligible orders.")}</p> </div> ${tableId && renderTemplate`${renderComponent($$result, "StatusPill", $$StatusPill, { "label": tables.find((table) => table.id === tableId)?.name ?? "" })}`} </div> ${tableId && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` ${eligibleOrders.length === 0 ? renderTemplate`<p class="mt-4 rounded-sm border border-dashed border-hairline px-4 py-6 text-center text-sm text-mute">${t("No eligible orders for this table.")}</p>` : renderTemplate`<form method="post" action="/api/table-bills/action" class="mt-4"> <input type="hidden" name="intent" value="create_bill"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="table_id"${addAttribute(tableId, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> <div class="overflow-x-auto"> <table class="w-full min-w-[560px] text-left text-sm"> <thead class="border-b border-hairline text-xs text-mute"> <tr> <th class="py-2 pr-3 font-medium">${t("Select")}</th> <th class="py-2 pr-3 font-medium">${t("Order")}</th> <th class="py-2 pr-3 font-medium">${t("Order status")}</th> <th class="py-2 pr-3 font-medium">${t("Payment status")}</th> <th class="py-2 text-right font-medium">${t("Total")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${eligibleOrders.map((order) => renderTemplate`<tr> <td class="py-3 pr-3"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": `${t("Select order")} ${order.order_number}`,
		"labelClass": "sr-only",
		"layout": "inline",
		"controlFirst": true,
		"class": "flex justify-center"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="order_ids[]"${addAttribute(order.id, "value")}${addAttribute(selectedOrderIds.has(order.id), "checked")}${addAttribute(showCreateOrderFieldError ? "true" : void 0, "aria-invalid")}${addAttribute(showCreateOrderFieldError ? "create_order_ids-error" : void 0, "aria-describedby")} class="h-4 w-4 rounded border-hairline accent-brand"> ` })} </td> <td class="py-3 pr-3"> <span class="font-mono text-xs font-medium text-ink">${order.order_number}</span> <span class="mt-1 block text-xs text-mute">${order.placed_at ? new Date(order.placed_at).toLocaleString(locale) : t("Time unavailable")}</span> </td> <td class="py-3 pr-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(humanize(order.status)) })}</td> <td class="py-3 pr-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(humanize(order.payment_status)) })}</td> <td class="py-3 text-right font-mono text-xs text-ink">${formatMoney(order.total, order.currency)}</td> </tr>`)} </tbody> </table> </div> ${showCreateOrderFieldError && renderTemplate`<p id="create_order_ids-error" class="mt-3 text-xs text-error" role="alert">${t(error ?? "")}</p>`} <button type="submit"${addAttribute(`inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none mt-4`, "class")}>${t("Create consolidated bill")}</button> </form>`} ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/bills",
		"params": pageParams({ orders_cursor: null }),
		"nextCursor": eligibleOrdersMeta.next_cursor,
		"prevCursor": eligibleOrdersMeta.prev_cursor,
		"perPage": perPage,
		"itemCount": eligibleOrders.length,
		"ariaLabel": "Eligible order pages",
		"cursorKey": "orders_cursor"
	})} ` })}`} ${selectedBill && renderTemplate`<form method="post" action="/api/table-bills/action" class="mt-6 border-t border-hairline pt-5"> <input type="hidden" name="intent" value="append_orders"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="bill_id"${addAttribute(selectedBill.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Append eligible orders to this open bill"),
		"required": true,
		"error": showAppendOrderFieldError ? t(error ?? "") : void 0,
		"errorId": "append_order_ids-error"
	}, { "default": ($$result) => renderTemplate` <select name="order_ids[]" multiple required${addAttribute(`w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft min-h-28`, "class")}${addAttribute(t("Select orders to append"), "aria-label")}${addAttribute(showAppendOrderFieldError ? "true" : void 0, "aria-invalid")}${addAttribute(showAppendOrderFieldError ? "append_order_ids-error" : void 0, "aria-describedby")}> ${eligibleOrders.map((order) => renderTemplate`<option${addAttribute(order.id, "value")}${addAttribute(selectedOrderIds.has(order.id), "selected")}> ${order.order_number} · ${formatMoney(order.total, order.currency)} </option>`)} </select> ` })} <p class="mt-2 text-xs text-mute">${t("Hold Ctrl or Command to select multiple orders.")}</p> <button type="submit"${addAttribute(`inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none mt-3`, "class")}>${t("Append orders")}</button> </form>`} </section> </section> <section class="mt-8"> <div class="flex flex-wrap items-end justify-between gap-3"> <div> <h2 class="text-lg font-semibold tracking-[-0.4px] text-ink">${t("Table bills")}</h2> <p class="mt-1 text-xs text-mute">${tableId ? t("Bills for the selected table.") : t("Open and closed table bill records for this restaurant.")}</p> </div> <span class="font-mono text-xs text-mute">${bills.length} ${t("on this page")}</span> </div> ${bills.length === 0 ? renderTemplate`<p class="mt-4 rounded-md border border-dashed border-hairline bg-elevated p-6 text-center text-sm text-mute">${t("No table bills found.")}</p>` : renderTemplate`<div class="mt-4 grid gap-4 lg:grid-cols-2"> ${bills.map((bill) => renderTemplate`<article class="rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <div class="flex flex-wrap items-start justify-between gap-3"> <div> <p class="font-mono text-xs text-mute">${t("Bill")} · ${bill.id.slice(0, 8)}</p> <h3 class="mt-1 font-semibold text-ink">${bill.table?.name ?? t("Table unavailable")}</h3> <p class="mt-1 text-xs text-mute">${bill.orders_count} ${t("orders")} · ${bill.created_at ? new Date(bill.created_at).toLocaleString(locale) : t("Time unavailable")}</p> </div> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(humanize(bill.status)) })} </div> <dl class="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-sm"> <div><dt class="text-xs text-mute">${t("Grand total")}</dt><dd class="mt-1 font-mono font-medium text-ink">${formatMoney(bill.total, bill.currency)}</dd></div> <div><dt class="text-xs text-mute">${t("Outstanding due")}</dt><dd class="mt-1 font-mono font-medium text-ink">${formatMoney(bill.due_amount, bill.currency)}</dd></div> <div><dt class="text-xs text-mute">${t("Paid amount")}</dt><dd class="mt-1 font-mono text-body">${formatMoney(bill.paid_amount, bill.currency)}</dd></div> <div><dt class="text-xs text-mute">${t("Bill status")}</dt><dd class="mt-1 text-body">${t(humanize(bill.status))}</dd></div> </dl> <a${addAttribute(`/dashboard/bills?restaurant=${encodeURIComponent(rid)}&table_id=${encodeURIComponent(bill.restaurant_table_id)}&bill=${encodeURIComponent(bill.id)}`, "href")}${addAttribute(`${buttonSecondaryClass} mt-4`, "class")}> ${t("View bill details")} </a> </article>`)} </div>`} ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/bills",
		"params": pageParams({ cursor: null }),
		"nextCursor": billsMeta.next_cursor,
		"prevCursor": billsMeta.prev_cursor,
		"perPage": perPage,
		"itemCount": bills.length,
		"ariaLabel": "Table bill pages"
	})} </section> ${selectedBill && renderTemplate`<section class="mt-8 rounded-md border border-hairline bg-elevated p-5 shadow-whisper"> <div class="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4"> <div> <p class="font-mono text-xs text-mute">${t("Bill")} · ${selectedBill.id.slice(0, 8)}</p> <h2 class="mt-1 text-lg font-semibold text-ink">${selectedBill.table?.name ?? t("Table unavailable")}</h2> <p class="mt-1 text-xs text-mute">${t("Created")} · ${selectedBill.created_at ? new Date(selectedBill.created_at).toLocaleString(locale) : t("Time unavailable")}</p> </div> <div class="flex flex-wrap items-center gap-2"> ${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(humanize(selectedBill.status)) })} ${selectedBill.status === "settled" && renderTemplate`<a${addAttribute(`/dashboard/bills/${encodeURIComponent(selectedBill.id)}/receipt?restaurant=${encodeURIComponent(rid)}`, "href")}${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}> ${t("Print bill receipt")} </a>`} </div> </div> <div class="mt-4 overflow-x-auto"> <table class="w-full min-w-[540px] text-left text-sm"> <thead class="border-b border-hairline text-xs text-mute"> <tr> <th class="py-2 pr-3 font-medium">${t("Order")}</th> <th class="py-2 pr-3 font-medium">${t("Order status")}</th> <th class="py-2 pr-3 font-medium">${t("Payment status")}</th> <th class="py-2 text-right font-medium">${t("Order total")}</th> <th class="py-2 text-right font-medium">${t("Order due")}</th> </tr> </thead> <tbody class="divide-y divide-hairline"> ${selectedBillOrders.map((order) => renderTemplate`<tr> <td class="py-3 pr-3 font-mono text-xs text-ink">${order.order_number}</td> <td class="py-3 pr-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(humanize(order.order_status)) })}</td> <td class="py-3 pr-3">${renderComponent($$result, "StatusPill", $$StatusPill, { "label": t(humanize(order.payment_status)) })}</td> <td class="py-3 text-right font-mono text-xs text-ink">${formatMoney(order.total, selectedBill.currency)}</td> <td class="py-3 text-right font-mono text-xs text-ink">${formatMoney(order.due_amount, selectedBill.currency)}</td> </tr>`)} </tbody> </table> </div> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/bills",
		"params": pageParams({ bill_orders_cursor: null }),
		"nextCursor": selectedBillOrdersMeta.next_cursor,
		"prevCursor": selectedBillOrdersMeta.prev_cursor,
		"perPage": perPage,
		"itemCount": selectedBillOrders.length,
		"ariaLabel": "Bill order pages",
		"cursorKey": "bill_orders_cursor"
	})} <dl class="mt-5 ml-auto grid max-w-sm grid-cols-2 gap-x-6 gap-y-2 border-t border-hairline pt-4 text-sm"> <dt class="text-mute">${t("Subtotal")}</dt><dd class="text-right font-mono text-ink">${formatMoney(selectedBill.subtotal, selectedBill.currency)}</dd> <dt class="text-mute">${t("Discount")}</dt><dd class="text-right font-mono text-ink">−${formatMoney(selectedBill.discount_amount, selectedBill.currency)}</dd> <dt class="text-mute">${t("VAT / tax")}</dt><dd class="text-right font-mono text-ink">${formatMoney(selectedBill.tax_amount, selectedBill.currency)}</dd> <dt class="text-mute">${t("Service charge")}</dt><dd class="text-right font-mono text-ink">${formatMoney(selectedBill.service_charge_amount, selectedBill.currency)}</dd> <dt class="border-t border-hairline pt-2 font-semibold text-ink">${t("Grand total")}</dt><dd class="border-t border-hairline pt-2 text-right font-mono font-semibold text-ink">${formatMoney(selectedBill.total, selectedBill.currency)}</dd> <dt class="text-mute">${t("Paid amount")}</dt><dd class="text-right font-mono text-ink">${formatMoney(selectedBill.paid_amount, selectedBill.currency)}</dd> <dt class="font-medium text-ink">${t("Outstanding due")}</dt><dd class="text-right font-mono font-medium text-ink">${formatMoney(selectedBill.due_amount, selectedBill.currency)}</dd> </dl> <p class="mt-4 rounded-sm border border-hairline bg-canvas px-3 py-2 text-xs leading-5 text-body"> ${t("Manual counter payments and approved refunds are recorded here. No online payment is processed.")} </p> <section class="mt-6 border-t border-hairline pt-5" aria-labelledby="counter-payments-title"> <h3 id="counter-payments-title" class="text-base font-semibold text-ink">${t("Payments")}</h3> ${canRecordPayments && selectedBill.status === "open" && billHasDue ? renderTemplate`<form method="post" action="/api/table-bills/action" class="mt-4 rounded-md border border-hairline bg-canvas p-4"> <input type="hidden" name="intent" value="record_payment"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="bill_id"${addAttribute(selectedBill.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> <input type="hidden" name="idempotency_key"${addAttribute(paymentIdempotencyKey, "value")}> ${actionError && restoredPaymentState.intent === "record_payment" && !showPaymentMethodError && !showPaymentAmountError && !paymentErrorField.startsWith("allocation_amount_") && renderTemplate`<p class="mb-3 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${t(error ?? "")}</p>`} <h4 class="text-sm font-semibold text-ink">${t("Record counter payment")}</h4> <div class="mt-3 grid gap-4 sm:grid-cols-2"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Payment method"),
		"required": true,
		"error": showPaymentMethodError ? t(error ?? "") : void 0,
		"errorId": "payment-method-error"
	}, { "default": ($$result) => renderTemplate` <select name="payment_method" required${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(showPaymentMethodError ? "true" : void 0, "aria-invalid")}${addAttribute(showPaymentMethodError ? "payment-method-error" : void 0, "aria-describedby")}> <option value="">${t("Select a payment method")}</option> ${[
		"cash",
		"bkash",
		"nagad",
		"card",
		"other"
	].map((method) => renderTemplate`<option${addAttribute(method, "value")}${addAttribute(restoredPaymentState.intent === "record_payment" && restoredPaymentState.payment_method === method, "selected")}> ${t(method === "bkash" ? "bKash" : method === "nagad" ? "Nagad" : humanize(method))} </option>`)} </select> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Payment amount"),
		"required": true,
		"error": showPaymentAmountError ? t(error ?? "") : void 0,
		"errorId": "payment-amount-error"
	}, { "default": ($$result) => renderTemplate` <input type="text" name="amount" required inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,2})?"${addAttribute(restoredPaymentState.intent === "record_payment" ? restoredPaymentState.amount : "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(showPaymentAmountError ? "true" : void 0, "aria-invalid")}${addAttribute(showPaymentAmountError ? "payment-amount-error" : void 0, "aria-describedby")}> ` })} </div> <fieldset class="mt-4"> <legend class="text-xs font-medium text-ink">${t("Allocate payment to orders")}</legend> <p class="mt-1 text-xs text-mute">${t("The order allocations must add up to the payment amount.")}</p> ${selectedBillOrders.map((order) => {
		const allocationErrorId = `allocation_amount_${order.order_id}`;
		const hasAllocationError = paymentErrorField === allocationErrorId;
		const oldAllocation = restoredPaymentState.intent === "record_payment" ? restoredPaymentState[allocationErrorId] ?? "" : "";
		return renderTemplate`<div class="mt-3 grid items-end gap-3 rounded-sm border border-hairline bg-elevated p-3 sm:grid-cols-[minmax(0,1fr)_minmax(150px,0.6fr)]"> ${renderComponent($$result, "FormField", $$FormField, {
			"label": `${order.order_number} · ${t("Due")} ${formatMoney(order.due_amount, selectedBill.currency)}`,
			"layout": "inline",
			"controlFirst": true,
			"class": "flex-row-reverse justify-end gap-3"
		}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="payment_order_ids[]"${addAttribute(order.order_id, "value")}${addAttribute(restoredPaymentOrderIds.has(order.order_id), "checked")} class="h-4 w-4 rounded border-hairline accent-brand"> ` })} ${renderComponent($$result, "FormField", $$FormField, {
			"label": `${t("Allocation for")} ${order.order_number}`,
			"error": hasAllocationError ? t(error ?? "") : void 0,
			"errorId": `${allocationErrorId}-error`
		}, { "default": ($$result) => renderTemplate` <input type="text"${addAttribute(allocationErrorId, "name")} inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,2})?"${addAttribute(oldAllocation, "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(hasAllocationError ? "true" : void 0, "aria-invalid")}${addAttribute(hasAllocationError ? `${allocationErrorId}-error` : void 0, "aria-describedby")}> ` })} </div>`;
	})} </fieldset> <div class="mt-4 grid gap-4 sm:grid-cols-2"> ${renderComponent($$result, "FormField", $$FormField, { "label": t("Payment reference (optional)") }, { "default": ($$result) => renderTemplate` <input type="text" name="reference" maxlength="120"${addAttribute(restoredPaymentState.intent === "record_payment" ? restoredPaymentState.reference : "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, { "label": t("Notes (optional)") }, { "default": ($$result) => renderTemplate` <textarea name="notes" rows="2" maxlength="5000"${addAttribute(`w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft min-h-20`, "class")}>${restoredPaymentState.intent === "record_payment" ? restoredPaymentState.notes : ""}</textarea> ` })} </div> <button type="submit"${addAttribute(`inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none mt-4`, "class")}>${t("Record payment")}</button> </form>` : renderTemplate`<p class="mt-3 rounded-sm border border-hairline bg-canvas px-3 py-2 text-sm text-body"> ${t("There is no outstanding balance to collect on this bill.")} </p>`} <h4 class="mt-6 text-sm font-semibold text-ink">${t("Payment history")}</h4> ${payments.length === 0 ? renderTemplate`<p class="mt-3 rounded-sm border border-dashed border-hairline px-4 py-5 text-center text-sm text-mute">${t("No payments recorded.")}</p>` : renderTemplate`<div class="mt-3 space-y-3"> ${payments.map((payment) => renderTemplate`<article class="rounded-md border border-hairline bg-canvas p-4"> <div class="flex flex-wrap items-start justify-between gap-2"> <div> <p class="font-mono text-sm font-medium text-ink">${formatMoney(payment.amount, payment.currency)} · ${t(payment.method === "bkash" ? "bKash" : payment.method === "nagad" ? "Nagad" : humanize(payment.method))}</p> <p class="mt-1 text-xs text-mute">${t("Recorded by")} ${payment.recorded_by?.name ?? t("Unknown staff")} · ${payment.created_at ? new Date(payment.created_at).toLocaleString(locale) : t("Time unavailable")}</p> ${payment.reference && renderTemplate`<p class="mt-1 text-xs text-body">${t("Reference")}: ${payment.reference}</p>`} </div> </div> <ul class="mt-3 space-y-2 border-t border-hairline pt-3"> ${payment.allocations.map((allocation) => {
		const orderNumber = selectedBillOrders.find((order) => order.order_id === allocation.order_id)?.order_number ?? allocation.order_id.slice(0, 8);
		const refundErrorForAllocation = actionError && restoredPaymentState.intent === "request_refund" && restoredPaymentState.payment_allocation_id === allocation.id;
		const adjustmentErrorForAllocation = actionError && restoredPaymentState.intent === "record_adjustment" && restoredPaymentState.payment_id === payment.id && restoredPaymentState.payment_allocation_id === allocation.id;
		return renderTemplate`<li class="border-b border-hairline pb-3 last:border-0 last:pb-0"> <div class="flex justify-between gap-3 text-xs"> <span class="text-body">${t("Order")} ${orderNumber}</span> <span class="font-mono text-ink">${formatMoney(allocation.amount, allocation.currency)}</span> </div> ${canRequestRefunds && renderTemplate`<form method="post" action="/api/table-bills/action" class="mt-3 grid gap-3 sm:grid-cols-[minmax(130px,0.5fr)_minmax(180px,1fr)_auto] sm:items-end"> <input type="hidden" name="intent" value="request_refund"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="bill_id"${addAttribute(selectedBill.id, "value")}> <input type="hidden" name="payment_allocation_id"${addAttribute(allocation.id, "value")}> <input type="hidden" name="idempotency_key"${addAttribute(refundErrorForAllocation ? restoredPaymentState.idempotency_key : globalThis.crypto.randomUUID(), "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> ${refundErrorForAllocation && !showRefundAmountError && !showRefundReasonError && renderTemplate`<p class="sm:col-span-3 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-xs text-error" role="alert">${t(error ?? "")}</p>`} ${renderComponent($$result, "FormField", $$FormField, {
			"label": t("Refund amount"),
			"required": true,
			"error": refundErrorForAllocation && showRefundAmountError ? t(error ?? "") : void 0,
			"errorId": `refund-amount-${allocation.id}-error`
		}, { "default": ($$result) => renderTemplate` <input type="text" name="amount" required inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,2})?"${addAttribute(refundErrorForAllocation ? restoredPaymentState.amount : "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(refundErrorForAllocation && showRefundAmountError ? "true" : void 0, "aria-invalid")}${addAttribute(refundErrorForAllocation && showRefundAmountError ? `refund-amount-${allocation.id}-error` : void 0, "aria-describedby")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
			"label": t("Refund reason"),
			"required": true,
			"error": refundErrorForAllocation && showRefundReasonError ? t(error ?? "") : void 0,
			"errorId": `refund-reason-${allocation.id}-error`
		}, { "default": ($$result) => renderTemplate` <input type="text" name="reason" required minlength="3" maxlength="2000"${addAttribute(refundErrorForAllocation ? restoredPaymentState.reason : "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(refundErrorForAllocation && showRefundReasonError ? "true" : void 0, "aria-invalid")}${addAttribute(refundErrorForAllocation && showRefundReasonError ? `refund-reason-${allocation.id}-error` : void 0, "aria-describedby")}> ` })} <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Request refund")}</button> </form>`} ${canApproveRefunds && renderTemplate`<form method="post" action="/api/table-bills/action" class="mt-3 grid gap-3 sm:grid-cols-[minmax(120px,0.4fr)_minmax(180px,1fr)_auto] sm:items-end"> <input type="hidden" name="intent" value="record_adjustment"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="bill_id"${addAttribute(selectedBill.id, "value")}> <input type="hidden" name="payment_id"${addAttribute(payment.id, "value")}> <input type="hidden" name="payment_allocation_id"${addAttribute(allocation.id, "value")}> <input type="hidden" name="idempotency_key"${addAttribute(adjustmentErrorForAllocation ? restoredPaymentState.idempotency_key : globalThis.crypto.randomUUID(), "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> ${adjustmentErrorForAllocation && !showAdjustmentAmountError && !showAdjustmentReasonError && renderTemplate`<p class="sm:col-span-3 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-xs text-error" role="alert">${t(error ?? "")}</p>`} ${renderComponent($$result, "FormField", $$FormField, {
			"label": t("Adjustment amount"),
			"required": true,
			"error": adjustmentErrorForAllocation && showAdjustmentAmountError ? t(error ?? "") : void 0,
			"errorId": `adjustment-amount-${allocation.id}-error`
		}, { "default": ($$result) => renderTemplate` <input type="text" name="amount" required inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,2})?"${addAttribute(adjustmentErrorForAllocation ? restoredPaymentState.amount : "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(adjustmentErrorForAllocation && showAdjustmentAmountError ? "true" : void 0, "aria-invalid")}${addAttribute(adjustmentErrorForAllocation && showAdjustmentAmountError ? `adjustment-amount-${allocation.id}-error` : void 0, "aria-describedby")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
			"label": t("Adjustment reason"),
			"required": true,
			"error": adjustmentErrorForAllocation && showAdjustmentReasonError ? t(error ?? "") : void 0,
			"errorId": `adjustment-reason-${allocation.id}-error`
		}, { "default": ($$result) => renderTemplate` <input type="text" name="reason" required minlength="3" maxlength="2000"${addAttribute(adjustmentErrorForAllocation ? restoredPaymentState.reason : "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(adjustmentErrorForAllocation && showAdjustmentReasonError ? "true" : void 0, "aria-invalid")}${addAttribute(adjustmentErrorForAllocation && showAdjustmentReasonError ? `adjustment-reason-${allocation.id}-error` : void 0, "aria-describedby")}> ` })} <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Submit adjustment")}</button> </form>`} </li>`;
	})} </ul> </article>`)} </div>`} ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/bills",
		"params": pageParams({ payments_cursor: null }),
		"nextCursor": paymentsMeta.next_cursor,
		"prevCursor": paymentsMeta.prev_cursor,
		"perPage": perPage,
		"itemCount": payments.length,
		"ariaLabel": "Payment pages",
		"cursorKey": "payments_cursor"
	})} <h4 class="mt-6 text-sm font-semibold text-ink">${t("Refund requests")}</h4> ${refundRequests.length === 0 ? renderTemplate`<p class="mt-3 rounded-sm border border-dashed border-hairline px-4 py-5 text-center text-sm text-mute">${t("No refund requests.")}</p>` : renderTemplate`<div class="mt-3 space-y-3"> ${refundRequests.map((refundRequest) => renderTemplate`<article class="rounded-md border border-hairline bg-canvas p-4"> <div class="flex flex-wrap items-start justify-between gap-2"> <div> <p class="font-mono text-sm font-medium text-ink">${formatMoney(refundRequest.amount, selectedBill.currency)} · ${refundRequest.status === "approved" ? t("Approved") : t(humanize(refundRequest.status))}</p> <p class="mt-1 text-xs text-body">${refundRequest.reason}</p> <p class="mt-1 text-xs text-mute">${t("Requested by")} ${refundRequest.requested_by.name} · ${refundRequest.created_at ? new Date(refundRequest.created_at).toLocaleString(locale) : t("Time unavailable")}</p> ${refundRequest.status === "approved" && renderTemplate`<p class="mt-2 text-xs text-body">${t("Approved refund is awaiting manual payment.")}</p>`} </div> </div> ${actionError && [
		"approve_refund",
		"reject_refund",
		"record_refund"
	].includes(restoredPaymentState.intent ?? "") && restoredPaymentState.refund_request_id === refundRequest.id && !showDecisionReasonError && renderTemplate`<p class="mt-3 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-xs text-error" role="alert">${t(error ?? "")}</p>`} ${refundRequest.status === "pending" && canApproveRefunds && renderTemplate`<div class="mt-3 flex flex-wrap items-end gap-3"> <form method="post" action="/api/table-bills/action"> <input type="hidden" name="intent" value="approve_refund"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="bill_id"${addAttribute(selectedBill.id, "value")}> <input type="hidden" name="refund_request_id"${addAttribute(refundRequest.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Approve refund")}</button> </form> <form method="post" action="/api/table-bills/action" class="flex flex-1 flex-wrap items-end gap-3"> <input type="hidden" name="intent" value="reject_refund"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="bill_id"${addAttribute(selectedBill.id, "value")}> <input type="hidden" name="refund_request_id"${addAttribute(refundRequest.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Decision reason"),
		"required": true,
		"class": "min-w-52 flex-1",
		"error": actionError && showDecisionReasonError && restoredPaymentState.refund_request_id === refundRequest.id ? t(error ?? "") : void 0,
		"errorId": `decision-reason-${refundRequest.id}-error`
	}, { "default": ($$result) => renderTemplate` <input type="text" name="reason" required minlength="3" maxlength="2000"${addAttribute(actionError && restoredPaymentState.intent === "reject_refund" && restoredPaymentState.refund_request_id === refundRequest.id ? restoredPaymentState.reason : "", "value")}${addAttribute("w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft", "class")}${addAttribute(actionError && showDecisionReasonError && restoredPaymentState.refund_request_id === refundRequest.id ? "true" : void 0, "aria-invalid")}${addAttribute(actionError && showDecisionReasonError && restoredPaymentState.refund_request_id === refundRequest.id ? `decision-reason-${refundRequest.id}-error` : void 0, "aria-describedby")}> ` })} <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Reject refund")}</button> </form> </div>`} ${refundRequest.status === "approved" && canRecordRefunds && renderTemplate`<form method="post" action="/api/table-bills/action" class="mt-3"> <input type="hidden" name="intent" value="record_refund"> <input type="hidden" name="restaurant_id"${addAttribute(rid, "value")}> <input type="hidden" name="bill_id"${addAttribute(selectedBill.id, "value")}> <input type="hidden" name="refund_request_id"${addAttribute(refundRequest.id, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> <button type="submit"${addAttribute("inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none", "class")}>${t("Record manual refund")}</button> </form>`} </article>`)} </div>`} <p class="mt-4 text-xs leading-5 text-mute">${t("Refunds do not reopen completed orders or increase the table bill due.")}</p> ${renderComponent($$result, "CursorPagination", $$CursorPagination, {
		"baseUrl": "/dashboard/bills",
		"params": pageParams({ refunds_cursor: null }),
		"nextCursor": refundRequestsMeta.next_cursor,
		"prevCursor": refundRequestsMeta.prev_cursor,
		"perPage": perPage,
		"itemCount": refundRequests.length,
		"ariaLabel": "Refund request pages",
		"cursorKey": "refunds_cursor"
	})} </section> </section>`} ` })}`}` })}${renderScript($$result, "/src/pages/dashboard/bills.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/pages/dashboard/bills.astro", void 0);
var $$file = "/app/src/pages/dashboard/bills.astro";
var $$url = "/dashboard/bills";
// \0virtual:astro:page:src/pages/dashboard/bills@_@astro
var page = () => bills_exports;
export { page };
