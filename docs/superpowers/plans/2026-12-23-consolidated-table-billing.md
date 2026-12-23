# Consolidated Table Billing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add tenant-safe consolidated table bills and a cashier workspace without recording money or changing the order/payment lifecycle.

**Architecture:** Laravel owns eligibility, authorization, transactions, exact totals, and persisted bill membership. PostgreSQL constraints enforce tenant/table/currency consistency and one-time order assignment; Astro SSR/BFF exposes the workflow to authorized staff without exposing Laravel credentials.

**Tech Stack:** Laravel 13 / PHP 8.3+, PostgreSQL, Pest, Astro 7 SSR, TypeScript, Tailwind CSS v4.

**Spec:** [2026-12-23-consolidated-table-billing-design.md](../specs/2026-12-23-consolidated-table-billing-design.md)

## Global Constraints

- Do not implement payment recording, allocations, refunds, receipts, financial reports, online gateways, Reverb, or Phase 4 behavior.
- `paid_amount` is always `0.00` and `due_amount` equals the bill/order total in Phase 3; do not persist synthetic payment records.
- VAT, discount, and service charge remain `0.00` unless explicitly configured.
- Keep order status and payment status independent; bill creation must not transition either status.
- Laravel is authoritative for tenant context, permissions, validation, and money.
- Browser code talks only to Astro BFF routes; auth tokens remain server-side.
- Owner, Manager, and Cashier may manage bills; Waiter and Kitchen may not.
- Multiple open bills may exist for a table, but an order may be assigned only once.
- Use decimal-safe integer minor-unit arithmetic and reject totals beyond `decimal(12,2)`.
- Paginate growing lists with deterministic cursor order and bounded `per_page`.
- Add English and Bangla translations for all new UI strings; add no dependencies.
- Do not use `CASCADE` in rollback logic; preserve Phase 1/2 commits and existing data.

## Review Focus

- **Concurrent assignment of the same order:** only one transaction may attach it; exercise independent PostgreSQL connections in Task 3.
- **Wrong restaurant/table/currency combinations:** reject before insert and enforce composite foreign keys; test in Task 3.
- **Malformed, fractional-overflow, or aggregate-overflow money values:** reject without float conversion; test in Task 1.
- **Race between table release and bill creation:** the table remains unreleasable when an open bill exists; test with PostgreSQL locking in Task 4.
- **Forged BFF identifiers or unauthorized role:** reject unsafe IDs and let Laravel policy remain decisive; test in Task 5.

---

### Task 1: Exact decimal amounts

**Files:**
- Create: `backend/app/Support/DecimalAmount.php`
- Modify: `backend/app/Support/CartPricing.php`
- Test: `backend/tests/Unit/Support/DecimalAmountTest.php`
- Test: `backend/tests/Feature/Orders/GuestOrderingTest.php`

**Interfaces:**
- Produces `DecimalAmount::minorUnits(string $amount): int`, `DecimalAmount::formatMinorUnits(int $amount): string`, `DecimalAmount::add(int $left, int $right): int`, `DecimalAmount::multiply(int $minorUnits, int $quantity): int`, and `DecimalAmount::sum(iterable<string> $amounts): string`.
- Persisted order/bill amounts are capped at `9999999999.99`, matching `decimal(12,2)`; cart display subtotals may exceed that limit using checked integer arithmetic but checkout rejects amounts that cannot be persisted. Malformed, negative, over-precision, and integer-overflow values raise explicit exceptions.
- `CartPricing` uses `DecimalAmount::addCartAmounts()` and `formatCartTotalMinorUnits()` for large cart previews without floating-point arithmetic.
- `CartPricing` uses this shared helper without changing its response shape or existing pricing behavior.

- [x] **Step 1: Write failing tests** for `10`, `10.1`, and `10.01` conversion/summing; verify add/multiply and reject negative, `1.001`, malformed input, and arithmetic above `9999999999.99`. Assert checkout retains its existing `subtotal`, `total`, and currency output.
- [x] **Step 2: Run the focused tests** with `cd backend && php artisan test tests/Unit/Support/DecimalAmountTest.php tests/Feature/Orders/GuestOrderingTest.php`; confirm failures cover the missing helper.
- [x] **Step 3: Implement `DecimalAmount`** and refactor `CartPricing` to use it.
- [x] **Step 4: Rerun the same tests** and require all assertions to pass.

### Task 2: Bill schema and immutable membership snapshots

**Files:**
- Create: additive migration for `table_bills` and `table_bill_orders`
- Create: `backend/app/Models/TableBill.php`
- Create: `backend/app/Models/TableBillOrder.php`
- Create: `backend/database/factories/TableBillFactory.php`
- Create: `backend/database/factories/TableBillOrderFactory.php`
- Modify: `backend/app/Models/Order.php`, `backend/app/Models/RestaurantTable.php`
- Test: `backend/tests/Feature/Orders/TableBillMigrationTest.php`

**Interfaces:**
- `TableBill` has UUID, restaurant, table, ISO currency, `status=open`, nullable creator (null on user deletion), timestamps, and `orders()`.
- `TableBillOrder` snapshots restaurant/table/currency and order subtotal, discount, tax, service charge, and total as `decimal(12,2)` strings.
- Membership has a unique `order_id`; foreign keys bind membership to a bill and order with matching restaurant, table, and currency. Add exact unique candidate indexes to referenced existing composite keys.
- No bill/order membership delete or mutation endpoint is added.

- [x] **Step 1: Write failing migration tests** for schema columns, exact decimal scale, unique order assignment, tenant/table/currency composite constraints, and rollback preserving existing orders/tables.
- [x] **Step 2: Run `cd backend && php artisan test tests/Feature/Orders/TableBillMigrationTest.php`** and confirm the new schema assertions fail.
- [x] **Step 3: Generate and implement the additive migration** using `php artisan make:migration ... --no-interaction`; create dependent tables after referenced keys/indexes, and drop membership constraints/table before bills and candidate indexes on rollback. Use no `CASCADE`.
- [x] **Step 4: Generate both models with factories** using Artisan, then add relationships, decimal string casts, and no mutable financial balance fields.
- [x] **Step 5: Run the migration tests** on SQLite and require fresh, rollback, and reapply assertions to pass.

### Task 3: Tenant-scoped bill service and API

**Files:**
- Create: `backend/app/Policies/TableBillPolicy.php`
- Create: `backend/app/Http/Controllers/Api/V1/TableBillController.php`
- Create: `backend/app/Http/Requests/StoreTableBillRequest.php`
- Create: `backend/app/Http/Requests/AppendTableBillOrdersRequest.php`
- Create: `backend/app/Http/Resources/TableBillResource.php`
- Create: `backend/app/Http/Resources/TableBillSummaryResource.php`
- Create: `backend/app/Http/Resources/TableBillEligibleOrderResource.php`
- Create: `backend/app/Support/Orders/TableBillService.php`
- Create: `backend/app/Support/Orders/TableBillConflictException.php`
- Modify: `backend/app/Support/Permissions/Permission.php`, `backend/routes/api_v1.php`
- Test: `backend/tests/Feature/Orders/TableBillTest.php`
- Test: `backend/tests/Feature/Orders/TableBillConcurrencyTest.php`

**Interfaces:**
- `TableBillService::create(Restaurant $restaurant, string $tableId, array $orderIds, User $actor): TableBill`
- `TableBillService::append(TableBill $bill, array $orderIds, User $actor): TableBill`
- Add `BILLS_VIEW` and `BILLS_MANAGE` permissions for Owner, Manager, Cashier only.
- API: cursor-paginated `GET /restaurants/{restaurant}/table-bills`; paginated `GET .../table-bills/eligible-orders?table_id=...`; `POST .../table-bills` with `{table_id, order_ids[]}`; tenant-scoped `GET .../table-bills/{bill}`; `POST .../table-bills/{bill}/orders` with `{order_ids[]}`.
- Eligible orders are dine-in orders for the exact tenant/table/currency, `payment_status=unpaid`, not completed/rejected/cancelled, and not assigned already. Paid or partially paid orders are excluded because Phase 3 has no allocations from which to compute a correct remaining balance. Create/append locks the table then requested orders in sorted ID order, verifies all invariants, and commits snapshots atomically. Duplicate/conflicting assignment returns 409; invalid selection returns 422.
- Totals are exact sums of snapshots; bill and order projections report `paid_amount: "0.00"` and `due_amount: total`. Creating a bill does not modify order/payment status.

- [x] **Step 1: Write failing API/service tests** for consolidating two same-table orders; adding a distinct order to an existing bill; multiple disjoint bills on one table; duplicate membership; cross-table, takeaway, completed/rejected/cancelled, non-unpaid, cross-tenant, and currency mismatch rejection; role permissions; cursor pagination; exact bill/order balance projections; and unchanged order/payment statuses.
- [x] **Step 2: Run `cd backend && php artisan test tests/Feature/Orders/TableBillTest.php`** and confirm the relevant new cases fail.
- [x] **Step 3: Add requests, policy, permissions, controller/resources, routes, and transactional service** using Laravel's existing response envelope and cursor helper.
- [x] **Step 4: Write a PostgreSQL concurrency test** where two independent connections attempt to attach one order to separate bills; assert exactly one succeeds and no duplicate membership exists.
- [x] **Step 5: Run focused SQLite feature tests** and the isolated PostgreSQL concurrency test; require all to pass before proceeding.

### Task 4: Table state and release safety

**Files:**
- Modify: `backend/app/Support/Orders/OrderWorkflowService.php`
- Modify: `backend/app/Http/Controllers/Api/V1/RestaurantTableController.php`
- Modify: `backend/app/Support/Orders/TableBillService.php`
- Test: `backend/tests/Feature/Orders/TableWorkflowTest.php`
- Test: `backend/tests/Feature/Orders/TableBillConcurrencyTest.php`

**Interfaces:**
- A successful first bill creation moves its table to `payment_pending` through the existing table workflow/audit path; adding to another bill leaves an already pending table unchanged.
- Any open bill blocks transition to `available` or `cleaning`, in addition to active orders, incomplete serving, and unsettled payment status.
- `hasUnsettledOrders()` remains tenant/table scoped and is evaluated while the table row is locked.
- Deleting a table with a bill is rejected with a conflict instead of cascading away bill history.

- [x] **Step 1: Add failing tests** that an open bill blocks release to both statuses and table deletion, a bill creation racing with release cannot leave an available table with an open bill, and an eligible bill moves the table to `payment_pending`.
- [x] **Step 2: Run focused `TableWorkflowTest` and `TableBillConcurrencyTest` cases** and verify failures reproduce before implementation.
- [x] **Step 3: Extend the locked release guard** to include open bills and preserve existing audit/status transition behavior.
- [x] **Step 4: Run focused SQLite tests and PostgreSQL race test**; require no table-release invariant violation.

### Task 5: Cashier bill workspace and Astro BFF

**Files:**
- Create: `frontend/src/pages/dashboard/bills.astro`
- Create: `frontend/src/pages/api/table-bills/action.ts`
- Create: `frontend/src/pages/dashboard/table-bills.test.mjs`
- Modify: `frontend/src/components/DashboardShell.astro`
- Modify: `frontend/src/lib/types.ts`, `frontend/src/lib/i18n.ts`
- Modify: `frontend/src/pages/api/dashboard/workflow-updates.ts`
- Modify: `frontend/src/lib/order-workflow-data.ts`

**Interfaces:**
- `TableBill` frontend type uses decimal strings and contains table, order snapshots, totals, paid/due projections, currency, status, and timestamps.
- `/dashboard/bills` server-loads tenant bills and eligible orders, offers create/append forms, and shows all money components and balances without payment controls.
- BFF accepts only `create_bill` and `append_orders`, validates restaurant/table/bill/order identifiers and safe return paths, and calls only tenant-scoped Laravel endpoints with `apiFetch`.
- Dashboard navigation exposes bills to Owner/Manager/Cashier; Laravel policy remains authoritative.
- Extend the existing no-store polling route for bill-list updates, preserving bounded pagination, request failure reporting, and notification/sound deduplication semantics.

- [x] **Step 1: Add failing frontend tests** for cashier role access, Owner/Manager visibility, Waiter/Kitchen denial, translated labels, safe BFF intent/identifier handling, polling refresh, and absence of payment/refund/receipt controls.
- [x] **Step 2: Run `cd frontend && node --test src/pages/dashboard/table-bills.test.mjs`** and confirm the page/route behavior is missing.
- [x] **Step 3: Implement typed BFF handlers and the server-rendered cashier page** following existing `serving.astro`, `tables.astro`, and `workflow-updates.ts` conventions.
- [x] **Step 4: Add matching Bangla translation entries** for every user-facing English key.
- [x] **Step 5: Run the focused frontend test** and require it to pass.

### Task 6: Contract documentation and complete verification

**Files:**
- Modify: `docs/api-specification.md`
- Modify: `docs/database-schema.md`
- Create: `docs/superpowers/plans/2026-12-23-order-processing-phase-3-report.md`

- [x] **Step 1: Update API/schema references** with bill endpoints, roles, eligibility, immutable membership snapshots, exact balance projections, open-bill table-release behavior, and explicit no-payment Phase 3 boundary.
- [x] **Step 2: Run focused bill/order feature tests, then the complete backend Pest suite.**
- [x] **Step 3: Run Pint:** `cd backend && vendor/bin/pint --dirty --format agent`.
- [x] **Step 4: Verify isolated PostgreSQL fresh migration, Phase 3 rollback, reapplication, composite constraints, `numeric(12,2)` precision/scale, and concurrency test; rerun SQLite migration compatibility tests.**
- [x] **Step 5: Run frontend lint, TypeScript, and production build:** `cd frontend && npm run lint && npx tsc --noEmit && npm run build`.
- [x] **Step 6: If an authenticated browser environment is available, smoke-test `/dashboard/bills`; otherwise record the precise limitation.**
- [x] **Step 7: Review final diff and record commits, changed files, migration/API details, all gate outcomes, failures, regression evidence, and known limitations in the Phase 3 report.**

**Phase acceptance:** Same-table eligible orders can be consolidated or appended; distinct open bills may coexist on a table but share no orders; wrong-tenant/table/currency membership is rejected at service and database layers; bill/order totals and due reconcile exactly; actual paid remains `0.00`; no payment/refund/receipt/report or Phase 4 behavior is introduced; open bills prevent table release; all mandatory backend, PostgreSQL, SQLite, Pint, and frontend verification gates pass.
