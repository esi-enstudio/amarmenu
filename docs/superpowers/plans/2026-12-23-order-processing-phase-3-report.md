# Phase 3 — Consolidated Table Billing: Final Verification Report

**Status:** Phase 3 implementation and verification complete; awaiting review.  
**Phase 4:** Not started.

## Scope delivered

- Added an additive PostgreSQL-compatible migration for `table_bills` and
  immutable `table_bill_orders` amount snapshots. Composite foreign keys bind
  each bill and order membership to the same restaurant, table, and currency;
  a unique `order_id` prevents assigning an order more than once.
- Added Laravel bill list, summary, cursor-paginated order membership,
  eligible-order, create, and append endpoints.
  The service locks tables and requested orders in deterministic order,
  validates order eligibility and tenant/table/currency consistency, calculates
  totals with integer minor units, and rejects totals outside `decimal(12,2)`.
- Kept bill creation separate from order/payment lifecycles. Payments are not
  recorded in this phase: `paid_amount` remains `0.00`, `due_amount` equals the
  bill total, and order/payment statuses are unchanged.
- Added Owner/Manager/Cashier bill permissions and a server-rendered cashier
  workspace. It supports selecting a table, creating a consolidated bill,
  appending eligible orders, and viewing bill/order amount snapshots.
- Added bounded cursor pagination and polling for both bill changes and newly
  eligible orders. The bill summary never embeds an unbounded order list;
  membership snapshots are fetched through a dedicated cursor-paginated
  endpoint and rendered with pagination. Failed form submissions preserve
  valid table, bill, and order selections; field validation is shown beside
  the field and redirect messages are consumed once.
- Added English/Bangla UI strings and updated the API/schema references.
- Prevented table release to `available`/`cleaning` while an open bill exists
  and prevented table deletion after bill history has been recorded.

## API and migration changes

New staff API routes:

- `GET /restaurants/{restaurant}/table-bills`
- `GET /restaurants/{restaurant}/table-bills/eligible-orders?table_id={table}`
- `POST /restaurants/{restaurant}/table-bills`
- `GET /restaurants/{restaurant}/table-bills/{bill}`
- `GET /restaurants/{restaurant}/table-bills/{bill}/orders`
- `POST /restaurants/{restaurant}/table-bills/{bill}/orders`

New migration:
`2026_12_23_151516_create_table_bills_and_table_bill_orders_tables.php`.
No payment, allocation, refund, receipt, ledger, or reporting tables were added.

## Verification evidence

| Gate | Result |
|---|---|
| Complete backend Pest suite (Compose test environment) | **199 passed, 3 skipped, 1,636 assertions** |
| PostgreSQL bill API workflow (`TableBillTest`) | **9 passed, 94 assertions** |
| Isolated PostgreSQL migration/constraint/rollback/re-application tests | **4 passed, 14 assertions** |
| PostgreSQL billing concurrency races | **2 passed, 1 worker-only test skipped, 21 assertions** |
| Pint (`backend/vendor/bin/pint --dirty --format agent`) | **Passed** |
| Frontend table-billing tests | **7 passed** |
| Astro lint (`npm run lint`) | **0 errors, 0 warnings, 0 hints** |
| TypeScript (`npx tsc --noEmit`) | **Passed** |
| Astro production build (`npm run build`) | **Passed** |
| `git diff --check` | **Passed** |

PostgreSQL verification used the isolated database
`amarmenu_phase3_test_26168142`. Fresh migration assertions verified both bill
tables, all five `numeric(12,2)` snapshot columns, tenant/table/currency foreign
keys, and unique order membership. Targeted rollback removed the Phase 3 tables
and candidate constraints while retaining `orders` and `restaurant_tables`;
the migration then reapplied successfully. The isolated database was not a
production database.

The regular SQLite suite skips the PostgreSQL-only concurrency tests by design;
the separate PostgreSQL run enabled `AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS`
and exercised both duplicate-assignment and table-release races.
The concurrency test's worker-only case skips when run directly because its
required worker environment is intentionally supplied only to the child
Artisan processes started by the two parent race tests.

A host-side full-suite attempt initially hit 16 `Permission denied` errors
while scanning the shared testing-disk directory. This was an environment
ownership issue, not an assertion failure; the complete suite was rerun in the
repository's documented Docker test environment and passed.

### Regression found and corrected

The first complete backend run exposed one failure in
`GuestCartTest::cart_total_uses_exact_decimal_arithmetic_for_large_subtotals`.
`CartPricing` had started applying the persisted order-column ceiling to the
cart subtotal, even though carts may contain multiple individually valid lines
whose preview subtotal exceeds that column. The correction keeps persisted
order/bill arithmetic capped at `decimal(12,2)` while adding checked,
integer-only cart subtotal accumulation up to `PHP_INT_MAX`. Order placement
continues rejecting amounts that cannot fit its persisted columns. The
regression test and the final full backend suite pass; no test was weakened.

## UI smoke test and limitations

No authenticated browser smoke test or screenshot was available. Browser tools
were not connected in this session; the local Astro route redirected to login
(`http://127.0.0.1:4321/dashboard/bills` returned `302`), and the Nginx
frontend proxy returned `502`, so there was no suitable authenticated UI
environment. Static acceptance tests, Astro checks, TypeScript, and the
production build passed.

Payments and partial settlement are intentionally unavailable in Phase 3.
Actual paid/due allocation, payment recording, refunds, receipts, and financial
reports remain deferred. Staff updates use polling; Reverb/WebSocket delivery
remains deferred.

## Git and changed files

Branch: `feature/order-workflow`  
Current HEAD: `25a25feb1cf85215dbd418744dbbbed263562f56` (accepted Phase 2).  
Phase 1: `c2cfa4b97b3a01c1c72e496373118dca6363ccb5`.  
Phase 2: `25a25feb1cf85215dbd418744dbbbed263562f56`.

Phase 3 changes remain uncommitted; existing Phase 1 and Phase 2 commits were
not modified or overwritten.

Changed files:

- Backend: `app/Http/Controllers/Api/V1/RestaurantTableController.php`,
  `app/Http/Controllers/Api/V1/TableBillController.php`,
  `app/Http/Requests/AppendTableBillOrdersRequest.php`,
  `app/Http/Requests/StoreTableBillRequest.php`,
  `app/Http/Resources/TableBillEligibleOrderResource.php`,
  `app/Http/Resources/TableBillOrderResource.php`,
  `app/Http/Resources/TableBillSummaryResource.php`, `app/Models/Order.php`,
  `app/Models/RestaurantTable.php`, `app/Models/TableBill.php`,
  `app/Models/TableBillOrder.php`, `app/Policies/TableBillPolicy.php`,
  `app/Support/CartPricing.php`, `app/Support/DecimalAmount.php`,
  `app/Support/Orders/OrderWorkflowService.php`,
  `app/Support/Orders/TableBillConflictException.php`,
  `app/Support/Orders/TableBillService.php`,
  `app/Support/Permissions/Permission.php`, `routes/api_v1.php`,
  `database/factories/TableBillFactory.php`,
  `database/factories/TableBillOrderFactory.php`,
  `database/migrations/2026_12_23_151516_create_table_bills_and_table_bill_orders_tables.php`,
  `tests/Feature/Orders/TableBillConcurrencyTest.php`,
  `tests/Feature/Orders/TableBillMigrationTest.php`,
  `tests/Feature/Orders/TableBillModelTest.php`,
  `tests/Feature/Orders/TableBillTest.php`,
  `tests/Feature/Orders/TableWorkflowTest.php`,
  `tests/Unit/Support/DecimalAmountTest.php`.
- Frontend: `src/components/CursorPagination.astro`,
  `src/components/DashboardShell.astro`, `src/lib/i18n.ts`,
  `src/lib/order-workflow-data.ts`, `src/lib/pagination.ts`,
  `src/lib/types.ts`, `src/pages/api/dashboard/workflow-updates.ts`,
  `src/pages/api/table-bills/action.ts`, `src/pages/dashboard/bills.astro`,
  `src/pages/dashboard/table-bills.test.mjs`.
- Documentation: `docs/api-specification.md`, `docs/database-schema.md`,
  `docs/superpowers/plans/2026-12-23-consolidated-table-billing.md`,
  `docs/superpowers/specs/2026-12-23-consolidated-table-billing-design.md`,
  this report, and the Phase 3 review audit report.
