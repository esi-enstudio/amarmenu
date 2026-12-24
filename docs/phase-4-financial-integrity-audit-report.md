# Phase 4 Financial Integrity Audit Report

**Audit date:** 2026-12-24
**Branch:** `feature/order-workflow`
**Base commit:** `5c64fad0e14165f16c79eeb2a4ccce2cb91436b1`
**Phase 1 accepted commit:** `c2cfa4b97b3a01c1c72e496373118dca6363ccb5`
**Phase 2 accepted commit:** `25a25feb1cf85215dbd418744dbbbed263562f56`
**Phase 3 accepted commit:** `5c64fad0e14165f16c79eeb2a4ccce2cb91436b1`
**Phase 4 commit:** Pending finalization
**Working-tree status after finalization:** Pending finalization
**Phase 5 started:** No

## Executive Summary

The audit covered the complete uncommitted Phase 4 payment/refund implementation and checked Phase 1–3 regression coverage. Three defects/gaps were identified and corrected within Phase 4: refund approval had been treated as an already-paid refund, refund-request creation had no idempotency protection, and a zero-value allocation could reach the ledger constraint and surface as HTTP 500. Verification passes on SQLite and PostgreSQL, including concurrent payment workers. No unresolved financial-integrity blocker was found.

## Findings and Severity

| Severity | Finding | Resolution |
|---|---|---|
| High — fixed | Approving a refund immediately created a refund payout and ledger debit, conflating authorization with manual counter payout. The table-release guard also treated only `pending` requests as unsettled. | Approval now transitions `pending → approved` without creating a payout; `approved` reserves refundable funds and blocks table release. A separate authorized manual-record action creates the immutable refund and ledger debit, then transitions to `refunded`. |
| High — fixed | Retried refund-request creation could create duplicate requests and over-reserve a payment allocation. | Creation requires a bill-scoped `Idempotency-Key`; identical payload retries return the existing request, and reusing a key for different data conflicts. The database enforces key uniqueness per bill. |
| Medium — fixed | A payment containing a zero-value allocation passed request validation, then failed in the ledger insert constraint and returned HTTP 500. | Payment and each allocation now require a value greater than zero. A regression test first reproduced the 500, then passed with an HTTP 422 and no payment or ledger rows created. |
| — | No remaining open financial-integrity finding identified in the reviewed scope. | — |

## Ledger Reconciliation Evidence

- Payment creation runs in a database transaction and requires the payment header amount to equal the sum of its order allocations using minor-unit decimal arithmetic. Tests reconcile every payment header against its allocation rows.
- Each allocation is unique per payment and bill-order membership; request validation rejects duplicate order allocations. Composite foreign keys tie payments, allocations, orders, bills, tables, currency, and restaurant IDs together.
- Every ledger entry has an accounting `purpose`, direction, source type, source ID, and unique source reference. A second uniqueness constraint covers `(source_type, source_id)`; check constraints/triggers require exactly one source event and a matching purpose/direction.
- PostgreSQL introspection after migration reapplication found the ledger source uniqueness constraints, the valid-entry check constraint, restaurant and composite tenant foreign keys, and the append-only trigger.
- Refund amounts are limited to the allocation’s remaining value after existing refunds, adjustments, and pending/approved reservations. Recording the same refund request again returns the same refund; the unique refund-request reference prevents a second payout row.
- Bill and order due amounts are computed from ledger collection/reversal entries using decimal-safe arithmetic and are clamped at zero. Refund ledger entries are separate debits; they do not reopen a completed order or settled bill. A completed order remains `COMPLETED`, while its payment status may become partially or fully refunded.
- Payment headers, allocations, refunds, adjustments, and ledger entries reject direct updates and deletes in storage-level tests. Corrections use separate immutable financial events.

## Concurrency and Idempotency

- Counter payment creation locks the bill row inside a transaction before checking the bill and order balances. PostgreSQL concurrency tests had two cashiers attempt payments that would total more than the outstanding balance; only one payment was recorded, and the balance did not become negative.
- Refund request, approval, recording, and adjustment paths serialize on the table/bill/allocation or refund-request rows and validate remaining refundable value within the transaction.
- Payment, adjustment, and refund-request retries use idempotency keys and request hashes. Identical retries do not duplicate financial rows; different payloads under the same key conflict.
- Focused PostgreSQL verification: **16 passed, 199 assertions; 1 worker-only test skipped**. The skipped test is the subprocess entry point used by the parent concurrency test; it is expected to skip when run without worker environment variables. The parent race tests launched the workers and exercised concurrent bill assignment, table release, and payment over-allocation.

## Permissions and Tenant Isolation

- Bill/payment/refund routes require authentication and tenant middleware. Bill and refund-request lookups are scoped by restaurant and bill; policy checks use restaurant membership permissions.
- Owner and Manager may approve/reject refunds. Cashier may request and manually record authorized refunds, but cannot approve them. Waiter and Kitchen roles cannot request refunds. Owner approval, Manager approval, Cashier denial, and manual payout are covered by tests.
- Cross-tenant payment and refund access returns not found; cross-tenant financial writes are rejected. Composite foreign keys also prevent inconsistent restaurant/table/order/bill/currency references at the database layer.

## Regression Analysis

- Full SQLite backend Pest suite: **212 passed, 1,801 assertions; 4 PostgreSQL-only concurrency cases skipped as designed**. This includes Phase 1–3 backend behavior and the Phase 4 workflow.
- Focused SQLite payment/refund suite: **13 passed, 165 assertions**.
- Focused PostgreSQL payment/refund/concurrency suite: **16 passed, 199 assertions; 1 worker-only skip**.
- Frontend `node --test`: **120 passed**. Astro check: **0 errors, 0 warnings, 0 hints**. `npx tsc --noEmit` and `npm run build` passed.
- Pint passed for all changed PHP source, migration, and test files. `git diff --check` passed. Generated `frontend/dist` build output was restored/removed after verification.
- Phase 1–3 functionality was not intentionally changed beyond using the existing table/order workflow guards and preserving bill summary serialization. The full backend suite passed after audit changes.

## Migration and Compatibility Review

- The Phase 4 migration creates immutable financial tables with tenant-aware foreign keys, uniqueness constraints, ledger validation, and PostgreSQL/SQLite immutability triggers.
- `down()` checks for any financial or refund-request rows and refuses rollback if history exists. It removes triggers before dropping dependent tables, then removes the unique reference from `table_bill_orders`; it does not use `CASCADE`.
- On clean isolated databases, PostgreSQL and SQLite each passed `migrate:fresh`, rollback of the Phase 4 migration, reapplication, and final `migrate:status`. PostgreSQL-specific ledger constraints and trigger presence were inspected directly.
- These checks did not connect to a production database, execute a production migration, or modify production data. Rollback with existing financial data is intentionally refused to preserve the audit trail.

## Browser Smoke Test and Coverage Gaps

An authenticated browser smoke test was unavailable: the Compose environment had only PostgreSQL and Redis running, with no running application/API service and no authenticated Cashier session. Frontend behavior was validated through the full Node test suite, Astro diagnostics, TypeScript, and a production build instead; no screenshot is available.

Financial reporting endpoints are not part of this Phase 4 audit scope (they belong to the later reporting phase). The immutable ledger separates collections, reversals, and refunds for future backend-decimal-safe gross-sales, total-refund, and net-sales reporting.

## Manual UI Verification Checklist

When an authenticated environment is available:

1. Sign in as a Cashier; open a table bill and record a partial payment split across two orders.
2. Retry the same payment with the same key and verify no second payment is shown; retry with changed content and verify a conflict.
3. Request a refund; verify it remains pending and does not change the paid total.
4. Sign in as a Manager or Owner and approve the request; verify approval alone does not show a paid refund.
5. Attempt table release while the refund is approved but unpaid; verify it is blocked.
6. As an authorized Cashier, record the manual refund; verify the refund appears once, order status remains completed, payment status changes, and the bill remains settled.
7. Verify a Waiter/Kitchen member cannot approve or record refunds and that another restaurant cannot view the bill.

## Acceptance Recommendation

**Recommend Phase 4 acceptance.** The identified defects are fixed, all available automated verification gates pass, and no financial-integrity blocker remains. Browser smoke testing is the only environment limitation noted above. Phase 5 was not started; commit and final worktree metadata will be recorded after this report is committed.

## Reviewed Change Set

The reviewed Phase 4 worktree changes (excluding this report) are:

- `backend/app/Http/Controllers/Api/V1/CounterPaymentController.php`
- `backend/app/Http/Controllers/Api/V1/TableBillController.php`
- `backend/app/Http/Requests/RejectRefundRequest.php`
- `backend/app/Http/Requests/StoreCounterPaymentRequest.php`
- `backend/app/Http/Requests/StorePaymentAdjustmentRequest.php`
- `backend/app/Http/Requests/StoreRefundRequest.php`
- `backend/app/Http/Resources/CounterPaymentResource.php`
- `backend/app/Http/Resources/PaymentAdjustmentResource.php`
- `backend/app/Http/Resources/PaymentAllocationResource.php`
- `backend/app/Http/Resources/RefundRequestResource.php`
- `backend/app/Http/Resources/TableBillOrderResource.php`
- `backend/app/Http/Resources/TableBillSummaryResource.php`
- `backend/app/Models/CounterPayment.php`
- `backend/app/Models/FinancialLedgerEntry.php`
- `backend/app/Models/PaymentAdjustment.php`
- `backend/app/Models/PaymentAllocation.php`
- `backend/app/Models/PaymentRefund.php`
- `backend/app/Models/RefundRequest.php`
- `backend/app/Policies/TableBillPolicy.php`
- `backend/app/Support/Orders/CounterPaymentService.php`
- `backend/app/Support/Orders/OrderWorkflowService.php`
- `backend/app/Support/Orders/PaymentLedgerBalance.php`
- `backend/app/Support/Orders/RefundWorkflowService.php`
- `backend/app/Support/Permissions/Permission.php`
- `backend/database/migrations/2026_12_24_031800_create_counter_payment_workflow_tables.php`
- `backend/routes/api_v1.php`
- `backend/tests/Feature/Orders/CounterPaymentTest.php`
- `backend/tests/Feature/Orders/RefundApprovalTest.php`
- `backend/tests/Feature/Orders/TableBillConcurrencyTest.php`
- `docs/api-specification.md`
- `docs/database-schema.md`
- `docs/development-roadmap.md`
- `docs/testing.md`
- `frontend/src/lib/i18n.ts`
- `frontend/src/lib/types.ts`
- `frontend/src/pages/api/table-bills/action.ts`
- `frontend/src/pages/dashboard/bills.astro`
- `frontend/src/pages/dashboard/table-bills.test.mjs`
