# Phase 6 Reverb Staging Environment Setup Guide

**Purpose:** Prepare an isolated local environment for Phase 6 application smoke checks; it is not a public transport-acceptance environment.

**Status:** Phase 6 application work, including staff connection identity and active-connection revocation, is implemented. The isolated local browser smoke passed same-user presence and private-channel authorization through the same-origin BFF, membership revocation through the outbox termination job, and denial of subsequent authorization. Backend tests also cover cross-user identity denial. Reverb 1.15.0 does not support Pusher `pusher:signin`; the implementation uses a self-only presence channel instead. Keep realtime disabled: public staging WSS ingress, production proxy routing, and production acceptance have not been verified, and local checks cannot satisfy those external gates.

### Staff Connection Identity Design

Keep the current self-hosted Reverb transport; do not use Pusher's unsupported `pusher:signin` event. Each authenticated staff socket joins a dedicated presence channel whose UUID must match the current authenticated user. Laravel authorizes only that exact active staff user, and the presence response contains no profile data. Reverb stores the presence `user_id` on the channel connection, which its existing signed `terminateUserConnections(userId)` endpoint can use to close every socket for that user. The browser continues receiving only generic event hints, and HTTP polling remains authoritative.

The local implementation gate passed against the actual Reverb service: the browser established an authorized same-user presence connection, the backend authorization test denied a different user, membership revocation published the control outbox event and made the active browser connection unavailable, and subsequent BFF authorization returned `403`. This is local-only evidence; do not enable realtime until the public staging and production gates below pass.

## Local WSL Staging

The local topology is separate from the default Compose project:

- Compose file: `docker-compose.local-staging.yml`; project: `amarmenu-local-staging`.
- Nginx file: `nginx/local-staging.conf`.
- Default services: Nginx, Astro dev SSR, Laravel PHP-FPM, PostgreSQL, and Redis. Reverb is available only through the opt-in `realtime` Compose profile; no queue-worker or scheduler service is included.
- Host bindings: `127.0.0.1:8082` (HTTP redirect) and `127.0.0.1:8443` (HTTPS). PostgreSQL, Redis, PHP-FPM, and Astro have no published host ports.
- Nginx also listens on private app-network port `8081` for Astro-to-Laravel API traffic only; it has no host binding. Astro uses `API_BASE_URL=http://nginx:8081/api/v1`, so internal BFF requests do not hit the public HTTP-to-HTTPS redirect.
- Network split: Nginx/Astro/Laravel use `amarmenu-local-staging-app`; Laravel/PostgreSQL/Redis use the internal-only `amarmenu-local-staging-data` network; Reverb uses the separate internal-only `amarmenu-local-staging-realtime` network. PostgreSQL and Redis do not join the app network, and Reverb has no published host port.
- Named volumes are prefixed `amarmenu-local-staging-` and are independent of the default Compose volumes. The backend source, frontend source/config, and TLS files are mounted read-only; runtime/cache data uses the staging-only volumes.
- The default backend uses the already available `amarmenu-backend:latest` image. Astro uses the Node `node:24-slim` runtime image and the repository's existing `frontend/node_modules`, mounted read-only; its Astro source/config is also mounted read-only. Node 24.20.0 meets the locked Astro 7.5.2 engine floor (`>=22.23.4`). The optional `realtime` profile builds a separate local-only Reverb image from that backend image with PCNTL enabled; it uses an isolated bootstrap-cache volume and the `array` cache store so it does not depend on Redis. It does not alter the production backend image or install Composer/npm packages. If a required base image or existing dependency directory is unavailable, stop; do not install application dependencies without separate approval.
- Staging environment files and TLS keys live outside the repository at `$HOME/.config/amarmenu-local-staging/`, with directory mode `0700` and file mode `0600`. The Compose file mounts these staging `.env` files over the app directories so the repository's ignored local `.env` files are not used by the containers.
- A self-signed `localhost` certificate is used when `mkcert` is unavailable. `curl --cacert` can trust it for local command-line checks. It is not installed into the WSL or Windows trust store; browsers may show a certificate warning. Do not import it into the Windows trust store without explicit approval.

### One-time local setup

Run in WSL from the repository root. This creates fresh local-only credentials and a self-signed certificate; it does not read or reuse repository `.env` values, production credentials, or production data:

```bash
CONFIG_DIR="$HOME/.config/amarmenu-local-staging"
install -d -m 700 "$CONFIG_DIR/tls"
umask 077

DB_PASSWORD="$(openssl rand -hex 32)"
REDIS_PASSWORD="$(openssl rand -hex 32)"
APP_KEY="base64:$(openssl rand -base64 32 | tr -d '\n')"
SEED_ADMIN_PASSWORD="$(openssl rand -hex 24)"

cat > "$CONFIG_DIR/backend.env" <<EOF
APP_NAME="AmarMenu Local Staging"
APP_ENV=staging
APP_KEY=$APP_KEY
APP_DEBUG=false
APP_URL=https://localhost:8443
APP_ORIGIN=https://localhost:8443
FRONTEND_URL=https://localhost:8443
LOG_CHANNEL=stderr
LOG_LEVEL=warning
DB_CONNECTION=pgsql
DB_HOST=postgres
DB_PORT=5432
DB_DATABASE=amarmenu_local_staging
DB_USERNAME=amarmenu_local_staging
DB_PASSWORD=$DB_PASSWORD
DB_URL=
SESSION_DRIVER=file
SESSION_SECURE_COOKIE=true
SESSION_SAME_SITE=lax
CACHE_STORE=redis
AMARMENU_CACHE_TTL=3600
QUEUE_CONNECTION=sync
BROADCAST_CONNECTION=null
REALTIME_ENABLED=false
REDIS_CLIENT=phpredis
REDIS_HOST=redis
REDIS_PASSWORD=$REDIS_PASSWORD
REDIS_PORT=6379
SANCTUM_STATEFUL_DOMAINS=localhost:8443
MAIL_MAILER=array
RESTAURANT_AUTO_APPROVE=true
SEED_ADMIN_EMAIL=staging-admin@amarmenu.test
SEED_ADMIN_PASSWORD=$SEED_ADMIN_PASSWORD
EOF

cat > "$CONFIG_DIR/frontend.env" <<'EOF'
APP_ORIGIN=https://localhost:8443
API_BASE_URL=http://nginx:8081/api/v1
HOST=0.0.0.0
PORT=3000
NODE_ENV=development
ASTRO_TELEMETRY_DISABLED=1
EOF

cat > "$CONFIG_DIR/postgres.env" <<EOF
POSTGRES_DB=amarmenu_local_staging
POSTGRES_USER=amarmenu_local_staging
POSTGRES_PASSWORD=$DB_PASSWORD
EOF

cat > "$CONFIG_DIR/redis.env" <<EOF
REDIS_PASSWORD=$REDIS_PASSWORD
EOF

printf 'AMARMENU_LOCAL_STAGING_BACKEND_ENV=%s/backend.env\n' "$CONFIG_DIR" > "$CONFIG_DIR/compose.env"
printf 'AMARMENU_LOCAL_STAGING_FRONTEND_ENV=%s/frontend.env\n' "$CONFIG_DIR" >> "$CONFIG_DIR/compose.env"
printf 'AMARMENU_LOCAL_STAGING_POSTGRES_ENV=%s/postgres.env\n' "$CONFIG_DIR" >> "$CONFIG_DIR/compose.env"
printf 'AMARMENU_LOCAL_STAGING_REDIS_ENV=%s/redis.env\n' "$CONFIG_DIR" >> "$CONFIG_DIR/compose.env"
printf 'AMARMENU_LOCAL_STAGING_TLS_DIR=%s/tls\n' "$CONFIG_DIR" >> "$CONFIG_DIR/compose.env"

openssl req -x509 -newkey rsa:2048 -sha256 -nodes -days 30 \
  -keyout "$CONFIG_DIR/tls/localhost.key" \
  -out "$CONFIG_DIR/tls/localhost.crt" \
  -subj '/CN=localhost' \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1'
chmod 600 "$CONFIG_DIR"/*.env "$CONFIG_DIR/tls/localhost.key"
chmod 644 "$CONFIG_DIR/tls/localhost.crt"
```

Do not print, paste, commit, or send these files. The seed administrator credentials are for synthetic local data only. Docker daemon administrators can inspect container environment variables; protect access to the WSL account and Docker daemon.

### Start, migrate, and verify

Check that ports 8082 and 8443 are free, and that the required cached app images exist. Validate the Compose model and Nginx syntax before starting services:

```bash
CONFIG_DIR="$HOME/.config/amarmenu-local-staging"
COMPOSE=(docker compose --env-file "$CONFIG_DIR/compose.env" -f docker-compose.local-staging.yml)
"${COMPOSE[@]}" config --quiet
"${COMPOSE[@]}" run --rm --no-deps nginx nginx -t
```

Start only the isolated project. The backend command is `php-fpm`; migrations are never run automatically on container start. Apply migrations only to the newly created staging database:

```bash
docker compose --env-file "$CONFIG_DIR/compose.env" -f docker-compose.local-staging.yml up -d
docker compose --env-file "$CONFIG_DIR/compose.env" -f docker-compose.local-staging.yml exec backend php artisan migrate --force
```

Run local ingress and fallback checks:

```bash
curl -sSI http://localhost:8082/
curl --cacert "$CONFIG_DIR/tls/localhost.crt" -sS -o /dev/null -w '%{http_code}\n' \
  https://localhost:8443/api/v1/health
curl --cacert "$CONFIG_DIR/tls/localhost.crt" -sS -o /dev/null -w '%{http_code}\n' \
  https://localhost:8443/
curl --cacert "$CONFIG_DIR/tls/localhost.crt" -sS -o /dev/null -w '%{http_code}\n' \
  'https://localhost:8443/api/dashboard/workflow-updates?restaurant=1&resource=orders'
curl --cacert "$CONFIG_DIR/tls/localhost.crt" -sS -o /dev/null -w '%{http_code}\n' \
  "https://localhost:8443/api/orders/tracking?number=STAGE-UNKNOWN&token=$(printf '%064d' 0)"
curl --cacert "$CONFIG_DIR/tls/localhost.crt" -sS -o /dev/null -w '%{http_code}\n' \
  https://localhost:8443/app/staging-transport-smoke
curl --cacert "$CONFIG_DIR/tls/localhost.crt" -sS -o /dev/null -w '%{http_code}\n' \
  https://localhost:8443/apps/
```

Expected outcomes: HTTP redirects to `https://localhost:8443/` with `308`; Laravel health and Astro `/` return `200`; unauthenticated dashboard workflow polling returns `401` from Laravel through the Astro BFF; synthetic nonexistent customer tracking returns `404` through Astro; `/app/` returns `503` with `Retry-After`; `/apps/` returns `404`. These requests use no real orders, customer tokens, or credentials. Authenticated dashboard polling requires separately seeded synthetic test data and credentials.

Confirm isolation without printing environment values:

```bash
docker compose --env-file "$CONFIG_DIR/compose.env" -f docker-compose.local-staging.yml ps
docker network inspect amarmenu-local-staging-data --format '{{.Internal}}'
docker inspect "$(docker compose --env-file "$CONFIG_DIR/compose.env" -f docker-compose.local-staging.yml ps -q postgres)" \
  --format '{{json .NetworkSettings.Ports}}'
docker inspect "$(docker compose --env-file "$CONFIG_DIR/compose.env" -f docker-compose.local-staging.yml ps -q redis)" \
  --format '{{json .NetworkSettings.Ports}}'
docker volume ls --filter name=amarmenu-local-staging-
```

The internal-network result must be `true`; PostgreSQL and Redis must have no host binding (`null` port bindings). Only Nginx should publish ports, and those bindings must be `127.0.0.1:8082` and `127.0.0.1:8443`. Recheck that the pre-existing Compose project's containers, networks, and volumes remain unchanged.

Stop the local project without deleting staging data:

```bash
docker compose --env-file "$CONFIG_DIR/compose.env" -f docker-compose.local-staging.yml down
```

Do not add `--volumes`/`-v`; that removes staging database/cache data. If permanent cleanup is later required, first verify the exact `amarmenu-local-staging-*` volume names and remove only those named volumes. Do not prune Docker resources or touch the default `amarmenu` project.

## 1. Environment Boundaries

Use a dedicated staging hostname, VPS, PostgreSQL database, Redis instance, Reverb credentials, and synthetic restaurant data. Staging must not connect to production databases, queues, caches, object storage, or secrets.

```text
Browser
  └── HTTPS / WSS :443
      └── Nginx TLS ingress
          ├── /api/v1/**  → Laravel PHP-FPM
          ├── /api/**     → Astro SSR BFF
          ├── /app/**     → private Reverb service
          └── /**         → Astro SSR

Laravel ── private Compose network ──→ Reverb :8080
Astro   ── Nginx /api/v1/** ─────────→ Laravel
PostgreSQL and Redis: private only
```

The browser receives only the public Reverb app key and hostname settings. The Reverb app secret, Laravel `APP_KEY`, database credentials, and Redis credentials remain server-side. The Reverb `/apps/**` publishing API is internal-only; only the WebSocket `/app/**` route is proxied publicly.

## 2. VPS, DNS, and Network Prerequisites

1. Provision a Linux VPS dedicated to staging. Size CPU, RAM, disk, and file-descriptor limits from the expected staging workload; do not use production data to load-test it.
2. Create a DNS `A` record for the staging hostname pointing to the VPS. Add an `AAAA` record only when IPv6 routing and firewall rules are configured and tested. Wait for DNS propagation before requesting a certificate.
3. Restrict inbound firewall access to:
   - TCP 80 for ACME validation and HTTPS redirection.
   - TCP 443 for HTTPS and WSS.
   - SSH only from approved administrator addresses, preferably using keys.
4. Do **not** open Reverb's listener port (8080), Astro (3000), PHP-FPM (9000), PostgreSQL (5432), or Redis (6379) to the public network.
5. Keep Reverb, backend, frontend, PostgreSQL, and Redis on private container networks. Reverb must have no host-published `ports:` entry. Nginx may reach Reverb at the private service name `reverb:8080`; Laravel publishes to that same private address.
6. Bind a containerized HTTP ingress to loopback when a host-level TLS Nginx fronts it (for example, `127.0.0.1:8081:80`) and firewall that port. Alternatively, terminate TLS in the Nginx container and publish only 80/443. Do not expose the existing development port 8081 publicly.
7. Create separate staging PostgreSQL and Redis instances or databases. Use synthetic data and unique staging credentials. No production database URL, password, backup, or cache endpoint may appear in staging configuration.

## 3. HTTPS and WSS at the Nginx Ingress

Use a valid certificate for the staging hostname, redirect HTTP to HTTPS, and renew it automatically. Validate configuration before reload and test renewal with the certificate provider's staging/dry-run facility. The repository's current Nginx configuration is HTTP-only; this section describes the intended staging ingress after Task 1 routing changes, not a configuration currently deployed by the project.

The example below is for the Nginx container attached to the Compose network, with certificates mounted read-only. Alternatively, terminate TLS at a host-level Nginx and bind the inner HTTP ingress to loopback only; in that topology, both Nginx layers must preserve WebSocket upgrade headers, the outer proxy must set the original `X-Forwarded-Proto`, and the inner proxy must trust and forward that value rather than replacing it with its internal HTTP scheme. The inner proxy must still route `/app/**` privately to Reverb. Choose and document one ingress topology; do not publish the inner development port publicly.

Nginx's `map` directive belongs in the `http` context (the standard `conf.d` include is loaded there):

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

```

Illustrative server routing (replace `stage.example.invalid` with the actual staging DNS name and mount the Laravel public directory as required by the PHP-FPM service):

```nginx
server {
    listen 80;
    server_name stage.example.invalid;
    return 308 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name stage.example.invalid;

    ssl_certificate     /etc/letsencrypt/live/stage.example.invalid/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/stage.example.invalid/privkey.pem;

    root /var/www/html/public;
    resolver 127.0.0.11 valid=10s ipv6=off;

    location ^~ /api/v1/ {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ^~ /api/ {
        set $frontend_upstream frontend:3000;
        proxy_pass http://$frontend_upstream;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location ^~ /apps/ {
        return 404;
    }

    location ^~ /app/ {
        set $reverb_upstream reverb:8080;
        proxy_pass http://$reverb_upstream;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header Scheme $scheme;
        proxy_set_header SERVER_PORT $server_port;
        proxy_set_header REMOTE_ADDR $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_read_timeout 75s;
        proxy_send_timeout 75s;
    }

    location /storage/ {
        try_files $uri $uri/ =404;
    }

    location ~ \.php$ {
        include fastcgi_params;
        fastcgi_pass backend:9000;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    }

    location / {
        set $frontend_upstream frontend:3000;
        proxy_pass http://$frontend_upstream;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

The 75-second proxy timeout is illustrative; verify it is longer than the deployed Reverb ping interval and consistent with the installed Reverb version. Keep the public path at `/app/` unless the Reverb and client configuration are deliberately changed together. Do not proxy `/apps/` publicly.

Set Reverb's `apps[*].allowed_origins` to the exact staging hostname using the installed config's supported form. Laravel's Reverb documentation expresses this list as hostnames (for example, `laravel.com`), not wildcard origins. Do not use `*`. The Nginx virtual host, certificate, and Reverb origin allowlist must all match the staging domain.

Use a log format that records `$uri`, not `$request` or `$request_uri`, so query strings (including tracking tokens) are omitted. Do not log request bodies, channel-auth bodies, Reverb secrets, or debug payloads. Avoid enabling `reverb:start --debug` in shared staging.

## 4. Laravel and Astro Staging Deployment

These steps apply only after Task 1's reviewed code and lockfiles are available:

1. Deploy a reviewed application revision into a staging-specific release directory or immutable images. Use the production Astro runtime target to exercise the same SSR behavior, but inject only staging configuration.
2. Create protected backend and frontend environment files outside the Git checkout, owned by the deployment account and readable only by the required service. Do not copy `.env.example` values such as `change-me`, the development `APP_DEBUG=true`, or seed passwords into a reachable staging environment.
3. Set Astro's server-side `API_BASE_URL` to the Nginx service's internal `/api/v1` route (for example, `http://nginx/api/v1`). Confirm that Nginx routes `/api/v1/**` to Laravel and Astro BFF `/api/**` to Astro; the BFF must not call the public DNS name or expose Laravel tokens to the browser.
4. Set `APP_URL`, `APP_ORIGIN`, and `FRONTEND_URL` to the HTTPS staging origin; set `SANCTUM_STATEFUL_DOMAINS` to the staging hostname (no scheme); enable secure cookies. Keep session/auth cookies host-only unless the deployed cookie design requires otherwise.
5. Validate Compose without printing resolved secret values: run `docker compose ... config --quiet` with the staging-only env files and reviewed Compose overlays. Do not paste rendered Compose output into tickets or logs.
6. Use a staging-only PostgreSQL database and review the migration list before deployment. The current base Compose backend command runs `php artisan migrate --force` on startup, so never point it at production. Task 1 introduces no outbox migration; do not create one or apply a production database migration as part of environment preparation.
7. Verify the exact Node image resolved for the Astro container meets Astro's installed engine floor (`>=22.23.4` for the currently locked Astro 7.5.2). Do not rely on the host Node version or a moving image tag without checking the resolved image.
8. For a provisioned public staging deployment, start Laravel, Astro, Nginx, and the private Reverb service with realtime disabled; confirm readiness and REST/BFF routes through public HTTPS ingress. The WSL-local topology keeps Reverb opt-in and returns `503` for `/app/**` unless the `realtime` profile is started.
9. Do not start a realtime outbox worker or introduce outbox/scheduler behavior before Task 3 is implemented and approved. The business application and customer tracking must work with Reverb stopped and realtime disabled.

## 5. Staging-Only Environment Variables

The following names reflect the implemented local Reverb configuration and reviewed staging interface. Values below are non-secret topology examples only.

| Variable | Staging use |
| --- | --- |
| `APP_ENV` | `staging`; never point staging at production services |
| `APP_DEBUG` | `false` |
| `APP_URL`, `APP_ORIGIN`, `FRONTEND_URL` | HTTPS staging origin |
| `SANCTUM_STATEFUL_DOMAINS` | Exact staging hostname, without scheme |
| `SESSION_SECURE_COOKIE` | `true` |
| `API_BASE_URL` | Internal Nginx route, such as `http://nginx/api/v1` |
| `REALTIME_ENABLED` | `false` by default and for normal staging operation |
| `BROADCAST_CONNECTION` | `null` for normal staging operation; select `reverb` only for an isolated smoke-test process if required |
| `REVERB_SERVER_HOST`, `REVERB_SERVER_PORT` | Reverb listener inside its container, typically `0.0.0.0` and `8080` |
| `REVERB_HOST`, `REVERB_PORT`, `REVERB_SCHEME` | Laravel-to-Reverb private address, typically `reverb`, `8080`, and `http` |
| `REVERB_APP_ID` | Unique staging application identifier |
| `REVERB_APP_KEY` | Unique staging app key; public identifier, not an authorization secret |
| `REVERB_APP_SECRET` | Random staging-only secret injected from the secret store; server-side only |
| `PUBLIC_REVERB_HOST`, `PUBLIC_REVERB_PORT`, `PUBLIC_REVERB_SCHEME` | Staging browser endpoint: staging hostname, `443`, `https` |
| `PUBLIC_REVERB_APP_KEY` | The staging app key; never the secret |
| `DB_*`, `REDIS_*` | Staging-only database/cache endpoints and credentials |
| `APP_KEY`, `SEED_ADMIN_PASSWORD` | Unique staging-only secrets; never reuse production values or development defaults |

Generate credentials directly in the staging secret manager or protected deployment environment. Use a fresh Laravel `APP_KEY`, unique Reverb app credentials, and unique database/cache credentials. Do not put secret values in this guide, command-line arguments, source control, screenshots, CI output, or shell history. `REVERB_APP_SECRET` must never use an Astro `PUBLIC_*` variable.

The installed `config/reverb.php` reads `REVERB_ALLOWED_ORIGINS`, defaulting to `localhost`. Use an explicit hostname list in staging and production; never use `*`.

## 6. Signed Publish Smoke Test

Run this only against the isolated local staging environment with synthetic test credentials. The optional Reverb dependency and service are present locally; this test does not enable normal realtime delivery or prove public WSS:

1. Confirm `REALTIME_ENABLED=false`, `BROADCAST_CONNECTION=null` for normal requests, no outbox worker is running, and the smoke channel contains no business data.
2. Subscribe from the staging-only browser harness described below to a temporary public channel named `staging-transport-smoke`. Use only a random one-time nonce in the event.
3. Use a protected, temporary Compose env file outside the repository containing unique synthetic `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET` values; keep the existing staging env files unchanged. Validate with `config --quiet`, then start only Reverb:

   ```bash
   docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
     --env-file "$HOME/.config/amarmenu-local-staging/reverb-smoke.env" \
     --profile realtime -f docker-compose.local-staging.yml config --quiet
   docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
     --env-file "$HOME/.config/amarmenu-local-staging/reverb-smoke.env" \
     --profile realtime -f docker-compose.local-staging.yml build reverb
   docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
     --env-file "$HOME/.config/amarmenu-local-staging/reverb-smoke.env" \
     --profile realtime -f docker-compose.local-staging.yml up -d --no-deps reverb
   ```

   Do not recreate the existing staging backend, frontend, or Nginx containers. For a temporary local HTTPS proxy on a separate port, run an additional Nginx container with `docker compose run --rm --no-deps -p 127.0.0.1:8444:443 nginx`; it uses the private realtime network without replacing the existing port-8443 Nginx.

4. From a one-off backend container on the private realtime network, invoke the configured Reverb broadcaster for this one-off test. The Laravel broadcasting contract accepts an event name and payload for selected channels:

   ```bash
   NONCE="$(openssl rand -hex 16)"
   docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
     --env-file "$HOME/.config/amarmenu-local-staging/reverb-smoke.env" \
     --profile realtime -f docker-compose.local-staging.yml \
     run --rm --no-deps -e BROADCAST_NONCE="$NONCE" backend \
     php artisan tinker --execute 'app(\Illuminate\Contracts\Broadcasting\Factory::class)->connection("reverb")->broadcast(["staging-transport-smoke"], "transport-smoke", ["nonce" => getenv("BROADCAST_NONCE")]);'
   printf 'Compare this one-time test nonce in the local browser harness: %s\n' "$NONCE"
   unset NONCE
   ```

5. The browser must receive the same nonce and event name. Check server logs for a successful publish without enabling debug payload logging. A failed publish, missing browser event, or leaked secret fails the smoke test.
6. This is an isolated transport-only test. It does not create an application broadcast event, outbox row, customer/staff channel, financial event, or persistent business mutation. If the installed configuration cannot select a named broadcaster for this command, use a reviewed test harness rather than changing the default connection or feature flag globally.

## 7. Browser WSS and Routing Verification

Use a temporary local browser harness that imports the pinned `pusher-js` dependency; do not add a permanent public smoke page or load a third-party CDN script. Configure the client with the local staging app key, host `localhost`, `wssPort: 8444`, `forceTLS: true`, and `enabledTransports: ['ws']` (`forceTLS` makes this transport use WSS). Subscribe only to `staging-transport-smoke`, bind the `transport-smoke` event, and verify the expected one-time nonce.

Record evidence without secrets or payloads:

- Browser DevTools shows `wss://localhost:8444/app/<public-app-key>...` and a successful WebSocket `101 Switching Protocols`.
- The signed publish reaches the browser over WSS; the browser never contains `REVERB_APP_SECRET` or a Sanctum token.
- A request with an unlisted `Origin` is rejected by Reverb. The configured staging origin succeeds.
- `http://<staging-host>/` redirects to HTTPS; the health route `/api/v1/health` reaches Laravel; `/api/dashboard/workflow-updates` and `/api/orders/tracking` reach Astro and return their expected BFF JSON/status rather than Laravel's 404 or an HTML fallback.
- `/apps/**` is not exposed by the public ingress, and an external connection attempt to TCP 8080 fails. Confirm PostgreSQL, Redis, PHP-FPM, and Astro ports are likewise not publicly reachable.
- With Reverb stopped and `REALTIME_ENABLED=false`, Laravel health, public ordering/tracking, authenticated BFF polling, and ordinary dashboard routes continue to work. No request waits for or attempts a Reverb publish.

Keep the browser harness and test channel temporary. Do not use real customer or payment data in the smoke event.

## 8. Staging and Production Must Remain Separate

| Control | Staging | Production |
| --- | --- | --- |
| Hostname/certificate | Dedicated staging DNS name and certificate | Production DNS name and certificate, managed independently |
| Database/cache | Separate empty or synthetic-data services | Production services and backups; never referenced by staging |
| Laravel/Reverb secrets | Unique staging-only keys in staging secret store | Independently generated production secrets, provisioned only after approval |
| Origins | Exact staging hostname only | Exact production hostname only |
| `REALTIME_ENABLED` | `false` during Task 1; smoke publish is one-off | `false` until every security, deployment, and later-phase gate is approved |
| Network | Reverb and data services private; only HTTPS/WSS public | Same isolation; no public Reverb/data ports |
| Test events | Synthetic nonce only, short-lived | Never send staging/test events to production |

Never copy a production `.env`, app secret, `APP_KEY`, DB dump, or credential into staging. Do not change production DNS, certificates, firewall, Compose services, or secrets while preparing this environment.

## 9. Cleanup and Evidence Handling

After the smoke test:

1. Disconnect the browser harness and stop the temporary Reverb subscription.
2. Remove the temporary harness and any transient test-only files. Do not commit them.
3. Keep `REALTIME_ENABLED=false` and restore the staging default broadcaster for normal traffic. Rebuild Laravel's config cache only if the smoke procedure changed it; verify the disabled setting after restoration.
4. Revoke or rotate temporary Reverb credentials if they were created solely for the test. Retain active staging credentials only in the staging secret store with restricted access. Never copy them to production.
5. Remove synthetic test rows through the approved staging cleanup procedure; do not run cleanup against production or delete financial history.
6. Retain only sanitized verification evidence: timestamps, HTTP status, WebSocket 101, allowed/disallowed-origin result, service-health result, and test outcome. Redact host credentials, cookies, query tokens, environment output, and payloads.
7. Confirm that no temporary Reverb port, smoke route, or broad origin rule remains. Keep certificate private keys protected while staging exists; revoke/remove them only when the staging hostname is decommissioned.

## 10. Current Limitations

- The WSL-local Compose topology contains an opt-in Reverb service and a private realtime network; the service is not started by default and has no published port. There is no queue worker or scheduler in this staging topology. It does not alter the production Compose stack.
- Local staging uses a self-signed certificate because `mkcert` was unavailable during preparation. Curl can trust the certificate explicitly; browser trust is not established, and the Windows trust store was not modified.
- The local backend image was already present (PHP 8.4.29) and was not rebuilt. The staging Astro service uses the cached Node 24.20.0 slim runtime to match the existing GNU native dependencies; it passed the installed Astro engine floor. The frontend Dockerfile still uses a moving `node:22-alpine` tag; pin and re-verify the deployed image in a separately approved release change.
- The production backend Dockerfile installs PCNTL, which Reverb uses for signal handling, and the Composer dependencies include `laravel/reverb`. Verify these capabilities in the exact deployed image digest. The production Compose Reverb profile uses an in-memory cache because its container is isolated from Redis; public ingress and VPS deployment remain unverified.
- The default Compose file publishes Nginx on port 8081; deployment documentation now reflects that port. Local staging uses separate loopback-only ports 8082 and 8443.
- Phase 6 Task 1 remains blocked until a real public staging ingress and test-only Reverb credentials are provisioned and reachable. Local WSS and signed-publish results are local-only evidence and do not satisfy the public ingress/security acceptance gate.
- The outbox, realtime worker, channel authorization, active-connection revocation, and staff client integration are implemented, but deployment approval remains separate. Public staging ingress/WSS, production proxy routing, and production acceptance are still required before enabling realtime.

## References

- [Reviewed Phase 6 implementation plan](superpowers/plans/2026-12-24-phase-6-reverb-outbox.md)
- [Laravel Reverb documentation](https://laravel.com/docs/13.x/reverb)
- [Laravel deployment documentation](deployment.md)
