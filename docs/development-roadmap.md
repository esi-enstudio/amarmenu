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
- [x] Astro BFF auth + dashboard shells
- [x] Tests passing (auth + tenant isolation + membership) and docs finalized
**Gate:** no cross-tenant access; relevant backend tests and frontend lint/tsc/build passed.

## Phase 2: Restaurant & Menu Management (COMPLETE)
Tenant-scoped categories/products/images + public browse-only menu by slug; ordering deferred to Phase 3.
**Gate:** menu tests and frontend lint/tsc/build passed.

## Phase 3: QR & Ordering (COMPLETE)
- [x] Tenant-scoped table management and public QR lookup/rendering at `/t/{code}`
- [x] Public dine-in/takeaway cart and checkout with server-side repricing and counter-pay
- [x] Cookie-only cart token transport; BFF forwards `X-Cart-Token`
- [x] Token-protected public order tracking with phone/note excluded from public data
- [x] Tenant-scoped, read-only staff table/order views
**Gate (2026-12-20):**
- `docker compose config` — exited 0.
- `docker compose run --rm -e APP_ENV=testing -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= -e APP_MAINTENANCE_DRIVER=file -e BCRYPT_ROUNDS=4 -e BROADCAST_CONNECTION=null -e CACHE_STORE=array -e DB_CONNECTION=sqlite -e DB_DATABASE=:memory: -e DB_URL= -e MAIL_MAILER=array -e QUEUE_CONNECTION=sync -e SESSION_DRIVER=array -e PULSE_ENABLED=false -e TELESCOPE_ENABLED=false -e NIGHTWATCH_ENABLED=false backend php artisan test` — **55 passed, 364 assertions** (test-only environment from `backend/phpunit.xml`).
- `docker compose run --rm frontend sh -lc "npm run lint && npx tsc --noEmit && npm run build"` — lint, TypeScript, and production build all exited 0.

**Deferred:** online payment gateways, realtime updates, receipts, delivery, discounts, inventory, consolidated table billing, and counter-payment recording. Phase 3 checkout remains counter-pay only.

## Phase 4: Order Management (COMPLETE)
- [x] Backend order confirmation and separate kitchen acceptance state.
- [x] Item/station preparation tasks, partial serving quantities, status histories, and General Kitchen fallback.
- [x] Table status foundation, table-release guard, and guest order idempotency.
- [x] Staff/customer workflow screens: KDS, waiter serving, item progress, public tracking, and five table statuses.
- [x] Bounded polling fallback for staff and customer views; optional, deduplicated sound alerts for new staff orders.
- [x] Consolidated bills and manual counter payments/refunds with order-specific allocations, immutable financial events, and owner/manager refund approval.

Reverb and polling are transport/fallback layers only; persisted order state remains authoritative. No online payment gateway is in scope.

## Phase 5: Reporting & Staff (COMPLETE)
- [x] Atomic completion gate requires full serving, settled payment/bill balances, completed kitchen work, and no pending/approved refunds.
- [x] Immutable order receipt and one sale-recognition record per completed order; consolidated settled table-bill print view composes order receipts.
- [x] Backend ledger-based reports for gross sales, collections net of reversals, current outstanding due, recorded refunds, net sales, discounts, tax, and service charges.
- [x] Owner/manager-only report permission and customer/cashier receipt access.
- [x] Focused completion, receipt, report-date, ledger reconciliation, tenant-isolation, and permission tests; full backend and frontend gates passed.

## Phase 6: Reliable Realtime Delivery (IMPLEMENTATION COMPLETE; DEPLOYMENT GATES BLOCKED)
- [x] Transactional outbox writes are atomic with order, kitchen, table, bill, payment, and refund workflow changes.
- [x] Database-queue dispatch, lease recovery, bounded retry/backoff, operator replay, health reporting, and published-event retention are implemented.
- [x] Staff private-channel authorization is tenant- and permission-scoped; events contain only an event UUID and schema version.
- [x] Staff Echo/Pusher integration is optional and disabled by default; polling remains authoritative, and customer tracking remains token-protected polling only.
- [x] Report, bill, table, order, kitchen, and serving views refresh from their existing authorized polling resources.

**Deployment gate:** Local isolated WSS and signed publishing, HTTPS auth-cookie flags, same-user presence authorization, membership-revocation termination, and post-revocation denial have passed against the local Reverb service. Backend tests deny cross-user presence authorization. Staff connection identity uses a dedicated same-user presence channel instead of Pusher `pusher:signin`, which Reverb 1.15.0 does not support. Keep `REALTIME_ENABLED=false` until public staging WSS ingress, production proxy routing, and production acceptance pass; those external gates remain unverified, and no production deployment is claimed.

## SaaS Administration workstream (IN PROGRESS; unnumbered)
Plans, manual payments, subscription activation/expiry/restrictions.

Implemented: platform plan CRUD, restaurant subscription view and manual payment submission (bKash/Nagad/bank transfer), payment receiving account configuration for bKash/Nagad/bank transfer shown in Submit a payment, platform settings for onboarding defaults (manual approval, default trial plan, default currency/timezone) applied on registration and restaurant creation, public support email used on Contact/FAQ, payment verification/rejection with plan activation and expiry extension, platform user administration (suspend/reactivate, promote/demote super admins, last login tracking), platform audit log viewer, auto-assignment of the default active plan on restaurant registration, deduplicated owner renewal reminders at 30/7/1/0 days, server-side product/table/non-owner staff plan limits, server-side platform and restaurant dashboard aggregates, and account profile editing. Platform admin, member, and menu category lists use cursor pagination with dashboard summary endpoints. Null is unlimited and 0 blocks new resources.

## Deferred and unsequenced work (no phase assigned)
- Production Launch remains unsequenced. Repository-local readiness checks are
  underway; release still requires security review, actual TLS ingress, agreed
  load/tenant targets, backup/restore drills, monitoring/alert delivery, and
  production acceptance. This is separate from Phase 7; see the
  [Production Launch proposal draft](production-launch-proposal-draft.md).
- Final hardening.

## Phase 7: Order Exceptions (COMPLETE)
- [x] Staff rejection and cancellation require a reason and request source, enforce pre-bill/payment/serving cutoffs, and record actor-attributed history.
- [x] Pre-kitchen unavailable-item adjustments require staff-recorded customer consent, retain original order-item values, record append-only audit history, and update payable totals before bill creation.
- [x] The staff BFF/UI supports exception actions with field-level validation; public tracking shows unavailable lines and adjusted totals without exposing staff-only exception details.
- [x] Full backend/frontend checks, SQLite/PostgreSQL migration coverage, PostgreSQL bill-race coverage, formatting, and diff hygiene pass. Phase 6 realtime remains disabled and its external deployment gates remain blocked.
