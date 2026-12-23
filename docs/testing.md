# Testing

**Status:** Phases 1–3; the full Phase 3 gate is recorded below.

## Commands
- Compose configuration: `docker compose config`
- Backend (default Compose environment, attempted during the Phase 3 gate): `docker compose run --rm backend php artisan test` — fails with `MissingAppKeyException` because Compose supplies an empty `APP_KEY`; its Redis `CACHE_STORE` also overrides PHPUnit's `array` cache setting.
- Backend (all, with the test-only environment from `backend/phpunit.xml`): `docker compose run --rm -e APP_ENV=testing -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= -e APP_MAINTENANCE_DRIVER=file -e BCRYPT_ROUNDS=4 -e BROADCAST_CONNECTION=null -e CACHE_STORE=array -e DB_CONNECTION=sqlite -e DB_DATABASE=:memory: -e DB_URL= -e LOG_CHANNEL=stderr -e MAIL_MAILER=array -e QUEUE_CONNECTION=sync -e SESSION_DRIVER=array -e PULSE_ENABLED=false -e TELESCOPE_ENABLED=false -e NIGHTWATCH_ENABLED=false backend php artisan test`
- Backend (filter): use the same test-only environment as the full suite and append `--filter=<TestName>` after `php artisan test`.
- Frontend lint/types/build: `docker compose run --rm frontend sh -lc "npm run lint && npx tsc --noEmit && npm run build"`

The Compose backend service exports an empty `APP_KEY` and Redis cache settings, which override PHPUnit's `<env>` values in this environment. The default backend command therefore fails at `ExampleTest` with `MissingAppKeyException`; use the explicit PHPUnit test-only environment shown above. `LOG_CHANNEL=stderr` keeps root-owned test containers from creating log files that PHP-FPM cannot append to. The test key is a fixture from `backend/phpunit.xml`, not a production secret.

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
