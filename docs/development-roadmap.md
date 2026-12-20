# Development Roadmap

Source: PRD v1.0. Follow phases in order; do not advance until phase gate passes.

## Phase 1: Project Foundation & Multi-Tenant Foundation (COMPLETE)
- [x] Repo scaffold + docs skeleton
- [x] Docker/Nginx/Postgres/Redis/queue/scheduler stack runnable (compose config validated)
- [x] Laravel 13 API scaffold + response envelope + health
- [x] Core schema (users, restaurants, restaurant_members, audit_logs) + migrations
- [x] Auth (register/login/logout/me/refresh/forgot/reset)
- [x] Restaurant registration + admin approval/suspend + roles/permissions
- [x] Membership management + strict tenant isolation (server-side)
- [x] Next.js BFF auth + dashboard shells
- [x] Tests passing (auth + tenant isolation + membership) and docs finalized
**Gate:** no cross-tenant access; relevant tests pass. (Backend feature tests: 29 passed, 105 assertions; frontend lint/tsc/build pass.)

## Phase 2: Restaurant & Menu Management (COMPLETE)
Tenant-scoped categories/products/images + public browse-only menu by slug; ordering deferred to Phase 3.
**Gate:** menu tests pass (33 backend tests, 131 assertions incl. 4 menu tests); frontend lint/tsc/build pass.

## Phase 3: QR & Ordering
Tables/QR, cart, dine-in/takeaway checkout, order creation/tracking.

## Phase 4: Order Management
Realtime (Reverb), status workflow, receipts.

## Phase 5: Reporting & Staff
Reports, staff/permissions, audit visibility.

## Phase 6: SaaS Administration
Plans, manual payments, subscription activation/expiry/restrictions.

## Phase 7: Production Launch
Security review, load/tenant tests, backups/restore, monitoring, deploy.
