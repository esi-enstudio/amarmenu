# Architecture

**Status:** Phase 1 (foundation) — draft, updated as implemented.

## Overview
AmarMenu is a multi-tenant SaaS (one app, one PostgreSQL database) for restaurant QR menus and ordering. Laravel is the single source of truth for business logic, validation, authorization, and tenancy. Next.js renders the UI and acts as a BFF (backend-for-frontend).

## Monorepo
- `backend/` — Laravel 12 API (`/api/v1`), Sanctum auth, policies/gates, migrations.
- `frontend/` — Next.js (App Router, TypeScript, Tailwind). Browser talks only to Next.js.
- `infra/` — Docker Compose + Nginx reverse proxy.
- `docs/` — project documentation.

## Request flow (BFF)
1. Browser -> Next.js (same origin).
2. Next.js server route handlers proxy to Laravel (`/api/v1/*`) over the internal Docker network.
3. Next.js stores the Laravel Sanctum personal access token in an httpOnly server-side cookie (`amarmenu_auth`); it is never exposed to browser JS.
4. Laravel authenticates the token and enforces authorization/tenant isolation.

## Tenancy
- Shared schema, row-scoped by `restaurant_id` on every tenant-owned table.
- Tenant context resolved from the authenticated user's active membership; client-supplied tenant/role is never trusted.
- Super Admin is platform-scoped via explicit policy (not a restaurant member).

## Services (docker-compose)
`nginx` (public :8080), `frontend`, `backend` (php-fpm), `postgres`, `redis`, `queue` (worker), `scheduler`. Postgres/Redis are internal-only (not published). Reverb deferred to Phase 4.

## Phase 1 scope
Auth, restaurant registration/approval, memberships, roles/permissions, tenant isolation, health endpoint. No menu/order/QR/realtime/subscriptions yet.
