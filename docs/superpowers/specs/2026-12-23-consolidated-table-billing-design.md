# Consolidated Table Billing — Phase 3 Design

## Intent

Give restaurant cashiers one tenant-safe bill for eligible orders placed at the same table. The bill and each included order expose exact totals and outstanding balances without accepting or recording money. This prepares the workflow for Phase 4's immutable payment allocations while keeping order status and payment status independent.

## Goals

- Group one or more eligible dine-in orders from the same restaurant/table/currency into a bill.
- Prevent an order from being assigned to more than one bill.
- Enforce tenant, table, and currency consistency in both the transactional service and database relationships.
- Expose bill-level and per-order totals, paid amounts, and due amounts using decimal-safe arithmetic.
- Let Owner, Manager, and Cashier view and manage bills through an Astro SSR/BFF interface.
- Keep open bills visible to table-release guards and the cashier workflow.

## Non-goals and explicit boundary

- No payment recording, payment allocation rows, refunds, receipts, ledger entries, or financial reporting.
- No online payment gateways.
- No order-status or payment-status transitions as a side effect of bill creation.
- No Reverb/WebSocket work and no Phase 4 work.

**Partial settlement boundary:** A real partial settlement cannot exist without a payment/allocation write. Following the explicit no-payment constraint, Phase 3 will expose the balance projection (`paid_amount = 0.00`, `due_amount = total_amount`) and calculate due exactly. The projection is shaped so Phase 4 can subtract immutable allocations. Real partial settlement begins only when Phase 4 adds those records.

## Approaches considered

1. **Bill membership with derived balances (selected).** Create tenant-scoped bill and bill-order records; derive bill/order totals from immutable order-amount snapshots and expose zero paid/full due until Phase 4. This meets the Phase 3 scope without inventing financial events.
2. **Add payment/allocation records now.** This would make partial settlement operational but directly violates the explicit Phase 3 exclusion and moves Phase 4 ledger work forward. Rejected.
3. **Keep bills in frontend-only state.** This avoids migration work but cannot reliably prevent duplicate assignments or survive concurrent cashiers. Rejected.

The selected approach follows Laravel as the source of truth and PostgreSQL constraints for durable invariants.

## Data model and integrity

Add an additive migration for:

- `table_bills`: UUID, `restaurant_id`, `restaurant_table_id`, currency snapshot, `status=open`, creator, timestamps. Bills are created open; Phase 3 provides no settle/void operation.
- `table_bill_orders`: UUID, bill/order/table/restaurant identifiers, currency, snapshots of order subtotal, discount, tax, service charge, and grand total, and attachment timestamp. The order ID is unique so one order cannot be assigned to multiple bills. Rows are append-only through the Phase 3 API.

Use composite unique keys and foreign keys to bind a bill to its restaurant table and bind each bill-order row to the same restaurant, table, and currency on both its bill and order. The workflow service also validates these relations after locking records. Add the required composite candidate indexes on existing table/order keys in the same migration. Rollback removes dependent bill-order constraints/table before bills and then removes only the candidate indexes; no `CASCADE`, row rewrite, or production-data deletion.

Multiple open bills may exist for one table, but their order membership must be disjoint. This follows the explicit order-level uniqueness requirement without imposing an unrequested one-open-bill-per-table rule; the cashier can append to an existing bill or create another for separate orders.

Only dine-in orders for the selected table, in the restaurant's currency, with `payment_status=unpaid`, and not completed/rejected/cancelled or already assigned are eligible. Phase 3 cannot correctly calculate a remaining due for previously partially/fully paid orders because payment allocations are explicitly deferred, so it excludes those orders rather than report a false balance. Bill membership snapshots order amounts at attachment. The bill totals are exact sums of member snapshots; each order total is its snapshot. The Phase 3 balance projection returns `paid_amount=0.00` and `due_amount=total_amount`. No mutable paid/due columns are stored.

## API and transaction behavior

Tenant-authenticated Laravel endpoints:

- `GET /restaurants/{restaurant}/table-bills` — cursor-paginated bills, optionally filtered by table/open status.
- `GET /restaurants/{restaurant}/table-bills/eligible-orders?table_id=...` — cursor-paginated unassigned eligible orders for a restaurant table.
- `POST /restaurants/{restaurant}/table-bills` — create a bill from `{table_id, order_ids[]}`.
- `GET /restaurants/{restaurant}/table-bills/{bill}` — bill with order snapshots and bill/order balances.
- `POST /restaurants/{restaurant}/table-bills/{bill}/orders` — append eligible unassigned orders to an open bill.

Create/append runs in a database transaction: lock the tenant table, lock requested orders in deterministic ID order, verify the bill/table/restaurant/currency/status and order eligibility, insert membership snapshots, then return an exact recomputed projection. Duplicate membership or a concurrent competing bill/order assignment returns a conflict/validation response, not a success-shaped fallback. Reads and writes remain tenant-scoped; no client-supplied actor or restaurant context is trusted.

When a bill is created, the service moves the table to `payment_pending` through the existing audited table workflow, unless it is already `payment_pending`. Existing available/cleaning release checks are extended to reject release while any open bill remains.

## Roles and authorization

- Owner and Manager: view and create/append bills.
- Cashier: view and create/append bills.
- Waiter and Kitchen: no bill-management permission in this phase.

Add dedicated bill view/manage permissions and enforce them in a Laravel policy. The UI role gate is convenience only; tenant middleware and policy authorization are authoritative.

## Frontend

Add `/dashboard/bills` as a cashier workspace with:

- A paginated open-bill list and bill detail view.
- Table selector, eligible-order list, order selection, and a create/append action.
- Per-order and aggregate subtotal, discount, VAT/tax, service charge, total, paid, and due rows. For this phase paid is explicitly zero and due equals total.
- Polling through the existing same-origin workflow pattern, with no-store responses and safe error display.
- English and Bangla translations; no payment-entry controls.

Add typed bill resources and constrained Astro BFF routes using `apiFetch`; browser code never calls Laravel directly or sees auth tokens. Update the dashboard navigation for Owner/Manager/Cashier.

## Migration and rollback

Preserve the accepted Phase 1/2 commits and reports. The Phase 3 migration is additive. Verify `migrate:fresh`, rollback of the Phase 3 migration, and reapplication on isolated PostgreSQL and SQLite. On rollback, remove dependent membership constraints and table before referenced bill tables; do not drop pre-existing order/table data. Production recovery guidance remains forward-fix/backup-based for any populated bill records.

## Verification and acceptance

- Feature tests cover same-table consolidation, cross-table/tenant/currency rejection, order assignment uniqueness under duplicate and concurrent attempts, exact decimal totals, order/bill due projections, status independence, and open-bill table-release blocking.
- PostgreSQL concurrency tests use independent transactions/connections and prove a contested order can be attached only once.
- Migration fresh/rollback/reapply passes on isolated PostgreSQL and SQLite.
- Full backend Pest suite, focused bill tests, frontend bill tests, Astro check, TypeScript, production build, and Pint pass.
- Acceptance: one bill can contain multiple eligible same-table orders; no order is duplicated across bills; tenant/table/currency rules hold at API and database layers; totals and due reconcile exactly; actual paid remains zero until Phase 4; no payment, refund, receipt, report, or Phase 4 behavior is introduced.
