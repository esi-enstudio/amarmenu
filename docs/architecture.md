# Architecture

**Status:** Phase 1 (foundation) — implemented baseline.

## Overview
AmarMenu is a multi-tenant SaaS (one app, one PostgreSQL database) for restaurant QR menus and ordering. Laravel is the single source of truth for business logic, validation, authorization, and tenancy. Next.js renders the UI and acts as a BFF (backend-for-frontend).

## Monorepo
- `backend/` — Laravel 13 API (`/api/v1`), Sanctum auth, policies/gates, migrations.
- `frontend/` — Next.js (App Router, TypeScript, Tailwind). Browser talks only to Next.js.
- `infra/` — Docker Compose + Nginx reverse proxy.
- `docs/` — project documentation.

## Request flow (BFF)
1. Browser -> Next.js (same origin, via Nginx on `:8080`).
2. Next.js route handlers (`/api/auth/*`, `/api/backend/[...path]`) proxy to Laravel (`/api/v1/*`) over the internal Docker network (`API_BASE_URL`, default `http://nginx/api/v1`).
3. Next.js stores the Laravel Sanctum personal access token in an httpOnly server-side cookie (`amarmenu_auth`, SameSite=Lax, Secure in production); it is never exposed to browser JS.
4. Laravel authenticates the token (`auth:sanctum`) and enforces authorization/tenant isolation.

## Tenancy
- Shared schema, row-scoped by `restaurant_id` on every tenant-owned table.
- Tenant context resolved server-side by `ResolveRestaurant` middleware from the authenticated user's active membership for the route restaurant; client-supplied tenant/role is never trusted.
- `X-Restaurant-Id` header, when present, must match the route restaurant or the request is rejected (403).
- Tenant mutation across restaurants is rejected (403) before member mutation to avoid data leak.
- Super Admin is platform-scoped via explicit policy (not a restaurant member).

## Services (docker-compose)
`nginx` (public :8080), `frontend` (Next.js dev server), `backend` (php-fpm), `postgres`, `redis`, `queue` (worker), `scheduler`. Postgres/Redis are internal-only (not published). Reverb deferred to Phase 4.

## Phase 1 scope (implemented)
Auth, restaurant registration/approval, memberships, roles/permissions, tenant isolation, health endpoint, Next.js BFF + dashboard shells. No menu/order/QR/realtime/subscriptions yet.

## Phase 2 menu additions
Menu data is tenant-owned (`menu_categories`, `menu_products`) and protected by the same `tenant` middleware/policies as members. Images are stored under `storage/app/public/restaurants/{restaurant_id}/menu` via the `public` disk and served by Nginx from `/storage` (run `php artisan storage:link`). The public menu is fetched through the BFF by slug and only exposes active restaurants/categories/available products; no ordering state exists yet.
