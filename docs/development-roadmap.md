# Development Roadmap

Source: PRD v1.0. Follow phases in order; do not advance until phase gate passes.

## Phase 1: Project Foundation & Multi-Tenant Foundation (IN PROGRESS)
- [x] Repo scaffold + docs skeleton
- [ ] Docker/Nginx/Postgres/Redis/queue/scheduler stack runnable
- [ ] Laravel API scaffold + response envelope + health
- [ ] Core schema (users, restaurants, restaurant_members, audit_logs) + migrations
- [ ] Auth (register/login/logout/me/refresh/forgot/reset)
- [ ] Restaurant registration + admin approval/suspend + roles/permissions
- [ ] Membership management + strict tenant isolation (server-side)
- [ ] Next.js BFF auth + dashboard shells
- [ ] Tests passing (auth + tenant isolation + membership) and docs finalized
**Gate:** no cross-tenant access; relevant tests pass.

## Phase 2: Restaurant & Menu Management
Categories/products/images/public menu.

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
