# Testing

**Status:** Phase 6 application checks and Phase 7 order-exception acceptance checks pass. Phase 6 realtime remains disabled; its external deployment gates remain blocked. Earlier phase gates are recorded below.

## Commands
- Compose configuration: `docker compose config`
- Backend (default Compose environment, attempted during the Phase 3 gate): `docker compose run --rm backend php artisan test` — fails with `MissingAppKeyException` because Compose supplies an empty `APP_KEY`; its Redis `CACHE_STORE` also overrides PHPUnit's `array` cache setting.
- Backend (all, with the test-only environment from `backend/phpunit.xml`): `docker compose run --rm -e APP_ENV=testing -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= -e APP_MAINTENANCE_DRIVER=file -e BCRYPT_ROUNDS=4 -e BROADCAST_CONNECTION=null -e CACHE_STORE=array -e DB_CONNECTION=sqlite -e DB_DATABASE=:memory: -e DB_URL= -e LOG_CHANNEL=stderr -e MAIL_MAILER=array -e QUEUE_CONNECTION=sync -e SESSION_DRIVER=array -e PULSE_ENABLED=false -e TELESCOPE_ENABLED=false -e NIGHTWATCH_ENABLED=false backend php artisan test`
- Backend (filter): use the same test-only environment as the full suite and append `--filter=<TestName>` after `php artisan test`.
- Frontend lint/types/build: `docker compose run --rm frontend sh -lc "npm run lint && npx tsc --noEmit && npm run build"`

The Compose backend service exports an empty `APP_KEY` and Redis cache settings, which override PHPUnit's `<env>` values in this environment. The default backend command therefore fails at `ExampleTest` with `MissingAppKeyException`; use the explicit PHPUnit test-only environment shown above. `LOG_CHANNEL=stderr` keeps root-owned test containers from creating log files that PHP-FPM cannot append to. The test key is a fixture from `backend/phpunit.xml`, not a production secret.

## Subscription renewal reminders

The daily scheduler runs `subscription:send-renewal-reminders` at 08:00.
The focused renewal reminder test uses the same explicit test-only SQLite
environment and is run with:

```bash
docker compose run --rm --no-deps \
  -e APP_ENV=testing \
  -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
  -e APP_MAINTENANCE_DRIVER=file \
  -e BCRYPT_ROUNDS=4 \
  -e BROADCAST_CONNECTION=null \
  -e CACHE_STORE=array \
  -e DB_CONNECTION=sqlite \
  -e DB_DATABASE=:memory: \
  -e DB_URL= \
  -e LOG_CHANNEL=stderr \
  -e MAIL_MAILER=array \
  -e QUEUE_CONNECTION=sync \
  -e SESSION_DRIVER=array \
  -e PULSE_ENABLED=false \
  -e TELESCOPE_ENABLED=false \
  -e NIGHTWATCH_ENABLED=false \
  backend php artisan test \
  tests/Feature/Platform/SubscriptionRenewalReminderTest.php \
  tests/Feature/Restaurant/RestaurantNotificationTest.php
```

## Subscription limit enforcement

The focused limit test covers product, table, and staff creation plus staff
activation, null-unlimited behavior, 0 limits, and updates to existing
resources:

```bash
docker compose run --rm --no-deps \
  -e APP_ENV=testing \
  -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
  -e APP_MAINTENANCE_DRIVER=file \
  -e BCRYPT_ROUNDS=4 \
  -e BROADCAST_CONNECTION=null \
  -e CACHE_STORE=array \
  -e DB_CONNECTION=sqlite \
  -e DB_DATABASE=:memory: \
  -e DB_URL= \
  -e LOG_CHANNEL=stderr \
  -e MAIL_MAILER=array \
  -e QUEUE_CONNECTION=sync \
  -e SESSION_DRIVER=array \
  -e PULSE_ENABLED=false \
  -e TELESCOPE_ENABLED=false \
  -e NIGHTWATCH_ENABLED=false \
  backend php artisan test tests/Feature/Platform/SubscriptionLimitTest.php
```

## Local production-readiness configuration checks

These are static/model checks only; they do not start, stop, or recreate
containers:

```bash
node --test docker-context.test.mjs nginx/config.test.mjs
docker run --pull=never --rm \
  -v "$PWD/nginx/production.conf:/etc/nginx/conf.d/default.conf:ro" \
  nginx:1.27-alpine nginx -t
docker compose config --quiet
docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
  -f docker-compose.local-staging.yml config --quiet
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml config --quiet
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  --profile operations --profile realtime \
  -f docker-compose.production.yml config --quiet
```

The production commands require synthetic or approved external interpolation
and service env files. `config` only renders the model; enabling profiles here
does not launch the migration or Reverb service. The production Nginx syntax
check requires the already available `nginx:1.27-alpine` image; do not pull it
without approval.

## Phase 1 required coverage
- Auth: register/login/logout/me/refresh/reset, invalid creds, revoked/expired token.
- Registration: creates pending restaurant + owner membership (transaction); approval/reject/suspend transitions.
- Tenant isolation (critical): member of restaurant A cannot read/update/list restaurant B members/resources by ID/slug/header; 403/404; no data leak.
- Permissions: non-admin blocked from platform endpoints; staff blocked from unauthorized actions.
- API envelope: success/error shapes consistent.

## Manual smoke (record results)
- Register owner + restaurant (pending) -> login as super admin -> approve -> login as owner -> dashboard loads -> cross-tenant access denied.

## Rule
No task/phase marked complete without running relevant tests.

## Phase 2 tests
- Backend `MenuManagementTest` with the test-only environment above — owner CRUD, single/multiple image upload and plan limits, image removal, cross-tenant denial, cashier denial, public menu filtering. `PlatformPlanTest` covers plan image-limit configuration and subscription-cache invalidation.
- Frontend: lint/tsc/build cover menu-management dashboard and public menu page.

## Phase 3 tests
- Table tests cover tenant-scoped management, role denial, active table lookup, and SVG QR responses.
- Guest cart tests cover dine-in/takeaway setup, table and restaurant context, expiration, item validation, and deletion.
- Guest ordering tests cover server-calculated totals, dine-in/takeaway placement, public tracking privacy, tenant-scoped staff access, invalid carts, and checkout rate limiting.
- The frontend lint/typecheck/build validates that public QR ordering, cart BFF handling, tracking, staff table/order pages, and the QR SVG passthrough compile successfully.

## Phase 3 full gate (2026-12-20)
- `docker compose config` — exited 0.
- Backend suite with the explicit test-only environment above — **55 passed, 364 assertions**.
- Frontend lint, TypeScript, and production build command above — all exited 0.

## Phase 4 payment/refund workflow verification
- Focused SQLite payment, refund, and concurrency guard tests — **12 passed, 126 assertions; 4 PostgreSQL-only worker/race cases skipped as designed**.
- Focused PostgreSQL payment, refund, immutable-ledger, and concurrency tests on a dedicated empty test database with `AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS=true` — **15 passed, 160 assertions; 1 worker-only test skipped when invoked outside its parent race test**. This includes concurrent bill assignment, table release, and payment allocation races.
- PostgreSQL migration fresh, Phase 4 rollback, and re-application — all successful on a dedicated empty verification database.
- SQLite full migration fresh, Phase 4 rollback, and re-application — all successful on an isolated temporary database.
- Full backend Pest suite with the test-only SQLite environment — **211 passed, 1,762 assertions; 4 PostgreSQL-only worker/race cases skipped as designed**.
- Frontend `node --test` — **120 passed**. `npm run lint`/Astro check — **0 errors, 0 warnings, 0 hints**; `npx tsc --noEmit` — passed; `npm run build` — passed.
- Pint formatted the complete changed PHP file set. The dirty-mode shortcut was unavailable in the container because Git metadata is not mounted, so Pint was run against the explicit changed-file list.

## Phase 4 financial integrity audit re-verification (2026-12-24)
- Added a regression case proving zero-value payment allocations return HTTP 422 before creating payment or ledger records; confirmed the pre-fix behavior returned HTTP 500 from the ledger constraint, then verified the focused case passes after validation was tightened.
- Focused SQLite payment/refund tests — **13 passed, 165 assertions**, including explicit Owner and Manager approval checks.
- Focused PostgreSQL payment, refund, ledger and concurrency tests on isolated database `amarmenu_p4audit_test_1b7e` — **16 passed, 199 assertions; 1 worker-only test skipped**. The skipped test is the child-process entry point for the race harness; its parent tests launched workers and exercised bill-assignment, table-release and concurrent over-allocation races.
- Full backend Pest suite — **212 passed, 1,801 assertions; 4 PostgreSQL-only cases skipped on SQLite**.
- On isolated PostgreSQL database `amarmenu_p4audit_migrate_6d2f` and isolated SQLite database, `migrate:fresh`, rollback of the Phase 4 migration, reapplication and final `migrate:status` all succeeded. No production database or data was touched.
- Pint — passed for the changed PHP files. Frontend `node --test` — **120 passed**; Astro check — **0 errors, 0 warnings, 0 hints**; TypeScript check and production build — passed.

## Phase 5 receipt and financial reporting verification
- Focused order completion/receipt tests cover serving, payment, bill balance, kitchen and refund gates; immutable order receipts and sale recognition; customer/staff authorization; settled consolidated bill receipts; and completed-order refund behavior.
- Focused receipt/report/payment/refund suite — **21 passed, 259 assertions**; focused Phase 5 migration rollback/reapply and immutable-history guard — **2 passed, 11 assertions**.
- `FinancialReportTest` covers decimal-safe report totals, payment reversals, outstanding due, recorded refunds, completion/event-date range boundaries (including refunds in a later reporting range), report permission, tenant isolation, negative net sales, and rejected range values.
- Full backend Pest suite with the explicit test-only SQLite environment — **222 passed, 1,906 assertions; 4 PostgreSQL-only worker/race cases skipped as designed**.
- Frontend `npm run lint` (Astro check) — **0 errors, 0 warnings, 0 hints**; `npx tsc --noEmit` — passed; `npm run build` — passed.
- `vendor/bin/pint --dirty --format agent` — passed.

## Phase 6 outbox, security headers, and deployment documentation (2026-12-24)
- Full backend Pest suite using the explicit test-only SQLite environment above — **265 passed, 2,276 assertions; 11 tests skipped**, including PostgreSQL-only concurrency cases. SQLite outbox migration coverage includes retained-row rollback refusal and empty rollback/reapply.
- Isolated PostgreSQL outbox run used a disposable PostgreSQL 16 container with no persistent volume or host port. `RealtimeOutboxPostgresTest`, `RealtimeOutboxConcurrencyTest`, and `RealtimeOutboxMigrationTest` — **10 passed, 35 assertions**. This covered separate-connection commit visibility, unique-source races, `FOR UPDATE SKIP LOCKED`, claim-before-queue visibility, index plan, rollback refusal, and empty rollback/reapply.
- Frontend `node --test` — **136 passed**; `npm run lint`/Astro check — **0 errors, 0 warnings, 0 hints**; `npx tsc --noEmit` — passed; `npm run build` — passed.
- `vendor/bin/pint --dirty --format agent` — passed; default and isolated local-staging Compose `config --quiet`, isolated local-staging `nginx -t`, and `git diff --check` — passed.
- Read-only local-staging smoke used a fabricated non-existent order and synthetic token: tracking HTML, receipt HTML, tracking JSON BFF, and public receipt API each returned 404 with `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and `X-Content-Type-Options: nosniff`. The synthetic token was absent from the local Nginx access logs. The backend receipt feature test also covers a successful public receipt response and a rejected token.
- **Historical test record (before local Reverb support):** interactive browser cookie-jar verification, public WSS ingress, signed Reverb publish, production proxy routing/log-redaction verification, and live service outage/recovery drills had not run. The topology then had no Reverb process, dedicated outbox worker, or scheduler; those checks were not inferred from unit/feature tests.

The realtime outbox status JSON includes `realtime_enabled`. With realtime
disabled, pending age and an unreachable Reverb listener are reported but do
not fail `--check`; dead-letter rows remain unhealthy. With realtime enabled,
an unreachable listener, pending age over 60 seconds, or dead letters fail the
check.

The local-staging Compose file includes an opt-in Reverb service under the
`realtime` profile. It builds a separate local-only runtime image with PCNTL,
uses an isolated bootstrap cache and in-memory cache, and does not change
`REALTIME_ENABLED=false` by default or publish the Reverb listener. It is not
proof of production deployment. Record local WebSocket and signed-publish
smoke results separately from public WSS ingress, browser-cookie, and
production acceptance gates.

Local Nginx tests cover route precedence, optional Reverb failure handling,
WebSocket headers/timeouts, and query-free access-log formats in development,
staging, and production-container configs. They do not prove host-level or
external proxy behavior. Production TLS/WSS, signed publishing, browser cookie
attributes, actual access-log redaction on every deployed layer, alert delivery,
and backup/restore drills remain pending.

## Phase 7 order exceptions

Run the full backend suite with the explicit test-only SQLite environment
listed in **Commands**. It covers reasoned rejection/cancellation,
pre-bill unavailable-item adjustments, tenant/permission boundaries,
immutable exception history, public tracking privacy, and adjusted receipt
amounts.

Run the complete frontend checks from `frontend/`:

```bash
node --test
npm run lint
npx tsc --noEmit
npm run build
```

For PostgreSQL race and migration checks, use a disposable PostgreSQL 16
instance and a dedicated empty database whose name contains `test` (the
concurrency harness verifies this). Never point the test connection at the
development Compose volume, staging, or production. Configure the backend
test process with `DB_CONNECTION=pgsql`, the isolated host/database/user,
`DB_URL=`, and `AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS=true`.
`TableBillConcurrencyTest` does not use `RefreshDatabase` because its worker
processes need a shared migrated schema; the first command below initializes
the new empty database before the concurrency suite.

```bash
php artisan migrate --force
php artisan test tests/Feature/Orders/TableBillConcurrencyTest.php
php artisan test tests/Feature/Orders/OrderItemExceptionMigrationTest.php
```

The PostgreSQL race test runs concurrent bill creation and unavailable-item
adjustment against the same table/order lock sequence and verifies the bill
never snapshots a stale total. The migration test verifies tenant-scoped
constraints, append-only update/delete guards, refusal to roll back recorded
exception history, and rollback/reapply on an empty migration. Run the same
migration test against isolated SQLite (`DB_CONNECTION=sqlite`,
`DB_DATABASE=:memory:`). Do not use `migrate:fresh`, rollback, or destructive
database commands against any persistent development or deployed database.

Acceptance results:
- Full backend Pest suite — **293 passed, 2,493 assertions; 12 skipped**, including PostgreSQL-only worker cases run separately below.
- Frontend `node --test` — **157 passed**; `npm run lint` — **0 errors, 0 warnings, 0 hints**; `npx tsc --noEmit` and `npm run build` — passed.
- Pint on the Phase 7 PHP changes — passed.
- Isolated SQLite `OrderItemExceptionMigrationTest` — **5 passed, 11 assertions**.
- Disposable PostgreSQL 16 `TableBillConcurrencyTest` — **5 passed, 57 assertions; 1 worker-only test skipped**; `OrderItemExceptionMigrationTest` — **5 passed, 11 assertions**.
