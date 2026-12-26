# Architecture

**Status:** Phases 1–7 are implemented in code. Phase 6 realtime delivery is
disabled until its public staging WSS, production proxy, and production
acceptance gates pass.

## Overview
AmarMenu is a multi-tenant SaaS (one app, one PostgreSQL database) for restaurant QR menus and ordering. Laravel is the single source of truth for business logic, validation, authorization, and tenancy. Astro renders the UI and acts as a BFF (backend-for-frontend).

## Monorepo
- `backend/` — Laravel 13 API (`/api/v1`), Sanctum auth, policies/gates, migrations.
- `frontend/` — Astro (TypeScript, Tailwind). Browser talks only to Astro.
- `docker-compose.yml`, `docker-compose.local-staging.yml`,
  `docker-compose.production.yml` + `nginx/` — isolated development, staging,
  and production-container topologies and Nginx configs.
- `docs/` — project documentation.

## Request flow (BFF)
1. Browser -> Nginx -> Astro BFF (same origin; default Compose publishes Nginx
   on `:8081`). Nginx routes `/api/v1/**` to Laravel and `/api/**` to Astro.
2. Explicit Astro BFF routes under `/api/*` (for example `/api/auth/*`,
   `/api/orders/*`, `/api/cart/*`) proxy to Laravel (`/api/v1/*`) through Nginx
   over the internal Docker network (`API_BASE_URL`,
   set to `http://nginx/api/v1` in Compose).
3. Astro stores the Laravel Sanctum personal access token in an httpOnly server-side cookie (`amarmenu_auth`, SameSite=Lax, Secure in production); it is never exposed to browser JS.
4. Laravel authenticates the token (`auth:sanctum`) and enforces authorization/tenant isolation.

The BFF forwards the validated client IP to Laravel as `X-Forwarded-For` (stored per-request in `AsyncLocalStorage` by Astro middleware) so rate limits and audit logs use the real client IP, not the Astro or Nginx container IP. Laravel trusts only the configured internal proxy ranges (`TRUSTED_PROXIES`) and does not trust forwarded headers from public callers.

Guest cart requests use the same server-side BFF boundary without a Sanctum session: Laravel creates the `amarmenu_cart` HttpOnly, SameSite=Lax cookie (path `/`, max-age `604800`, Secure in production); Astro reads Laravel's `Set-Cookie` server-side and sets the browser cookie. Cart tokens are sent from the BFF to Laravel in `X-Cart-Token` and never appear in API/BFF JSON or browser JavaScript.

## Tenancy
- Shared schema, row-scoped by `restaurant_id`; dependent rows without that column (such as `cart_items`) are scoped through their tenant-owned parent.
- Tenant context resolved server-side by `ResolveRestaurant` middleware from the authenticated user's active membership for the route restaurant; client-supplied tenant/role is never trusted.
- `X-Restaurant-Id` header, when present, must match the route restaurant or the request is rejected (403).
- Tenant mutation across restaurants is rejected (403) before member mutation to avoid data leak.
- Super Admin is platform-scoped via explicit policy (not a restaurant member).

## Services (docker-compose)
`nginx` (host :8081), `frontend` (Astro SSR on the internal network), `backend`
(php-fpm), `postgres`, `redis`, `queue` (general worker),
`realtime-outbox-worker` (dedicated database queue), and `scheduler`.
Postgres/Redis are internal-only (not published). The Reverb server and public
WSS ingress are not configured in the default Compose topology; `/app/**` fails
closed with 503 and realtime stays disabled.

`docker-compose.local-staging.yml` is a separate loopback-only TLS environment
with independent network/volume names. Its optional Reverb profile uses an
internal-only network and publishes no port; realtime remains disabled by
default. `docker-compose.production.yml` is a production template that
publishes only the loopback-bound Nginx gateway; PostgreSQL and Redis use an
internal network and production images/environment files are supplied
externally. It does not configure the actual VPS ingress or prove public
TLS/WSS. `laravel/reverb` is already a backend Composer dependency and the
production backend Dockerfile installs PCNTL. The optional production Reverb
service remains disabled and its public ingress is unverified; keep
`REALTIME_ENABLED=false`.

## Caching
Production uses the Redis cache store (`CACHE_STORE=redis`); tests use the `array` store. Low-churn, high-read data is cached through `App\Support\Cache\CacheVersion`, which stores a UUID version per scope (`amarmenu:versions:{scope}`) and builds keys as `amarmenu:v1:{scope}:v{version}:{key}` with a TTL from `amarmenu.cache_ttl` (`AMARMENU_CACHE_TTL`, default `3600`).
Cached payloads are resolved arrays/scalars only (never Eloquent models or Carbon objects). Scopes cover public menu/profile (`restaurant:{id}:content`), slug lookup (`restaurant-slugs`), public table lookup (`tables`), restaurant subscription metadata (`restaurant:{id}:subscription`), plans (`plans`), and platform settings (`settings`, including the onboarding defaults and public support email).
Models using `App\Models\Concerns\InvalidatesCache` bump their scopes on `saved`, `deleted`, `restored`, and `forceDeleted`; inside database transactions a second bump is scheduled with `DB::afterCommit` so concurrent readers cannot re-cache pre-commit state. Bumping a version makes old entries unreachable immediately without deleting keys, so updates are reflected on the next read. High-churn operational data (carts, orders/status, notifications, subscription payments, audit logs, members) is deliberately not cached and stays live with indexes, eager loading, and cursor pagination.

## Phase 1 scope (implemented)
Auth, restaurant registration/approval, memberships, roles/permissions, tenant isolation, health endpoint, Astro BFF + dashboard shells.

## Phase 2 menu additions
Menu data is tenant-owned (`menu_categories`, `menu_products`) and protected by the same `tenant` middleware/policies as members. Images are stored under `storage/app/public/restaurants/{restaurant_id}/menu` via the `public` disk and served by Nginx from `/storage` (run `php artisan storage:link`). The public menu is fetched through the BFF by slug and only exposes active restaurants/categories/available products; no ordering state exists yet.

## Phase 3 QR and ordering additions
`restaurant_tables`, `carts`, `cart_items`, `orders`, and `order_items` are tenant-scoped. Public table URLs use `/t/{code}`; QR SVGs point there. The public BFF provides menu ordering for takeaway and table-context dine-in, with a seven-day cart token in the HttpOnly cookie and `X-Cart-Token` forwarded to Laravel. Checkout recalculates totals server-side, consumes the cart, and creates a counter-pay order. Public tracking is token-protected and omits customer phone and note; authenticated staff use tenant-scoped table/order views. The default Compose host port is `8081`; set local `APP_ORIGIN` to the actual public host/port when generating QR links. Online payment, delivery, discounts, inventory, and order editing remain deferred.

## Phase 6: Realtime hints and polling fallback

Order, kitchen, table, bill, payment, refund, and access-revocation transactions
write minimal outbox events on the same PostgreSQL transaction as the domain
change. A scheduled scanner claims due rows with expiring leases and queues only
the event UUID and lease token on the dedicated database queue. The worker
publishes generic hints to permission-specific private channels and records
retry/dead-letter state; it never changes order or financial state. Published
events are retained for 30 days. Rollback refuses to drop the outbox table if
any event row remains.

Staff pages may use Echo/Pusher to receive only
`{event_id, schema_version}` and immediately poll their existing authorized
Astro BFF resource. Polling remains enabled with a five-second visible-page
interval and capped retry backoff. Customer tracking and receipts remain
token-protected HTTP polling/pages and do not subscribe to staff channels.

The browser's same-origin WSS connection is the only direct transport exception
to the BFF API boundary; it carries no business data or mutations. Laravel
channel and Pusher user authentication remains server-side through the Astro
BFF and the HttpOnly auth cookie. Keep `REALTIME_ENABLED=false` until the
manual browser-cookie, public WSS, signed-publish, routing, and revocation gates
are accepted.

**Deployment blocker:** the root development Nginx config separates
`/api/v1/**` from Astro `/api/**`, and `/app/**` fails closed because Reverb is
absent. The isolated local-staging config also separates API routes, but neither
configuration proves production routing or WSS. Production proxy/log
configuration must be reviewed and verified before enabling realtime.
