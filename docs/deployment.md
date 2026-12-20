# Deployment

**Status:** Phases 1–3 (local Docker baseline; VPS-ready structure).

## Local (Docker Compose)
- Entry: `infra/docker-compose.yml`, reverse proxy `infra/nginx/default.conf`.
- Services: `nginx` (publishes 8080:80), `frontend`, `backend` (php-fpm), `postgres`, `redis`, `queue`, `scheduler`. Postgres/Redis internal-only (no published ports).
- Setup:
  1. Copy env examples to `.env` files (`backend/.env`, `frontend/.env`, `infra/.env`).
  2. `docker compose -f infra/docker-compose.yml up -d --build`
  3. `docker compose -f infra/docker-compose.yml run --rm backend composer install`
  4. `docker compose -f infra/docker-compose.yml run --rm backend php artisan key:generate`
  5. `docker compose -f infra/docker-compose.yml run --rm backend php artisan migrate --seed`
  6. Open http://localhost:8080 (API health: http://localhost:8080/api/v1/health)
- Backend `APP_ORIGIN` defaults to `http://localhost:8080` and is the public origin used to construct table QR links. Set it to the deployed HTTPS origin in production.
- Phase 3 adds migrations for `restaurant_tables`, `carts`, `cart_items`, `orders`, and `order_items`; deploy them with `php artisan migrate --force`.

## Production notes (VPS, Ubuntu LTS)
- Run same compose stack behind Nginx with HTTPS (Let's Encrypt).
- Set strong secrets, `APP_ENV=production`, `APP_DEBUG=false`, secure cookies, correct `APP_ORIGIN`/`API_BASE_URL`. The cart cookie is HttpOnly, SameSite=Lax, path `/`, max-age `604800`, and Secure in production.
- Never expose Postgres/Redis publicly. Firewall + SSH keys.
- Backups: Postgres dumps + off-site storage; test restores.
- Run migrations during deploy: `php artisan migrate --force`.

## Deferred
CI/CD pipeline, object storage (S3-compatible), monitoring, Reverb service (Phase 4).

## Phase 2 deploy note
Run `docker compose -f infra/docker-compose.yml run --rm backend php artisan storage:link` once after first deploy so `/storage/...` menu images are publicly served through Nginx.

## Phase 3 scope note
QR ordering supports dine-in and takeaway with counter-pay at the restaurant. Online payment, realtime updates, receipts, delivery, discounts, inventory, order editing, and status transitions are deferred.
