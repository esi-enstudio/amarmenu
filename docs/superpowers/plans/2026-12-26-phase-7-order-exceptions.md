# Phase 7 Order Exceptions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add reasoned staff rejection/cancellation and a consent-recorded unavailable-item adjustment that preserves tenant isolation and all finalized financial history.

**Architecture:** Laravel will own exception authorization, state transitions, pricing, and immutable exception records. An unavailable whole line can be adjusted only before kitchen work, bill attachment, or payment; the order total is recalculated transactionally and later bills snapshot that total. Astro provides staff forms through its BFF, while public tracking remains read-only and exposes no staff exception notes.

**Tech Stack:** Laravel 13, PHP 8.3+, PostgreSQL/SQLite, Pest, Astro 7 SSR, TypeScript, Tailwind CSS v4, Node tests.

**Spec:** `docs/superpowers/specs/2026-12-26-phase-7-order-exceptions-design.md`

## Global Constraints

- Laravel remains the source of truth for permission, state transitions, pricing, adjustment validation, and financial reconciliation; Astro remains a BFF.
- Use additive schema changes only. Scope every exception and financial lookup by `restaurant_id`; preserve the existing API envelope and polling behavior.
- Public tracking remains read-only. Never reuse its long-lived bearer token for cancellation or item/price changes.
- No online payment, delivery, inventory management, or product substitution.
- Do not rewrite completed orders, finalized receipts, confirmed payments, or existing financial-ledger entries.
- Keep Phase 6 deployment status unchanged and `REALTIME_ENABLED=false`.
- Every new customer-facing UI string must use the existing English/Bangla translation system.
- No new dependencies, production deployment, or public customer mutation endpoints.
- Execute in a separate Git worktree and preserve the existing staged Phase 6 changes; do not include them in Phase 7 commits.

## Review Focus

1. **Bill creation races with unavailable-item adjustment:** exactly one transaction wins; a created bill never snapshots the pre-adjustment total after an adjustment commits. Test in Task 2 with the existing PostgreSQL worker harness.
2. **Last active order line is selected as unavailable:** reject the adjustment and require the reasoned whole-order cancellation path; test in Task 2.
3. **A stale/cross-tenant order or item UUID is submitted:** deny or hide the record without mutating another tenant; test in Tasks 1 and 2.
4. **An order is `ready` but an item has a partial served quantity, or a kitchen task has started:** cancellation/item adjustment must fail without changing any amount or history; test in Tasks 1 and 2.
5. **A removed line or exception exists in public tracking:** show the adjusted amount and unavailable state, but never expose reason, staff actor, or consent method; test in Tasks 2 and 3.

---

### Task 1: Add Reasoned Staff Rejection and Cancellation

**Files:**
- Modify: `backend/app/Http/Requests/UpdateOrderStatusRequest.php`
- Create: `backend/app/Http/Requests/RejectOrderRequest.php`
- Modify: `backend/app/Http/Controllers/Api/V1/StaffOrderController.php`
- Modify: `backend/app/Support/Orders/OrderWorkflowService.php`
- Modify: `backend/app/Enums/RealtimeEventType.php`
- Modify: `backend/routes/api_v1.php`
- Test: `backend/tests/Feature/Orders/OrderWorkflowTest.php`

**Interfaces:**
- Consumes: Existing `OrderWorkflowService::reject(Order $order, User $actor, string $reason): Order|false`, `OrderPolicy::reject()`, and `OrderStatusHistory`.
- Produces: `OrderWorkflowService::cancel(Order $order, User $actor, string $reason, string $requestSource): Order|false`; `POST /restaurants/{restaurant}/orders/{order}/reject`; cancellation through the existing status endpoint with required `reason` and `request_source`.

- [ ] **Step 1: Write failing API tests** named `test_reject_requires_a_reason_and_is_limited_to_placed_and_confirmed`, `test_cancel_requires_a_reason_and_is_blocked_after_serving_bill_or_payment`, and `test_order_exception_actions_record_actor_reason_and_request_source`. Assert the existing role/tenant boundaries, history metadata, an empty-payload `order.cancelled` outbox hint, no mutation on denial, and that completed orders remain unchanged.
- [ ] **Step 2: Run the focused tests and verify they fail** because rejection has no route and cancellation accepts no reason or financial cutoff.

  Run: use the explicit SQLite test environment in `docs/testing.md`, then `backend php artisan test --filter=OrderWorkflowTest`.
  Expected: the new assertions fail against the current API.
- [ ] **Step 3: Implement reasoned actions** in the request, controller, route, and workflow service. Keep rejection limited to `placed`/`confirmed`; keep cancellation limited to `placed`/`confirmed`/`preparing`/`ready`, no served quantity, no attached bill, and no payment allocation. Validate reason length as 3–2000 characters and `request_source` as `staff_decision` or `customer_request`. Record both values in status-history/audit metadata. Use the existing reject permission and order-management permission.
- [ ] **Step 4: Run the focused tests and verify they pass.**
- [ ] **Step 5: Commit** as `feat: require reasons for order rejection and cancellation`, with the repository Co-authored-by trailer.

### Task 2: Add Pre-Bill Unavailable-Item Adjustments

**Files:**
- Create: migration `backend/database/migrations/*_create_order_item_exceptions_table.php`
- Create: `backend/app/Models/OrderItemException.php`
- Create: `backend/app/Http/Requests/MarkOrderItemUnavailableRequest.php`
- Create: `backend/app/Http/Resources/OrderItemExceptionResource.php`
- Create: `backend/app/Support/Orders/OrderItemExceptionService.php`
- Modify: `backend/app/Models/OrderItem.php`
- Modify: `backend/app/Enums/KitchenTaskStatus.php`
- Modify: `backend/app/Enums/RealtimeEventType.php`
- Modify: `backend/app/Support/Orders/OrderWorkflowService.php`
- Modify: `backend/app/Http/Controllers/Api/V1/StaffOrderController.php`
- Modify: `backend/app/Http/Controllers/Api/V1/PublicOrderController.php`
- Modify: `backend/app/Http/Resources/OrderItemResource.php`
- Modify: `backend/app/Http/Resources/OrderResource.php`
- Modify: `backend/app/Http/Resources/PublicOrderResource.php`
- Create: `backend/tests/Feature/Orders/OrderItemExceptionTest.php`
- Create: `backend/tests/Feature/Orders/OrderItemExceptionMigrationTest.php`
- Modify: `backend/tests/Feature/Orders/TableBillConcurrencyTest.php`

**Interfaces:**
- Consumes: Task 1’s reasoned cancellation API; `DecimalAmount`; existing table-before-order locking in `TableBillService`.
- Produces: `OrderItemExceptionService::markUnavailable(Order $order, OrderItem $item, User $actor, string $reason, string $consentMethod): Order|false`; `POST /restaurants/{restaurant}/orders/{order}/items/{item}/unavailable`.

- [ ] **Step 1: Write failing tests** named `test_staff_can_remove_an_unstarted_whole_item_line_after_recording_consent`, `test_unavailable_item_rejects_bill_payment_started_kitchen_or_partially_served_orders`, `test_unavailable_item_rejects_cross_tenant_order_or_item_ids`, `test_last_active_item_cannot_be_removed_as_a_standalone_exception`, `test_bill_created_after_adjustment_uses_adjusted_total`, `test_cancelled_kitchen_tasks_do_not_block_remaining_order_completion`, and `test_public_order_resource_hides_staff_exception_details`. Assert exact before/after totals, preserved original item values, one immutable exception, and no partial writes on denial.
- [ ] **Step 2: Run the focused tests and verify they fail** because the exception endpoint, model, and cancelled kitchen-task state do not exist.

  Run: explicit SQLite test environment from `docs/testing.md`, then `backend php artisan test --filter=OrderItemExceptionTest`.
  Expected: the new endpoint and behavior assertions fail.
- [ ] **Step 3: Add the append-only exception schema and model.** Store tenant/order/item/actor IDs, reason, consent method (`phone` or `in_person`), removed amount, and before/after order subtotal and total. Enforce a single unavailable exception per order item and tenant-scoped foreign keys. Make rollback refuse to drop recorded exception history.
- [ ] **Step 4: Implement `markUnavailable(...)`.** Lock the table first when present, then order, item, and tasks; reject stale/cross-tenant items, an existing bill/allocation, started or served work, missing/invalid consent, duplicate exceptions, and removal of the last active line. Remove the entire line from the payable subtotal/total using `DecimalAmount`; retain the original item row and record before/after values. Cancel pending kitchen tasks and record item/task history atomically. Map failed invariants to a structured `409 order_exception_conflict` response without partial writes.
- [ ] **Step 5: Integrate the new state.** Keep the shared `OrderItemResource` limited to a safe `unavailable` indicator and zero payable line total; expose reason, consent method, and actor only through `OrderResource`'s staff-only exception collection, never through `PublicOrderResource`. Eager-load exceptions through the staff and public order loaders. Ensure serving and completion ignore the unavailable line and its cancelled tasks, but still require at least one remaining active line. Add the empty-payload `order.item.unavailable` outbox hint; preserve polling fallback.
- [ ] **Step 6: Add the PostgreSQL race test** `test_unavailable_adjustment_racing_bill_creation_never_snapshots_a_stale_total` to the existing worker harness. Lock the table and order in the same order as `TableBillService`; assert either the adjustment commits before billing and the bill has the adjusted total, or billing commits first and the adjustment is rejected.
- [ ] **Step 7: Run SQLite feature/migration tests and the isolated PostgreSQL test.** The PostgreSQL test must use the existing dedicated test database and `AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS=true`; never use staging or production data.
- [ ] **Step 8: Commit** as `feat: add auditable unavailable-item adjustments`, with the repository Co-authored-by trailer.

### Task 3: Add the Staff and Tracking UI Through the BFF

**Files:**
- Modify: `frontend/src/pages/api/orders/action.ts`
- Modify: `frontend/src/pages/api/orders/workflow.ts`
- Create: focused BFF tests under `frontend/src/pages/api/orders/`
- Modify: `frontend/src/pages/dashboard/orders/[orderId].astro`
- Modify: `frontend/src/pages/orders/[number].astro`
- Modify: `frontend/src/lib/types.ts`
- Modify: `frontend/src/lib/i18n.ts`
- Modify: `frontend/src/pages/dashboard/order-workflow.test.mjs`
- Modify: `frontend/src/pages/dashboard/table-workflow.test.mjs`

**Interfaces:**
- Consumes: Task 1 cancellation/rejection request bodies and Task 2’s staff/public order resource shapes.
- Produces: Staff reasoned rejection/cancellation and unavailable-item forms that submit only through same-origin BFF routes; public tracking renders the updated totals without mutation controls or private exception metadata.

- [ ] **Step 1: Write failing Node tests** for BFF intent allowlisting, identifier validation, required reason/consent forwarding, same-origin API paths, and public tracking’s safe unavailable-item projection.
- [ ] **Step 2: Run the focused Node tests and verify they fail** against the current BFF/UI.

  Run: `cd frontend && node --test src/pages/api/orders/action.test.mjs src/pages/api/orders/workflow.test.mjs src/pages/dashboard/order-workflow.test.mjs`.
  Expected: new cases fail because those actions and projections are absent.
- [ ] **Step 3: Add staff forms** for rejection, cancellation, customer-request source, and whole-line unavailable actions. Require a phone or in-person consent method for item removal. Use `FormField.astro`, required markers, field-level alerts/`aria-invalid`, the existing confirmation modal for destructive actions, and English/Bangla translations for every visible or accessible string.
- [ ] **Step 4: Update the tracking view** to show the unavailable line and adjusted order total without showing exception reason, staff identity, or consent method. Do not add any customer POST action or reuse the URL token for mutation.
- [ ] **Step 5: Run the focused Node tests, `npm run lint`, and `npx tsc --noEmit`; verify all pass.**
- [ ] **Step 6: Commit** as `feat: add order exception staff workflow`, with the repository Co-authored-by trailer.

### Task 4: Document Phase 7 and Run the Full Acceptance Suite

**Files:**
- Modify: `docs/api-specification.md`
- Modify: `docs/database-schema.md`
- Modify: `docs/testing.md`
- Modify: `docs/development-roadmap.md`
- Modify: root `AGENTS.md`
- Test: backend, frontend, migration, and diff hygiene checks

**Interfaces:**
- Consumes: Tasks 1–3 API, resource, schema, and UI behavior.
- Produces: Phase 7 behavior and boundaries documented; roadmap status changes only after every acceptance check passes.

- [ ] **Step 1: Update the API/schema/testing documentation** with staff-only reasoned actions, item-exception records, bill/payment cutoffs, read-only public tracking, and the PostgreSQL concurrency test instructions.
- [ ] **Step 2: Run the full backend Pest suite** with the explicit SQLite test environment from `docs/testing.md`, run Pint, then run the full frontend Node suite, Astro lint, TypeScript check, and production build.
- [ ] **Step 3: Run isolated migration checks** on SQLite and PostgreSQL, including rollback refusal when exception records exist and rollback/reapply on an empty test database.
- [ ] **Step 4: Review the full diff** for tenant scope, financial immutability, token/log safety, translation completeness, and generated artifacts. Run `git diff --check`.
- [ ] **Step 5: Mark Phase 7 complete** in `docs/development-roadmap.md` and `AGENTS.md` only if all gates pass. Keep Phase 6 realtime disabled and deployment status unchanged.
- [ ] **Step 6: Commit** as `docs: record Phase 7 order exception acceptance`, with the repository Co-authored-by trailer.

