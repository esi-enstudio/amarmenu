# Order Processing Workflow Implementation Plan

> **For agentic workers:** Use this plan phase by phase. Each phase must pass its backend and frontend verification gate before the next phase starts.

**Goal:** Deliver a tenant-safe QR order workflow from restaurant confirmation and kitchen preparation through serving, table billing, counter payment, refunds, receipt, realtime updates, and reporting.

**Architecture:** Laravel 13 remains the source of truth for state transitions, authorization, money, tenant isolation, and durable records. Astro SSR remains the BFF and the browser continues to use only Astro; PostgreSQL stores workflow and immutable financial events, while Reverb is an optional notification transport backed by a transactional outbox and polling fallback.

**Tech Stack:** Laravel 13, PHP 8.3+, PostgreSQL, Redis/queue, Pest, Astro 7 SSR, TypeScript, Tailwind CSS v4.

**Spec:** User-approved Order Processing Workflow and final safeguards in this conversation.

## Global Constraints

- Preserve QR ordering, cart repricing, order numbers, tracking-token privacy, tenant scoping, and existing API response envelopes.
- Keep the legacy `placed` order value as the backward-compatible PENDING representation; add new statuses without destructive rewrites.
- Order status, kitchen acceptance, item preparation/serving, table status, and payment status are distinct state machines.
- Counter payment and refund are manual records only; no online payment gateway.
- VAT, discount, and service charge are `0.00` unless explicitly configured for that restaurant.
- Confirmed payments, allocations, financial ledger entries, refunds, receipts, and histories are append-only.
- Reverb delivery is never authoritative; the database/outbox and bounded polling remain available.
- All new tenant-owned records and reads are scoped by `restaurant_id`; never trust client-supplied tenant or actor IDs.
- After each phase, run the full backend suite, frontend lint/typecheck/build, and Pint when PHP changed. Do not start the next phase until every gate passes.
- Keep UI strings translated through the English/Bangla translation system. Do not add dependencies before their owning phase.

## Review Focus

- Concurrent checkout/payment submissions must not create duplicates or over-allocate money; Phase 1 idempotency and Phase 4 PostgreSQL concurrency tests cover this.
- AVAILABLE table transitions can race with dine-in order placement; Phase 1/2 tests lock the table and assert both outcomes.
- Legacy `placed` rows/status endpoint must remain readable and transition safely; Phase 1 compatibility tests cover existing API behavior.
- Item quantities split across station tasks or partial servings must not mark the order ready/served early; Phase 1/2 boundary tests cover aggregation.
- Failed/duplicate Reverb events must not lose or duplicate customer/staff updates or sound; Phase 2/6 fallback and event-id dedupe tests cover this.

---

### Task 1: Phase 1 — Order, kitchen, item, table, and idempotency foundation

**Files (expected):**
- Modify: `backend/app/Enums/OrderStatus.php`, `backend/app/Models/Order.php`, `backend/app/Models/OrderItem.php`, `backend/app/Models/CartItem.php`, `backend/app/Models/RestaurantTable.php`
- Create: order/item/kitchen/table state enums, histories, kitchen station/task models, idempotency model/service, migrations, Form Requests, and focused workflow services under existing `backend/app` conventions.
- Modify: `backend/app/Support/Permissions/Permission.php`, `backend/app/Policies/OrderPolicy.php`, `backend/app/Http/Controllers/Api/V1/PublicOrderController.php`, `StaffOrderController.php`, `RestaurantTableController.php`, `backend/routes/api_v1.php`
- Test: `backend/tests/Feature/Orders/OrderLifecycleTest.php`, `TableWorkflowTest.php`, and focused updates to `GuestOrderingTest.php` / `OrderWorkflowTest.php`.
- Update contracts: `docs/api-specification.md`, `docs/database-schema.md`, and `docs/development-roadmap.md`.

**Interfaces:**
- Restaurant confirmation changes PENDING/legacy `placed` to `confirmed`; kitchen acceptance is separately recorded as `waiting → accepted`.
- Item preparation is tracked per station task (`pending → preparing → ready`); serving tracks `served_quantity` and derives not/partially/fully served.
- An unassigned menu item gets a General Kitchen task with a stable display snapshot; future station assignments are represented by many-to-many assignment/task rows.
- Table status is `available|occupied|bill_requested|payment_pending|cleaning`; AVAILABLE requires no unsettled order and a clean confirmation. Phase 1 has no payment ledger yet, so served-but-unpaid legacy orders still block release.
- Legacy `PATCH .../orders/{order}/status` remains an adapter to the new transition service and records each implied transition; new endpoints use explicit actions.
- Idempotency replays the same order for the same key/request hash and rejects key reuse with a different payload.

- [ ] Write failing tests for separate confirmation and kitchen acceptance, item/station transitions, General Kitchen fallback, table AVAILABLE guard, idempotent order placement, and cross-tenant access.
- [ ] Run only the focused new/changed backend tests and confirm each fails for the missing behavior.
- [ ] Add additive migrations/models/enums/services/requests/routes/policies and keep existing order/cart fields and response keys.
- [ ] Run the focused backend tests, then all backend tests, frontend lint/typecheck/build, and Pint.
- [ ] Update API/schema docs and verify migration rollback does not destroy existing orders.

**Phase acceptance:** Existing QR ordering/tracking and current tests remain valid; valid/invalid transitions and role checks are enforced server-side; one idempotency key creates at most one order; unassigned food reaches General Kitchen; cross-tenant reads/writes fail; unsafe table release is denied.

### Task 2: Phase 2 — Staff workflow, table management UI, and durable polling fallback

**Files (expected):**
- Modify: `frontend/src/pages/dashboard/orders.astro`, `frontend/src/pages/dashboard/orders/[orderId].astro`, `frontend/src/pages/dashboard/tables.astro`, `frontend/src/pages/orders/[number].astro`, `frontend/src/components/OrderingPage.astro`, `frontend/src/components/DashboardShell.astro`, `frontend/src/lib/types.ts`, `frontend/src/lib/ui.ts`, `frontend/src/lib/i18n.ts`
- Create: `frontend/src/pages/dashboard/kitchen.astro`, waiter serving/table views, BFF action routes, and polling helper/tests.
- Test: `frontend/src/pages/dashboard/order-workflow.test.mjs`, public tracking and ordering tests, plus backend role/table/item endpoint tests.

- [ ] Add failing tests for role-gated confirm/accept/prepare/serve actions, manual table status transitions, polling retry/backoff, one in-flight request, event/notification ID dedupe, and optional sound.
- [ ] Implement Order detail, general KDS, waiter serving, table status board, customer item progress, and BFF handlers using existing Astro/API helpers.
- [ ] Make polling usable before Reverb exists: bounded intervals, capped backoff, visibility handling, no duplicate visual alert/sound, user-controlled sound.
- [ ] Add English/Bangla UI strings; run frontend checks, focused backend tests, full backend/frontend gates, and Pint if backend files change.

**Phase acceptance:** Owner/Manager/Waiter/Kitchen/Cashier actions match permissions; manual table status cannot bypass release conditions; item-level progress and partial servings display; customer and staff updates work without WebSocket; duplicate polls do not duplicate notifications or sounds.

### Task 3: Phase 3 — Consolidated table bills

**Files (expected):**
- Create: `table_bills`, `table_bill_orders` migrations/models/resources/requests/controller/policy and tenant-scoped bill routes.
- Modify: order/table workflow services, API docs/schema, cashier and table frontend types/components/BFF.
- Test: `backend/tests/Feature/Orders/TableBillTest.php` and frontend bill workflow tests.

- [ ] Write failing tests for one bill containing multiple eligible orders from the same table, duplicate/open-bill prevention, and cross-table/cross-tenant rejection.
- [ ] Implement bill membership and transitions with a locked table/bill row; only eligible orders can be attached, each to at most one open bill.
- [ ] Verify currency consistency, bill totals, per-order due projections, table status transitions, and active order creation behavior.
- [ ] Run focused tests, full backend/frontend gates, and Pint.

**Phase acceptance:** Multiple active orders at one table can be consolidated; same-table constraints are enforced; bills and their orders reconcile; unpaid/open bills block table release.

### Task 4: Phase 4 — Concurrent-safe immutable counter payments and approved refunds

**Files (expected):**
- Create: payment, allocation, refund-request, adjustment, and financial-ledger migrations/models/services/requests/resources/controllers/policies.
- Modify: routes, table-bill API, permissions, cashier BFF/UI, API/schema docs.
- Test: `backend/tests/Feature/Orders/CounterPaymentTest.php`, `RefundApprovalTest.php`, and a PostgreSQL concurrency integration test.

- [ ] Write failing tests for partial/full payment, multiple cashiers, allocations referencing both bill and order, no overpayment, immutable records, refund approvals, and tenant/role isolation.
- [ ] Implement transactions locking the bill row and affected order rows in deterministic order; calculate available balance from committed allocations and approved adjustments inside the lock.
- [ ] Create payment, allocations, and ledger entries atomically; use bill-scoped idempotency and append-only correction/refund events.
- [ ] Run PostgreSQL concurrent requests on independent connections; prove aggregate allocations never exceed bill amount and due never becomes negative.
- [ ] Run focused/full backend and frontend gates and Pint.

**Phase acceptance:** Counter methods only; partial payments and cashier attribution reconcile; no confirmed record can be updated/deleted; Owner/Manager-only refund approval creates an immutable refund linked to original payment/allocation/order/bill; overpayment races fail safely.

### Task 5: Phase 5 — Receipt, completion gate, and ledger-based financial reporting

**Files (expected):**
- Create: receipt and sale-recognition migrations/services/resources/endpoints; backend report query/controller tests.
- Modify: order completion service, report API, `frontend/src/pages/dashboard/reports.astro`, order/bill receipt pages and UI types.
- Test: completion, receipt snapshot, ledger/report reconciliation, and completed-order refund tests.

- [ ] Write failing tests for every completion gate, one sale recognition per completed order, completed status remaining unchanged after refund, and report formulas.
- [ ] Implement completion as an atomic rule: all serving complete, payment fully settled, bill due zero, no pending operational/refund action.
- [ ] Implement immutable print-friendly receipt and backend reports: Gross Sales = completed sale-recognition entries; Collections = confirmed allocation entries; Outstanding Due = positive due on open/unsettled bills; Total Refunds = approved refund events; Net Sales = Gross Sales minus Total Refunds. Refunds use refund-event time; sale recognition uses completion time. Report configured discount/tax/service components separately.
- [ ] Run focused/full tests, frontend lint/typecheck/build, and Pint.

**Phase acceptance:** Served-but-unpaid and paid-but-unserved orders are not completed; completed orders never reopen; post-completion refunds change payment status only; reports reconcile exactly to ledger entries without browser float arithmetic.

### Task 6: Phase 6 — Reliable Reverb delivery with polling fallback

**Files (expected):**
- Create: transactional outbox, event/job/listener/channel authorization, retry/replay support, Reverb configuration/service and event tests.
- Modify: `backend/composer.json`, `frontend/package.json` only if required by the approved Reverb/Echo implementation; `docker-compose.yml`, `backend/bootstrap/app.php`, BFF polling/event helpers and staff/customer views.
- Test: outbox durability, dispatch retry, channel auth, event/poll dedupe, and Reverb failure tests.

- [ ] Write failing tests proving order/payment commits survive broadcast failures and retryable outbox events remain durable.
- [ ] Persist notification/outbox rows in the same DB transaction as domain changes; dispatch after commit, retry with bounded backoff, expose failed-event recovery.
- [ ] Authorize private channels by active restaurant membership/permission; emit minimal IDs and safe status; keep customer tracking token-scoped.
- [ ] Verify WebSocket+polling dedupe by event ID, bounded polling fallback, optional sound once per event, and behavior while Reverb/queue is unavailable.
- [ ] Run focused/full backend/frontend gates and Pint.

**Phase acceptance:** Realtime improves latency but is never required for state visibility or order durability; staff and customers recover via polling; no cross-tenant channel access or duplicate sound/notification.

### Deferred work (unsequenced): Exceptions and final hardening

**Files (expected):**
- Modify: order/item transition services, payment/refund reconciliation, public/staff API and BFF, dashboard/tracking screens, docs and relevant feature tests.
- Test: reject/cancel reason, customer cancellation rules, unavailable item total recalculation, refund reconciliation, Postgres migration/queue recovery.

- [ ] Write failing tests for reject/cancel policies, customer cancellation boundaries, unavailable item handling, pending refund table-release blocking, and final tenant isolation.
- [ ] Implement reasons/history and server-side repricing/consent policy for unavailable items; keep completed orders immutable and refunds ledger-only.
- [ ] Before scheduling this work, create and review a separate scope proposal; do not treat it as Phase 7.

**Future acceptance:** If separately approved, exceptions must never silently change totals or erase financial history; table release must respect unresolved refunds; all records/actions must be attributable and tenant-isolated.

## Migration and rollback

Use focused additive migrations, backfill legacy item/kitchen state with `actor_id = null` and source `legacy_backfill`, and retain legacy route/field compatibility. Take a database backup before production migration. Roll back application code first while additive schema remains; never automatically cascade/drop financial ledger, allocation, refund, receipt, or history rows. Prefer a forward fix or reviewed backup recovery for populated financial tables.
