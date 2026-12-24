# Deployment

**Status:** Phases 1–6 application code is present. Reverb deployment is not
accepted and `REALTIME_ENABLED` must remain false.

## Local (Docker Compose)
- Entry: `docker-compose.yml`, reverse proxy `nginx/default.conf`.
- Services: `nginx` (publishes `8081:80`), `frontend`, `backend` (php-fpm), `postgres`, `redis`, `queue`, `scheduler`. Postgres/Redis internal-only (no published ports).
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

**Proxy warning:** `nginx/default.conf` currently sends all `/api/**` requests to Laravel. That is not the required split for Astro BFF `/api/**` versus Laravel `/api/v1/**`; it also does not configure Reverb WSS. Do not treat the default proxy as deployment-ready for this architecture.

### Isolated WSL local staging

Phase 6 local staging has a separate topology in `docker-compose.local-staging.yml` and `nginx/local-staging.conf`. It binds only to loopback: HTTP `8082` redirects to HTTPS `8443`; PostgreSQL and Redis have no host ports. It uses distinct networks and volumes and staging-only environment files outside the repository. See the [Phase 6 staging environment setup guide](phase-6-staging-environment.md) for prerequisites, setup, verification, and cleanup.

Start it only after creating the staging-only files described in that guide:

```bash
docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
  -f docker-compose.local-staging.yml up -d
```

Realtime is disabled; no Reverb, general queue worker, dedicated outbox worker, or scheduler service is included in this local topology. The `/app/` path returns `503` intentionally. This local setup does not prove public WSS ingress or signed Reverb publishing. Its Nginx routes `/api/v1/**` to Laravel and `/api/**` to Astro, and its access-log format uses `$uri` rather than the query-bearing `$request`.

## Production notes (VPS, Ubuntu LTS)
- Run same compose stack behind Nginx with HTTPS (Let's Encrypt).
- Set strong secrets, `APP_ENV=production`, `APP_DEBUG=false`, secure cookies, correct `APP_ORIGIN`/`API_BASE_URL`. The cart cookie is HttpOnly, SameSite=Lax, path `/`, max-age `604800`, and Secure in production.
- Never expose Postgres/Redis publicly. Firewall + SSH keys.
- Backups: Postgres dumps + off-site storage; test restores.
- Run migrations during deploy: `php artisan migrate --force`.
- No production deployment or ingress is verified by the local staging setup. Keep realtime disabled until all manual release gates below pass.

## Phase 6 rollout prerequisites

The outbox and optional Echo client are implemented, but Reverb is not installed
or configured in the default deployment. Do not set production values or enable
delivery until the separate browser-cookie, public WSS, signed-publish, actual
proxy-routing, allowed-origin, and active-revocation checks are accepted.

Keep the environment variables distinct:

| Purpose | Variables | Rule |
| --- | --- | --- |
| Reverb listener | `REVERB_SERVER_HOST`, `REVERB_SERVER_PORT` | Bind only on the private application network; do not publish the listener port directly to the internet. |
| Laravel publisher | `REVERB_HOST`, `REVERB_PORT`, `REVERB_SCHEME` | Point Laravel to the internal Reverb service address, not the public browser ingress. |
| Reverb app credentials | `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET` | Store server-side only; never expose or log `REVERB_APP_SECRET`. |
| Allowed origins | `config/reverb.php` `apps[*].allowed_origins` | Use an explicit exact-origin list; never use `*` in production. The Reverb server package/config is absent until its deployment gate is approved. |
| Browser connection | `PUBLIC_REVERB_HOST`, `PUBLIC_REVERB_PORT`, `PUBLIC_REVERB_SCHEME`, `PUBLIC_REVERB_APP_KEY` | Public host/port/scheme/key only; do not expose the app secret or Sanctum token. |
| Delivery switch | `REALTIME_ENABLED=false` | Keep false until all release gates pass. Domain transactions continue to write durable outbox rows while delivery is disabled. |
| Database queue | `DB_QUEUE_CONNECTION=pgsql`, `DB_QUEUE_RETRY_AFTER=120` | The realtime worker uses the PostgreSQL database queue, independently of the general queue. |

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
   private listener. The current default Nginx file does not do this.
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
  --json --check`. Replay a specific retained dead-letter event only after
  investigation with `php artisan realtime:outbox:retry <event-uuid>`.
- **Recovery:** verify queue and Reverb health, pending age/count, dead-letter
  count, database disk headroom, and event-ID dedupe. Do not replay financial
  operations; outbox replay only emits the same generic event ID.
- Use `php artisan queue:restart` for Laravel workers and `php artisan
  reverb:restart` only when the Reverb server is installed and configured.
  The current Compose outbox worker has `restart: unless-stopped` and a bounded
  `stop_grace_period`, but no healthcheck; Reverb is not configured. Add
  supervised worker/Reverb health checks and external alerts for worker
  restarts, pending age over 60 seconds, dead letters, Reverb reachability, and
  PostgreSQL headroom before production. No external monitor/alert delivery is
  currently verified.
- Emergency rollback is an application rollback with the additive outbox table
  retained. The outbox migration refuses rollback if any row exists; never
  delete pending, failed, or retained rows to force a schema rollback. Empty
  rollback/reapply belongs only on an isolated verification database.

### Proxy, tracking-token, and logging release blockers

- Required routing is `/api/v1/**` to Laravel, Astro BFF `/api/**` to Astro,
  and `/app/**` WSS to private Reverb through the public TLS ingress. The local
  staging Nginx config demonstrates the first two routes, but not WSS or the
  production proxy.
- Tracking/receipt responses set `no-store` and `no-referrer`; the tracking
  token remains a non-expiring, non-revocable bearer credential. Query strings
  must be redacted from `/orders/**` and `/api/**` access logs. Local staging
  uses `$uri`; the default `nginx/default.conf` currently logs `$request`,
  including query strings.
- Production Nginx configuration was not changed under the current change
  authorization. Production BFF routing, WSS, and access-log redaction are
  therefore **BLOCKED** pending an explicitly authorized production proxy
  change and live verification. Never expose a tracking URL before log
  redaction is verified.

## Other deferred work
CI/CD pipeline, object storage (S3-compatible), production monitoring rollout,
Production Launch, and Order Exceptions remain deferred/unsequenced pending
separate review.

## Phase 2 deploy note
Run `docker compose run --rm backend php artisan storage:link` once after first deploy so `/storage/...` menu images are publicly served through Nginx.

## Phase 3 scope note
QR ordering supports dine-in and takeaway with counter-pay at the restaurant. Online payment, delivery, discounts, inventory, and order editing remain deferred.
