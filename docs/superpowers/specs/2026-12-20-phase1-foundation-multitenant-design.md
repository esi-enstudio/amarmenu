# Phase 1 Design: Project Foundation & Multi-Tenant Core

**Date:** 2026-12-20  
**Status:** Draft (pending approval)  
**Scope:** PRD Phase 1 only — project foundation + multi-tenant foundation. No menu, ordering, QR, subscriptions, or realtime features in this phase.

## 1. Intent and Why

Build the secure, testable foundation for a multi-restaurant QR menu & ordering SaaS (Bangladesh-first, BDT). Phase 1 exists so every later feature (menus, orders, subscriptions) is built on a proven structure: one codebase, one database, strict tenant isolation, and a working local/prod-like dev environment. The primary risk to eliminate early is cross-tenant data leakage.

## 2. Goals / Non-Goals / Anti-Goals

**Goals**
- Runnable local stack: Next.js (TS) + Laravel API + PostgreSQL + Redis + Nginx via Docker Compose.
- Multi-tenant data model with `restaurant_id` scoping and tenant-aware constraints.
- Authentication (register/login/logout/me/refresh/forgot/reset) with secure session/token handling.
- Restaurant registration + restaurant membership (owner + staff roles) with admin-approval flow.
- Role/permission enforcement (Super Admin, Restaurant Owner, Manager, Cashier, Kitchen Staff) via policies/gates + permission map (not hardcoded-only checks).
- Strict tenant isolation enforced server-side; cross-tenant access returns 403/404.
- Automated tests for auth, tenancy isolation, membership, and permissions.
- Required project docs skeleton created.

**Non-goals (later phases)**
- Categories/products/public menu, cart/checkout/orders, tables/QR, realtime (Reverb), subscriptions/payments, reports, image uploads beyond plumbing.

**Anti-goals (failure even if “working”)**
- Any endpoint that reads/writes another restaurant’s data.
- Trusting client-supplied `restaurant_id`/role for authorization.
- Business-critical auth/tenant logic duplicated in Next.js.
- Floating-point money fields, secrets in git, or “done” without passing tests.

## 3. Constraints (from PRD decisions)

- Frontend: Next.js + TypeScript + Tailwind. Backend: Laravel (API-only) + PostgreSQL + Redis.
- API base `/api/v1`, consistent JSON responses, Form Requests, API Resources, policies/gates.
- IDs for externally exposed entities: UUID. Timestamps UTC; display in restaurant timezone (default `Asia/Dhaka`).
- Restaurant URL identity: path slug (`/r/[slug]`, stored as unique `restaurants.slug`).
- Currency BDT; language support planned (bn/en) but Phase 1 ships English UI with i18n-ready structure.
- Registration: admin approval required (config flag allows auto-approve later). Customer accounts not required (no customer auth in Phase 1).
- Payments/subscriptions: manual bKash/Nagad/bank later; schema awareness only, no payment flow now.
- Storage: local disk behind a storage abstraction that can switch to S3-compatible later; files outside DB.
- Infra: Ubuntu VPS target, Docker Compose, Nginx; do not expose Postgres/Redis publicly.

## 4. Approaches Considered

| Approach | How | Trade-off | Verdict |
|---|---|---|---|
| **1. BFF proxy (selected)** | Browser talks only to Next.js. Next.js Route Handlers/server actions proxy to Laravel and keep the Laravel auth token in an httpOnly, same-site, secure cookie. | Small extra hop; a thin proxy layer to maintain. | **Picked.** Clean separation, no browser CORS/CSRF complexity, Laravel remains pure API/source of truth, safest default. |
| 2. Direct browser → Laravel (Sanctum SPA cookies) | Browser calls Laravel directly with cookie/CSRF. | Fewer code hops but fragile CORS/CSRF/same-domain setup across dev containers and prod. | Rejected: higher setup/risk for little gain. |
| 3. Direct browser → Laravel (Bearer in browser storage) | Token stored client-side. | Simple but weaker against XSS. | Rejected: security posture worse than 1/2. |

Auth detail for approach 1: Laravel issues API tokens via Sanctum (personal access tokens) for the server-side proxy; Next.js stores token server-side (httpOnly cookie), never exposes it to client JS. Next.js middleware protects `/dashboard` and `/platform-admin` routes by checking the session cookie and calling `/api/v1/auth/me`. Laravel enforces the real authorization.

## 5. Architecture / Repo Layout

```
/backend        # Laravel 12 API (PHP), single source of truth
/frontend       # Next.js (App Router, TypeScript, Tailwind)
/infra          # docker-compose.yml, nginx conf, env examples
/docs           # architecture, schema, api, security, deployment, roadmap, testing, decisions/
/.github        # CI (lint/test) later/minimal in Phase 1
```

**Services (docker-compose):** `nginx` (public entry), `frontend` (Next.js), `backend` (php-fpm), `postgres`, `redis`, `queue` (worker), `scheduler`. Reverb not added until Phase 4 (kept out to reduce moving parts) but Redis is provisioned now. Postgres/Redis bound to internal network only.

**Responsibility split:** Laravel owns validation, authorization, tenancy, business rules, DB transactions. Next.js owns rendering, UX, and server-side proxying to Laravel; no business-critical rules duplicated.

## 6. Data Model (Phase 1 migrations)

Use Laravel migrations. UUIDs for externally exposed entities (`restaurants`, and public-facing ids); integer/bigint internal ok only where not exposed — but we will standardize on UUID primary keys for core tenant entities for consistency. Money fields use `decimal(12,2)` (none transacted in Phase 1, but columns follow rule).

**Phase 1 tables (subset of PRD, created now):**
- `users` (uuid id, name, email unique, phone nullable, password, email_verified_at, status, timestamps).
- `restaurants` (uuid id, name, slug unique, description nullable, logo_path/cover_path nullable, phone/email/address nullable, status enum: pending/active/suspended/rejected, timezone default Asia/Dhaka, currency default BDT, approved_at nullable, timestamps, softDeletes).
- `restaurant_members` (uuid id, restaurant_id fk, user_id fk, role, status, timestamps; unique (restaurant_id,user_id); tenant-aware fk).
- `roles` / `permissions` / `role_permission` (or a compact permission map table) — see §7. Kept minimal.
- `personal_access_tokens` (Sanctum).
- `password_reset_tokens`, `sessions` (as needed by chosen auth flow).
- `audit_logs` (uuid id, restaurant_id nullable, user_id nullable, action, entity_type, entity_id, metadata jsonb, ip_address, created_at).

**Deferred tables (not created in Phase 1, only noted):** categories/products/tables/orders/order_items/order_status_histories/restaurant_settings/subscriptions/plans/payments/invitations — Phase 2+.

**Tenancy DB rules:** every tenant table has `restaurant_id` (indexed). Composite/tenant-aware foreign keys where applicable (e.g. enforce membership references an existing restaurant). Unique constraints scoped correctly (`slug` global; member unique per restaurant+user).

## 7. Roles, Permissions, Authorization

- **Roles:** `super_admin` (platform, not bound to a restaurant), `owner`, `manager`, `cashier`, `kitchen` (restaurant-scoped via `restaurant_members`).
- **Permission model:** a code-defined permission map (enum/constants) grouped by capability (restaurant.manage, menu.manage, orders.manage, orders.view_kitchen, reports.view, staff.manage, platform.restaurants.manage, platform.subscriptions.manage). Roles map to permissions in config/seeded data; Policies check permissions, not just role strings. This satisfies “support permission-based access rather than relying exclusively on hardcoded role names.”
- **Enforcement:** Laravel Gates/Policies on every controller action. Middleware resolves the acting restaurant context from the authenticated user’s membership (route param / header `X-Restaurant-Id` validated against membership) — never trusted as authorization alone. Super Admin routes under `/api/v1/platform/*` guarded by `super_admin` policy.
- **Restaurant registration flow:** user registers -> creates restaurant (status `pending`) + owner membership -> Super Admin approves (`active`) or rejects. Config `RESTAURANT_AUTO_APPROVE=false` by default.

## 8. API Surface (Phase 1)

All under `/api/v1`, JSON:API-like consistent envelope `{ data, meta, errors }`.

- Auth: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password`.
- Restaurants (platform): `GET /restaurants` (admin list), `POST /restaurants` (register), `GET /restaurants/{slug}` (public-safe basic profile), `PATCH /restaurants/{id}` (owner/admin), `POST /restaurants/{id}/approve`, `POST /restaurants/{id}/reject`, `POST /restaurants/{id}/suspend`.
- Membership/staff (tenant): `GET /restaurants/{restaurant}/members`, `POST /restaurants/{restaurant}/members` (invite/add), `PATCH /restaurants/{restaurant}/members/{id}`, `DELETE /restaurants/{restaurant}/members/{id}`.
- Health: `GET /health`.

Public menu/order endpoints deferred. Rate limiting on auth and public endpoints.

## 9. Frontend (Phase 1)

- Next.js App Router, TypeScript, Tailwind. Mobile-first, semantic/accessible basics.
- Routes: `/` (landing placeholder), `/login`, `/register`, `/dashboard` (owner/staff shell, protected), `/dashboard/settings` (profile stub), `/platform-admin` (super admin shell, protected), `/platform-admin/restaurants`.
- BFF layer: `frontend/src/app/api/*` route handlers proxy to Laravel, attach bearer token from httpOnly cookie, forward safe headers. No direct browser calls to Laravel.
- Server-side auth guard in middleware + server components; 403/404 handling.
- i18n-ready copy structure (en default; bn later) — no full translation work in Phase 1.

## 10. Security (Phase 1)

- Password hashing (bcrypt/argon per Laravel default), rate-limited login, token expiry/rotation, logout revocation.
- Tenant isolation: global query scoping helper/trait applied to tenant models; policies verify membership; route model binding scoped by tenant where applicable; integration tests for cross-tenant IDOR.
- Validation via Form Requests; no mass assignment (fillable/validated only); UUIDs prevent enumeration.
- CORS locked down (only frontend origin); secrets via env; `.env` never committed; DB/Redis not exposed.
- Audit log for sensitive actions (restaurant approve/suspend/reject, membership/role changes).
- File upload validation plumbing present but no upload feature required yet.

## 11. Testing (Phase 1 gate)

Required to pass before moving to Phase 2:
- Unit/feature: auth (register/login/logout/me/refresh/reset), password validation, role-permission mapping.
- Tenant isolation (critical): user of restaurant A cannot read/update/list restaurant B members/resources; cannot act on B by guessing IDs; staff cannot access unauthorized actions; super-admin-only endpoints reject non-admin.
- Registration/approval flow: pending by default, approve/reject/suspend transitions.
- API response shape/error codes consistent.
- CI/local command: `docker compose run backend php artisan test` and `frontend` lint/typecheck/build pass.

No task marked complete without running relevant tests.

## 12. Deliverables / Acceptance (Phase 1)

- Docker Compose stack boots (`nginx`, frontend, backend, postgres, redis, queue, scheduler).
- Migrations run cleanly; DB schema matches §6.
- Auth + restaurant registration + membership + approval work end-to-end.
- Tenant isolation tests pass (including cross-tenant negative cases).
- Docs created/updated: `README.md`, `docs/architecture.md`, `docs/database-schema.md`, `docs/api-specification.md`, `docs/security.md`, `docs/deployment.md`, `docs/development-roadmap.md`, `docs/testing.md`, `docs/decisions/0001-phase1-bff-auth-and-tenancy.md`.
- No secrets committed; `.env.example` files provided.

## 13. Risks & Mitigations

- **Tenant leak via missing scope** → central `BelongsToRestaurant` trait + policy + tests that attempt cross-tenant access.
- **Auth complexity across BFF** → keep proxy thin, server-side cookie only, one documented flow.
- **Over-building Phase 1** → strict scope: no menu/order/QR/realtime/subscription implementation.

## 14. Left to the Builder (implementation detail)

- Exact Laravel/Next package versions (current stable at implementation time).
- Whether to use spatie/laravel-permission or a small bespoke permission map (prefer bespoke/minimal given small fixed role set).
- Exact Dockerfile/base images and Nginx tuning.
- Seed data (one super admin, one demo restaurant) for dev.
- Exact JSON error envelope field names (consistent, documented).

## 15. Calls Made by Agent (to confirm/correct)

- BFF proxy (option 1) selected per your choice.
- Sanctum token held server-side in httpOnly cookie (not browser-stored bearer).
- Reverb deferred to Phase 4; Redis included now.
- Permission system is a small permission-map + policies (not role-name-only checks).
- Phase 1 creates only foundation tables; no menu/order/subscription tables yet.
- English-first UI, i18n-ready structure; bn added later.
- Default `RESTAURANT_AUTO_APPROVE=false`.
- Monorepo layout `backend/ frontend/ infra/ docs/`.
