# Testing

**Status:** Phase 1.

## Commands
- Backend (all): `docker compose -f infra/docker-compose.yml run --rm backend php artisan test`
- Backend (filter): `docker compose -f infra/docker-compose.yml run --rm backend php artisan test --filter=TenantIsolationTest`
- Frontend lint/types/build: `docker compose -f infra/docker-compose.yml run --rm frontend npm run lint && docker compose -f infra/docker-compose.yml run --rm frontend npx tsc --noEmit && docker compose -f infra/docker-compose.yml run --rm frontend npm run build`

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
- `docker compose -f infra/docker-compose.yml run --rm backend php artisan test --filter=MenuManagementTest` — owner CRUD, image upload, cross-tenant denial, cashier denial, public menu filtering.
- Frontend: lint/tsc/build cover menu-management dashboard and public menu page.
