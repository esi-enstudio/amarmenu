# Deployment

**Status:** Phases 1–7 application code is present. Reverb deployment is not
accepted and `REALTIME_ENABLED` must remain false.

## Local (Docker Compose)
- Entry: `docker-compose.yml`, reverse proxy `nginx/default.conf`.
- Services: `nginx` (publishes `8081:80`), `frontend`, `backend` (php-fpm),
  `postgres`, `redis`, `queue`, `scheduler`, and `realtime-outbox-worker`.
  Postgres/Redis are internal-only (no published ports).
- Setup:
  1. Copy env examples to `.env` files (`backend/.env`, `frontend/.env`, `.env`).
  2. `docker compose up -d --build`
  3. `docker compose run --rm backend composer install`
  4. `docker compose run --rm backend php artisan key:generate`
  5. `docker compose run --rm backend php artisan migrate --seed`
  6. Open http://localhost:8081 (API health: http://localhost:8081/api/v1/health)
- Backend `APP_ORIGIN` defaults to `http://localhost:8080` and is the public origin used to construct table QR links. Set it to the deployed HTTPS origin in production.
- The default Compose host binding is `8081:80`; for local QR links set `APP_ORIGIN=http://localhost:8081`. The PHP config default `http://localhost:8080` is not the Compose-published port.
- Phase 3 adds migrations for `restaurant_tables`, `carts`, `cart_items`, `orders`, and `order_items`; deploy them with `php artisan migrate --force`.

**Proxy status:** The development and production-container configs route
`/api/v1/**` to Laravel and `/api/**` to Astro. The production container
config also prepares `/app/**` for the private Reverb upstream and fails closed
with 503 when it is unavailable. These repository configs are not evidence
that a production host ingress or public WSS path is deployed or verified.

### Isolated WSL local staging

Phase 6 local staging has a separate topology in `docker-compose.local-staging.yml` and `nginx/local-staging.conf`. It binds only to loopback: HTTP `8082` redirects to HTTPS `8443`; PostgreSQL and Redis have no host ports. It uses distinct networks and volumes and staging-only environment files outside the repository. See the [Phase 6 staging environment setup guide](phase-6-staging-environment.md) for prerequisites, setup, verification, and cleanup.

Start it only after creating the staging-only files described in that guide:

```bash
docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
  -f docker-compose.local-staging.yml up -d
```

Realtime is disabled by default; no Reverb process, general queue worker, dedicated outbox worker, or scheduler is started in the normal local topology. Reverb is available through the opt-in `realtime` profile, which builds a separate local-only image with PCNTL enabled; it has no published host port and uses an internal-only network. The `/app/` path returns `503` unless that profile and a private proxy are running. Local WSS/signed-publish checks do not prove public ingress. Nginx routes `/api/v1/**` to Laravel and `/api/**` to Astro, and its access-log format uses `$uri` rather than the query-bearing `$request`.

## Production notes (VPS, Ubuntu LTS)
- Use the separate production Compose topology behind the actual host TLS
  ingress; do not deploy the root development stack as production.
- Set strong secrets, `APP_ENV=production`, `APP_DEBUG=false`, secure cookies, correct `APP_ORIGIN`/`API_BASE_URL`. The auth and cart cookies are HttpOnly, SameSite=Lax, path `/`, and Secure on HTTPS requests or production builds; the cart cookie has max-age `604800`.
- Never expose Postgres/Redis publicly. Firewall + SSH keys.
- Backups: Postgres dumps + off-site storage; test restores.
- Use the production Compose one-shot `migrate` service for migrations after
  the backup gate below; never run migrations implicitly at backend startup.
- No production deployment or ingress is verified by the local staging setup. Keep realtime disabled until all manual release gates below pass.

### Production-only Compose topology

`docker-compose.production.yml` is a separate production deployment model; it
does not replace the root development stack or isolated local staging. It
publishes only the Nginx gateway on `127.0.0.1:8081`; Astro, PHP-FPM,
PostgreSQL, Redis, and optional Reverb have no host-published ports. PostgreSQL
and Redis use the isolated internal `data` network. Persistent volumes are
named `amarmenu-production-*` and must not be deleted as a deployment rollback.

Build and publish digest-pinned images from the same source revision. The
`nginx/production.Dockerfile` image includes `backend/public` and
`nginx/production.conf`; application source is not bind-mounted on the server.
Root, backend, and frontend `.dockerignore` files keep local env files,
dependencies, uploaded files, and generated state out of the image contexts
while retaining empty Laravel runtime directories.
Compose requires these image references:
`AMARMENU_NGINX_IMAGE`, `AMARMENU_FRONTEND_IMAGE`, `AMARMENU_BACKEND_IMAGE`,
`AMARMENU_POSTGRES_IMAGE`, and `AMARMENU_REDIS_IMAGE`. Supply immutable
`repository@sha256:<digest>` references from the release manifest; do not use
mutable tags such as `latest`.

The Compose interpolation file must be outside the repository and contain the
image references plus paths to four separately managed environment files:
`AMARMENU_PRODUCTION_APP_ENV`,
`AMARMENU_PRODUCTION_FRONTEND_ENV`,
`AMARMENU_PRODUCTION_POSTGRES_ENV`, and
`AMARMENU_PRODUCTION_REDIS_ENV`. Keep credentials and `APP_KEY` only in those
external files or an approved secret manager. The application environment must
set the production DB/Redis hostnames to `postgres`/`redis`, production
`APP_ORIGIN` and secure-cookie settings, `APP_DEBUG=false`, and
`REALTIME_ENABLED=false`; the frontend `API_BASE_URL` is set by Compose to the
internal `http://nginx/api/v1`.

Safe model validation (does not start containers):

```bash
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml config --quiet
```

After a separately approved deployment and verified backup, the deliberate
one-shot migration and normal rollout commands are:

```bash
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml run --rm migrate
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml up -d
```

The regular backend service runs PHP-FPM and never migrates at startup. The
`migrate` service is a one-shot `operations` profile service. The `reverb`
service is isolated under the `realtime` profile, has no published port, and
uses the existing `laravel/reverb` Composer dependency. The production backend
image also includes PCNTL. Neither fact is evidence of a live Reverb service or
public WSS ingress. Verify these capabilities in the exact deployed image
digest and actual proxy; keep `REALTIME_ENABLED=false` and do not start the
optional profile until the separate realtime deployment gates pass.
Health checks report component availability; they do not prove external alert
delivery or a successful restore.

### Backup, restore, migration, and rollback

Before a production migration or release:

1. Provide a private backup directory outside the repository and outside the
   VPS's only storage device. Restrict it to the deployment operator.
2. Dump PostgreSQL in custom format without writing a password or connection
   URL to the command line, shell history, or logs:

```bash
umask 077
install -d -m 700 "$BACKUP_DIR"
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml exec -T postgres sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump --no-password --format=custom --no-owner --no-acl --username="$POSTGRES_USER" "$POSTGRES_DB"' \
  > "$BACKUP_FILE"
chmod 600 "$BACKUP_FILE"
pg_restore --list "$BACKUP_FILE" >/dev/null
sha256sum "$BACKUP_FILE"
```

`BACKUP_DIR` and `BACKUP_FILE` are operator-supplied absolute paths outside
the repository; never put the dump in a Docker build context or commit it.
Encrypt and copy the verified backup to the approved off-host backup system.
Do not print environment files or credentials to verify the backup.

Restore drills must target a separately provisioned isolated scratch PostgreSQL
instance, never the production service or its volume. Validate the dump with
`pg_restore --list` first, restore into a disposable scratch database, and
record the result and duration. A command using `--clean --if-exists` is
destructive and is allowed only for that isolated scratch database. Production
recovery is an operator-led incident procedure; no restore command in this
guide targets production.

Apply migrations only after a verified backup and release-image review:

```bash
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml run --rm migrate
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml up -d
docker compose --env-file "$AMARMENU_PRODUCTION_COMPOSE_ENV" \
  -f docker-compose.production.yml ps
```

Confirm service health and the API health endpoint through the verified HTTPS
ingress. For an application rollback, restore the previous release manifest
with its prior digest-pinned images and roll the application services back.
Retain PostgreSQL, Redis, and backend-storage volumes and retain additive
outbox data; do not run `migrate:rollback`, `migrate:fresh`, delete volumes, or
remove outbox rows as an application rollback strategy.

For a proxy rollout, keep a copy of the active host-ingress configuration,
stage the candidate separately, verify its access log uses a query-free format,
then run the host's `nginx -t` before a graceful reload. Verify HTTPS health,
`/api/v1/**` and Astro `/api/**` routing, the `/app/` fail-closed behavior while
Realtime is disabled, and synthetic-token access-log redaction. If any check
fails, restore the saved config, rerun `nginx -t`, and gracefully reload the
previous config. Never use a real customer tracking token in rollout tests.

## Phase 6 rollout prerequisites

The outbox and optional Echo client are implemented. Reverb is an existing
Composer dependency and has an optional production Compose service, but the
default deployment does not start it. Verify Reverb and PCNTL in the exact
deployed image digest. Do not set production values or enable
delivery until the separate browser-cookie, public WSS, signed-publish, actual
proxy-routing, allowed-origin, and active-revocation checks are accepted.

Keep the environment variables distinct:

| Purpose | Variables | Rule |
| --- | --- | --- |
| Reverb listener | `REVERB_SERVER_HOST`, `REVERB_SERVER_PORT` | Bind only on the private application network; do not publish the listener port directly to the internet. |
| Laravel publisher | `REVERB_HOST`, `REVERB_PORT`, `REVERB_SCHEME` | Point Laravel to the internal Reverb service address, not the public browser ingress. |
| Reverb app credentials | `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET` | Store server-side only; never expose or log `REVERB_APP_SECRET`. |
| Allowed origins | `REVERB_ALLOWED_ORIGINS` → `config/reverb.php` `apps[*].allowed_origins` | Use an explicit hostname list (local default: `localhost`); never use `*` in production. |
| Browser connection | `PUBLIC_REVERB_HOST`, `PUBLIC_REVERB_PORT`, `PUBLIC_REVERB_SCHEME`, `PUBLIC_REVERB_APP_KEY` | Public host/port/scheme/key only; do not expose the app secret or Sanctum token. |
| Delivery switch | `REALTIME_ENABLED=false` | Keep false until all release gates pass. Domain transactions continue to write durable outbox rows while delivery is disabled. |
| Database queue | `DB_QUEUE_CONNECTION=pgsql`, `DB_QUEUE_RETRY_AFTER=120` | The realtime worker uses the PostgreSQL database queue, independently of the general queue. |

The local staging Dockerfile adds PCNTL to its separate Reverb test image. The
production backend Dockerfile also installs PCNTL. The production Reverb profile
is isolated from the data network, so its environment must avoid an unreachable
Redis-backed default cache (the Compose service sets `CACHE_STORE=array`) unless
the network design is explicitly reviewed.

The delivery worker uses `queue:work database --queue=realtime-outbox
--timeout=90 --tries=1`; claim leases last 240 seconds. The scanner runs every
10 seconds. Publisher failures use exponential backoff with jitter from 2
seconds up to 5 minutes and retain/dead-letter an event after 10 attempts.
Published rows are pruned after 30 days only; pending and failed rows are never
pruned automatically.

### Ordered rollout

1. Take a PostgreSQL backup and verify that the restore procedure is usable.
2. Apply the additive outbox migration. Do not run `migrate:fresh` against a
   deployed database.
3. Deploy the backward-compatible backend with `REALTIME_ENABLED=false`; verify
   order, payment, refund, tracking, and existing poll endpoints.
4. Provision Reverb privately, set the exact app/origin configuration, and
   configure the public TLS ingress to proxy same-origin `/app/**` WSS to the
   private listener. The repository contains the Composer dependency, PCNTL
   runtime support, and an optional private Reverb service; public ingress and
   WSS remain unverified.
5. Start and verify the scheduler and the supervised dedicated database-queue
   worker. Confirm pending rows are claimed and published only after the
   transport gates pass.
6. Deploy the staff client. Verify channel authorization, cross-tenant denial,
   access revocation, cookie attributes, dedupe, and polling fallback.
7. Enable `REALTIME_ENABLED` gradually only after the browser-cookie, public
   WSS, signed-publish, origin, routing, and revocation gates are all recorded
   as passed. Otherwise leave it false.

### Outage, recovery, and rollback

- **Reverb/WSS unavailable:** API mutations do not enqueue from request handlers
  or contact Reverb. Outbox rows remain durable; staff polling continues every
  5 seconds while visible and backs off up to 30 seconds after poll errors.
  Customer tracking remains token-protected polling only.
- **General queue unavailable:** order/payment mutations remain independent
  from queue dispatch. The realtime publisher uses the PostgreSQL database
  queue rather than the general queue.
- **Redis unavailable:** the outbox database queue is independent of Redis, but
  application cache and rate-limit behavior may depend on Redis. Do not claim
  end-to-end business mutations remain available during a Redis outage without
  a separately isolated test.
- **Dedicated worker or scheduler unavailable:** pending rows accumulate. Restore
  the scheduler and worker, then inspect `php artisan realtime:outbox:status
  --json --check`. The status JSON reports `realtime_enabled`; when disabled,
  pending age and unreachable Reverb are informational, but dead-letter rows
  remain unhealthy. With delivery enabled, pending age over 60 seconds,
  dead-letter rows, and unreachable Reverb fail the check. Replay a specific
  retained dead-letter event only after investigation with
  `php artisan realtime:outbox:retry <event-uuid>`.
- **Recovery:** verify queue and Reverb health, pending age/count, dead-letter
  count, database disk headroom, and event-ID dedupe. Do not replay financial
  operations; outbox replay only emits the same generic event ID.
- Use `php artisan queue:restart` for Laravel workers and `php artisan
  reverb:restart` only when the Reverb server is installed and configured.
  Compose restarts long-running workers but cannot prove they are making
  progress. Configure external alerts for worker/scheduler restarts, outbox
  pending age and dead letters (interpreted with `realtime_enabled`), Reverb
  reachability when enabled, and PostgreSQL headroom before production. No
  external monitor/alert delivery is currently verified.
- Emergency rollback is an application rollback with the additive outbox table
  retained. The outbox migration refuses rollback if any row exists; never
  delete pending, failed, or retained rows to force a schema rollback. Empty
  rollback/reapply belongs only on an isolated verification database.

### Proxy, tracking-token, and logging release blockers

- Required routing is `/api/v1/**` to Laravel, Astro BFF `/api/**` to Astro,
  and `/app/**` WSS to private Reverb through the public TLS ingress. The
  `nginx/production.conf` container gateway prepares all three routes; the
  local staging config also prepares `/app/` and returns 503 when its
  opt-in private Reverb service is unavailable.
- Tracking/receipt responses set `no-store` and `no-referrer`; the tracking
  token remains a non-expiring, non-revocable bearer credential. All
  repository-owned Nginx access-log formats use `$uri` and omit `$request`,
  `$request_uri`, `$args`, and `$http_referer`; this redacts the query but does
  not remove the token from the URL or other application-level observations.
- For a host-level TLS ingress, use the following as a template only. Replace
  placeholders after confirming the actual ingress and certificate ownership.
  Keep the access log format in the `http` context, and overwrite forwarded
  headers at this trusted TLS boundary:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

log_format amarmenu_safe '$remote_addr [$time_local] "$request_method $uri $server_protocol" '
                         '$status $body_bytes_sent "$http_user_agent"';

server {
    listen 80;
    server_name <YOUR_HOST>;
    access_log /var/log/nginx/amarmenu-access.log amarmenu_safe;
    return 308 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name <YOUR_HOST>;
    ssl_certificate /etc/letsencrypt/live/<YOUR_HOST>/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/<YOUR_HOST>/privkey.pem;
    access_log /var/log/nginx/amarmenu-access.log amarmenu_safe;

    location /app/ {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_buffering off;
        proxy_read_timeout 1h;
        proxy_send_timeout 1h;
    }

    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

- Ingress access logs at every layer must use a query-free format. If a CDN or
  another proxy exists in front, explicitly configure trusted proxy addresses
  before using any forwarded client-IP header; do not trust a client-supplied
  `X-Forwarded-For` or `X-Forwarded-Proto`.
- The host-ingress template and `nginx/production.conf` are **not deployed or
  live-verified**. Production BFF routing, WSS, TLS ownership, and log
  redaction remain **BLOCKED** until the actual ingress is identified and
  tested. Never expose a tracking URL before every live log layer is verified.

## Other deferred work
CI/CD pipeline, object storage (S3-compatible), production monitoring rollout,
and Production Launch remain unsequenced pending separate review. Local
readiness preparation is underway; the live release remains blocked on
the actual ingress, backup/restore, alert-delivery, load-target, and operator
acceptance gates.

Phase 7 Order Exceptions is complete. This production-readiness work does not
assign deferred items to a numbered phase.

## Phase 2 deploy note
Run `docker compose run --rm backend php artisan storage:link` once after first deploy so `/storage/...` menu images are publicly served through Nginx.

## Phase 3 scope note
QR ordering supports dine-in and takeaway with counter-pay at the restaurant. Online payment, delivery, discounts, inventory, and order editing remain deferred.
