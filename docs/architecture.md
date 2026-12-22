# Architecture

**Status:** Phases 1–3 implemented.

## Overview
AmarMenu is a multi-tenant SaaS (one app, one PostgreSQL database) for restaurant QR menus and ordering. Laravel is the single source of truth for business logic, validation, authorization, and tenancy. Astro renders the UI and acts as a BFF (backend-for-frontend).

## Monorepo
- `backend/` — Laravel 13 API (`/api/v1`), Sanctum auth, policies/gates, migrations.
- `frontend/` — Astro (TypeScript, Tailwind). Browser talks only to Astro.
- `docker-compose.yml` + `nginx/` — Docker Compose + Nginx reverse proxy.
- `docs/` — project documentation.

## Request flow (BFF)
1. Browser -> Astro (same origin, via Nginx on `:8080`).
2. Astro API routes (`/api/auth/*`, `/api/backend/[...path]`) proxy to Laravel (`/api/v1/*`) over the internal Docker network (`API_BASE_URL`, default `http://nginx/api/v1`).
3. Astro stores the Laravel Sanctum personal access token in an httpOnly server-side cookie (`amarmenu_auth`, SameSite=Lax, Secure in production); it is never exposed to browser JS.
4. Laravel authenticates the token (`auth:sanctum`) and enforces authorization/tenant isolation.

Guest cart requests use the same server-side BFF boundary without a Sanctum session: Laravel creates the `amarmenu_cart` HttpOnly, SameSite=Lax cookie (path `/`, max-age `604800`, Secure in production); Astro reads Laravel's `Set-Cookie` server-side and sets the browser cookie. Cart tokens are sent from the BFF to Laravel in `X-Cart-Token` and never appear in API/BFF JSON or browser JavaScript.

## Tenancy
- Shared schema, row-scoped by `restaurant_id`; dependent rows without that column (such as `cart_items`) are scoped through their tenant-owned parent.
- Tenant context resolved server-side by `ResolveRestaurant` middleware from the authenticated user's active membership for the route restaurant; client-supplied tenant/role is never trusted.
- `X-Restaurant-Id` header, when present, must match the route restaurant or the request is rejected (403).
- Tenant mutation across restaurants is rejected (403) before member mutation to avoid data leak.
- Super Admin is platform-scoped via explicit policy (not a restaurant member).

## Services (docker-compose)
`nginx` (public :8080), `frontend` (Astro dev server), `backend` (php-fpm), `postgres`, `redis`, `queue` (worker), `scheduler`. Postgres/Redis are internal-only (not published). Reverb deferred to Phase 4.

## Caching
Production uses the Redis cache store (`CACHE_STORE=redis`); tests use the `array` store. Low-churn, high-read data is cached through `App\Support\Cache\CacheVersion`, which stores a UUID version per scope (`amarmenu:versions:{scope}`) and builds keys as `amarmenu:v1:{scope}:v{version}:{key}` with a TTL from `amarmenu.cache_ttl` (`AMARMENU_CACHE_TTL`, default `3600`).
Cached payloads are resolved arrays/scalars only (never Eloquent models or Carbon objects). Scopes cover public menu/profile (`restaurant:{id}:content`), slug lookup (`restaurant-slugs`), public table lookup (`tables`), restaurant subscription metadata (`restaurant:{id}:subscription`), plans (`plans`), and platform settings (`settings`, including the onboarding defaults and public support email).
Models using `App\Models\Concerns\InvalidatesCache` bump their scopes on `saved`, `deleted`, `restored`, and `forceDeleted`; inside database transactions a second bump is scheduled with `DB::afterCommit` so concurrent readers cannot re-cache pre-commit state. Bumping a version makes old entries unreachable immediately without deleting keys, so updates are reflected on the next read. High-churn operational data (carts, orders/status, notifications, subscription payments, audit logs, members) is deliberately not cached and stays live with indexes, eager loading, and cursor pagination.

## Phase 1 scope (implemented)
Auth, restaurant registration/approval, memberships, roles/permissions, tenant isolation, health endpoint, Astro BFF + dashboard shells.

## Phase 2 menu additions
Menu data is tenant-owned (`menu_categories`, `menu_products`) and protected by the same `tenant` middleware/policies as members. Images are stored under `storage/app/public/restaurants/{restaurant_id}/menu` via the `public` disk and served by Nginx from `/storage` (run `php artisan storage:link`). The public menu is fetched through the BFF by slug and only exposes active restaurants/categories/available products; no ordering state exists yet.

## Phase 3 QR and ordering additions
`restaurant_tables`, `carts`, `cart_items`, `orders`, and `order_items` are tenant-scoped. Public table URLs use `/t/{code}`; QR SVGs point there. The public BFF provides menu ordering for takeaway and table-context dine-in, with a seven-day cart token in the HttpOnly cookie and `X-Cart-Token` forwarded to Laravel. Checkout recalculates totals server-side, consumes the cart, and creates a counter-pay order. Public tracking is token-protected and omits customer phone and note; authenticated staff use tenant-scoped read-only table/order views. `APP_ORIGIN` defaults to `http://localhost:8080` and supplies the public origin used when constructing QR links. Online payment, realtime, receipts, delivery, discounts, inventory, order editing, and status transitions remain deferred.
