# Phase 3 Review Audit Report — Consolidated Table Billing

**Review outcome:** Recommend Phase 3 acceptance, with authenticated browser
smoke testing still outstanding because no suitable browser environment was
available.
**Phase 4:** Not started.
**Commits:** None created during this audit.

## 1. Findings and severity

### F-01 — Unbounded bill membership response — Medium, fixed

Bill memberships can grow as orders are appended. The previous bill resource
loaded every membership and nested order into list, create, append, and detail
responses, so response size and memory use grew with the lifetime of a bill.

**Correction:** Bill list, create, append, and detail responses now use compact
summary data (count and aggregate amounts). Added
`GET /restaurants/{restaurant}/table-bills/{bill}/orders`, which returns
tenant-scoped membership snapshots using cursor pagination ordered by
`created_at desc, id desc`. The cashier page requests and displays one bounded
membership page at a time. The obsolete unbounded `TableBillResource` was
removed.

**Evidence:** The API feature test checks summary-only responses, three
membership pages, owner authorization, and isolation from another tenant's
bill. The PostgreSQL run also exercised create and append over the actual
Laravel API routes.

### F-02 — Missing Bangla pagination navigation label — Low, fixed

The new bill-membership pagination navigation label did not have a Bangla
translation.

**Correction:** Added the translation and a regression assertion that fails
when the key is absent.

**Evidence:** The frontend test was observed failing with `Bill order pages`
as the missing translation, then passed after adding the translation.

### Open findings

No unresolved Phase 3 backend, API authorization, tenant-isolation, or
migration rollback defects were found in this audit. Authenticated browser
verification remains an environment limitation, not a confirmed application
defect.

## 2. Regression analysis

- Reviewed the Phase 3 changes against the accepted Phase 1/2 order lifecycle,
  order/payment separation, item preparation/serving, customer tracking,
  notifications, and table workflow.
- The complete backend suite passed, including existing guest cart/order,
  order lifecycle, notification, table management, table release, and tenant
  isolation coverage.
- Bill creation and append tests verify that order status and payment status
  remain unchanged. The table release guard remains covered for open bills and
  active/unsettled orders.
- No Phase 1/2 regression was identified.
- The first host-side full-suite attempt reported 16 filesystem permission
  errors while scanning the shared testing-disk directory. These were
  `Permission denied` errors, not test assertion failures. Rerunning the suite
  with the repository's documented Docker testing environment passed.

## 3. API, permission, and tenant-isolation findings

The bill routes remain behind the authenticated tenant middleware and Laravel
policies. Bill lookup scopes by the route restaurant before authorization;
membership lookup additionally scopes by both restaurant and bill.

Verified through API feature tests:

- Owner, Manager, and Cashier can view and manage bills.
- Waiter and Kitchen roles are denied bill listing, creation, and appending.
- Cross-tenant restaurant access is forbidden.
- A bill belonging to another restaurant is not returned through the current
  restaurant's bill-membership route.
- Cross-table/tenant order assignment, duplicate assignment, and assignment to
  a second bill are rejected.
- Table release to `AVAILABLE` or `CLEANING` is blocked by active/unsettled
  orders or an open bill.

The new read endpoint preserves the existing response envelope and returns
cursor metadata. Summary responses no longer include a nested `orders` array;
the cashier UI uses the membership endpoint instead. This is a deliberate
bounded-response contract change documented in `docs/api-specification.md`.

## 4. PostgreSQL concurrency skip explanation

`test_worker_can_attempt_bill_assignment` is a worker-only test. It requires
`TABLE_BILL_WORKER_*` environment values that the parent concurrency tests add
only when launching their child Artisan processes. Running that worker test
directly therefore skips by design. In the isolated PostgreSQL run, both
parent tests passed: concurrent bill creation could not assign an order twice,
and bill creation racing with table release could not leave an open bill on an
available table. The worker-only skip is not missing race coverage.

The regular SQLite suite also skips the two PostgreSQL-only parent tests as
designed; the dedicated PostgreSQL invocation ran them.

## 5. Migration and existing-data compatibility

The Phase 3 migration is additive. `down()` drops
`table_bill_orders` before `table_bills`, then removes the candidate unique
keys from the existing `orders` and `restaurant_tables` tables. Rollback uses
explicit dependency order and does not rely on `CASCADE`.

The SQLite and isolated PostgreSQL migration tests verified rollback and
re-application while preserving pre-existing `orders` and `restaurant_tables`
rows. PostgreSQL checks also exercised the composite restaurant/table/currency
constraints, unique order assignment, and decimal snapshot columns. All
verification used test databases; no production data was modified.

## 6. Verification results

| Verification | Result |
|---|---|
| Complete backend Pest suite, documented Docker test environment | **199 passed, 3 skipped, 1,636 assertions** |
| PostgreSQL `TableBillTest` API workflow | **9 passed, 94 assertions** |
| PostgreSQL migration/constraint/rollback/re-application tests | **4 passed, 14 assertions** |
| PostgreSQL concurrency tests | **2 passed, 1 expected worker-only skip, 21 assertions** |
| SQLite migration rollback/re-application tests | **4 passed, 14 assertions** |
| Frontend table-billing tests | **7 passed** |
| Frontend lint (`npm run lint`) | **Passed: 0 errors, 0 warnings, 0 hints** |
| TypeScript (`npx tsc --noEmit`) | **Passed** |
| Frontend production build (`npm run build`) | **Passed** |
| Laravel Pint (`vendor/bin/pint --dirty --format agent`) | **Passed** |
| `git diff --check` | **Passed** |

PostgreSQL tests used the isolated database
`amarmenu_phase3_test_26168142`.

## 7. Browser smoke test and manual UI checklist

An authenticated browser smoke test and screenshots could not be produced:
browser tooling was unavailable, the local Astro dashboard request redirected
to login (`302`), and the Nginx frontend proxy returned `502`. No authenticated
test session was available. Frontend static acceptance tests, Astro checks,
TypeScript, and the production build passed.

Manual verification checklist for a suitable authenticated environment:

1. Sign in as Owner, Manager, and Cashier and select the target restaurant.
2. Select one table with multiple eligible orders; create a bill and confirm
   the bill summary total and order count.
3. Append another eligible order; verify order membership pagination, totals,
   and that the order appears only once.
4. Attempt duplicate, cross-table, and cross-restaurant assignments; confirm
   they are rejected without exposing another tenant's data.
5. Sign in as Waiter and Kitchen roles; confirm bill list, create, append, and
   detail access is denied.
6. Attempt to release a table with an active order or open bill; confirm it
   remains unavailable.
7. Leave the dashboard open while bill/order data changes; verify polling
   refreshes the summary and that cursor/filter state remains usable.

## 8. Changed files and traceability

Audit-specific source changes:

- `backend/app/Http/Controllers/Api/V1/TableBillController.php`
- `backend/app/Http/Resources/TableBillOrderResource.php`
- `backend/app/Support/Orders/TableBillService.php`
- `backend/routes/api_v1.php`
- `backend/tests/Feature/Orders/TableBillTest.php`
- `frontend/src/pages/dashboard/bills.astro`
- `frontend/src/pages/dashboard/table-bills.test.mjs`
- `frontend/src/lib/i18n.ts`
- `docs/api-specification.md`
- `docs/superpowers/plans/2026-12-23-order-processing-phase-3-report.md`

The complete Phase 3 changed-files list and phase implementation evidence are
preserved in the [Phase 3 final verification report](./2026-12-23-order-processing-phase-3-report.md).

Branch: `feature/order-workflow`. Current `HEAD` remains the accepted Phase 2
commit `25a25feb1cf85215dbd418744dbbbed263562f56`; Phase 3 changes remain
uncommitted. Phase 1 commit: `c2cfa4b97b3a01c1c72e496373118dca6363ccb5`.
No commit was created or amended during this review.

## 9. Final acceptance recommendation

Recommend accepting Phase 3 based on the verified backend workflows,
tenant/permission controls, PostgreSQL concurrency behavior, migration
rollback/re-application, and frontend build gates. Record the authenticated
browser checklist as pending manual evidence if visual sign-off is required.
No Phase 4 work has started.
