# Deployment

**Status:** Phase 1 (local Docker baseline; VPS-ready structure).

## Local (Docker Compose)
- Entry: `infra/docker-compose.yml`, reverse proxy `infra/nginx/default.conf`.
- Services: `nginx` (publishes 8080:80), `frontend`, `backend` (php-fpm), `postgres`, `redis`, `queue`, `scheduler`. Postgres/Redis internal-only.
- Setup:
  1. Copy env examples to `.env` files (`backend/.env`, `frontend/.env`, `infra/.env`).
  2. `docker compose -f infra/docker-compose.yml up -d --build`
  3. `docker compose -f infra/docker-compose.yml run --rm backend composer install`
  4. `docker compose -f infra/docker-compose.yml run --rm backend php artisan key:generate`
  5. `docker compose -f infra/docker-compose.yml run --rm backend php artisan migrate --seed`

## Production notes (VPS, Ubuntu LTS)
- Run same compose stack behind Nginx with HTTPS (Let's Encrypt).
- Set strong secrets, `APP_ENV=production`, `APP_DEBUG=false`, secure cookies.
- Never expose Postgres/Redis publicly. Firewall + SSH keys.
- Backups: Postgres dumps + off-site storage; test restores (see testing/security).
- Run migrations during deploy: `php artisan migrate --force`.

## Deferred
CI/CD pipeline, object storage (S3-compatible), monitoring, Reverb service (Phase 4).
