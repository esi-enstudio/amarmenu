# AmarMenu Local Production Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Do not start a later task if its validation fails.

**Goal:** Prepare repository-owned production routing, container topology, security controls, and operational documentation that can be validated locally without contacting production.

**Architecture:** Keep local development, local staging, and production as distinct Compose environments. Use a production-only Compose file and Nginx gateway behind the documented host-level TLS ingress; keep Reverb optional and disabled until its missing server dependency is separately approved and live acceptance gates pass.

**Tech Stack:** Docker Compose, Nginx, Laravel 13 / PHP 8.3+, Astro 7 / Node.js, PostgreSQL, Redis, Pest, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-24-production-readiness-design.md`

## Global Constraints

- No production SSH, provider access, deployment, firewall/DNS/certificate changes, or live acceptance tests.
- No production credentials, real customer data, dependency installation, Git commit, or service restart/recreation.
- No financial workflow, database schema, payment/refund, or tenant authorization changes.
- Keep `REALTIME_ENABLED=false` by default; do not claim local validation proves public WSS.
- Tracking-token query parameters remain in customer links, but must not be written to any repository-owned access log.
- Preserve the root development stack and `docker-compose.local-staging.yml` as distinct environments with distinct networks and persistent volumes.
- Keep production values in externally supplied environment files or a secret manager; never commit them.
- Do not modify the existing untracked Phase 6 plan/review files.
- The Laravel Reverb package and server config are absent. Do not change Composer manifests/lockfile or install it without separate explicit approval.

## Review Focus

1. `/api/v1/**` must win over the broader `/api/**` BFF route; test both route classes in each active Nginx config.
2. Token-bearing query strings must reach Laravel/Astro unchanged while access-log formats omit `$request`, `$request_uri`, `$args`, and `$http_referer`; test the config contract and use synthetic tokens only.
3. `/app/**` must carry WebSocket upgrade headers through TLS termination, fail closed when Reverb is absent, and never make normal HTTP/BFF availability depend on Reverb; test disabled-route behavior and keep live WSS pending.
4. Production Compose must not publish app/data/Realtime service ports and must use distinct persistent volumes plus required external env files; validate all Compose models without starting services.
5. Outbox backlog is expected while `REALTIME_ENABLED=false`; the status check must not mark disabled Reverb as a failed dependency, while enabled-but-unreachable Reverb remains unhealthy.

---

## File Map

- `nginx/config.test.mjs` — Node built-in regression tests for route precedence, optional WebSocket routing, and safe access-log variables.
- `nginx/default.conf` — local development HTTP routing; Laravel API vs. Astro BFF split and fail-closed Reverb path.
- `docker-compose.yml` — local development Astro service and matching health/dependency wiring.
- `nginx/production.conf` — production gateway routes, WebSocket proxy, and query-redacting log format.
- `nginx/production.Dockerfile` — reproducible gateway image containing the matching backend public assets and production Nginx config, avoiding production source bind mounts.
- `docker-compose.production.yml` — isolated production services, networks, volumes, health checks, private ports, and optional Reverb profile.
- `.dockerignore`, `backend/.dockerignore`, and `frontend/.dockerignore` — keep local env files, uploaded files, generated data, and installed packages out of production build contexts.
- `docker-context.test.mjs` — regression tests for build-context exclusions.
- `docker-compose.local-staging.yml` — add missing frontend/backend/Nginx health checks without changing loopback binding, TLS mounts, or named resources.
- `backend/app/Console/Commands/ShowRealtimeOutboxStatus.php` and `backend/tests/Feature/Realtime/RealtimeOutboxDeliveryTest.php` — disabled-transport health behavior.
- `README.md`, `docs/architecture.md`, `docs/local-setup.md`, `docs/deployment.md`, `docs/security.md`, and `docs/testing.md` — synchronize project status, topology, safe operations, validation, and manual gates.

## Task 1: Correct Local Development Proxy Topology

**Files:**
- Create: `nginx/config.test.mjs`
- Modify: `nginx/default.conf`
- Modify: `docker-compose.yml`
- Modify: `docs/architecture.md`
- Modify: `docs/local-setup.md`

**Interfaces:**
- Produces a root development `frontend` service reachable as `frontend:3000`.
- Astro container-side `API_BASE_URL` is `http://nginx/api/v1`.
- Nginx routes `/api/v1/**` to the Laravel front controller and `/api/**` to Astro; `/app/**` returns 503 while Reverb is absent.

- [x] **Step 1: Add failing Node tests** in `nginx/config.test.mjs`:
  - `test_dev_proxy_routes_laravel_api_before_astro_bff`: assert the explicit `/api/v1/` Laravel location, `/api/` Astro upstream, and absence of the old broad Laravel `/api` location.
  - Assert exact `/api/v1` redirects to `/api/v1/` rather than falling through to the Astro BFF.
  - `test_dev_realtime_route_fails_closed_without_reverb`: assert `/app/` returns 503 and does not proxy to an unavailable service.
  - `test_dev_access_log_format_omits_query_and_referer`: assert logging uses `$uri` and excludes `$request`, `$request_uri`, `$args`, and `$http_referer`.
- [x] **Step 2: Run the tests and verify the expected failures.**

Run: `node --test nginx/config.test.mjs`

Expected: FAIL because the development config still has broad `/api` routing and no explicit safe log format.

- [x] **Step 3: Implement the minimum route and frontend-service changes** in `nginx/default.conf` and `docker-compose.yml`. Use the existing Astro Dockerfile `dev` target; do not add packages or start the service.
- [x] **Step 4: Update local architecture/setup docs** to accurately list the Astro service and container-side API URL.
- [x] **Step 5: Run the tests and root Compose validation.**

Run: `node --test nginx/config.test.mjs`

Expected: PASS.

Run: `docker compose config --quiet`

Expected: exit 0; this must not start or recreate services.

## Task 2: Add Production Routing and Query-Safe Access Logs

**Files:**
- Create: `nginx/production.conf`
- Modify: `nginx/config.test.mjs`
- Modify: `docs/deployment.md`

**Interfaces:**
- Production Nginx routes `/api/v1/**` to Laravel, `/api/**` and normal pages to Astro, and `/app/**` to the private `reverb:8080` upstream.
- WebSocket proxy uses HTTP/1.1, `$http_upgrade`, `$connection_upgrade`, forwarded host/protocol, buffering disabled, and bounded connection/read/send timeouts.
- If Reverb is not resolvable/running, `/app/**` returns a fail-closed 503; normal app routes still start and work.
- Every repository-owned sensitive access log uses `$uri` and omits the request target, args, and Referer.

- [x] **Step 1: Add failing tests** to `nginx/config.test.mjs`:
  - `test_production_proxy_splits_api_bff_and_reverb_upstreams`.
  - `test_production_websocket_proxy_has_upgrade_headers_and_timeouts`.
  - `test_sensitive_access_logs_do_not_include_query_or_referer_variables`.
- [x] **Step 2: Run the tests and verify failure on the missing production config.**

Run: `node --test nginx/config.test.mjs`

Expected: FAIL because `nginx/production.conf` does not exist.

- [x] **Step 3: Create `nginx/production.conf`** with explicit route precedence, internal upstreams, dynamic DNS resolution for the optional Reverb upstream, safe access logging, and WebSocket handling. Do not add TLS certificate paths to the container gateway.
- [x] **Step 4: Add a host-ingress template** to `docs/deployment.md` showing HTTPS termination, host-only certificate placeholders, forwarded headers overwritten by the trusted ingress, `$connection_upgrade`, `/app/` WSS proxying, and token-safe logging. Do not provide production hostnames or certificate values.
- [x] **Step 5: Run route/log tests and Nginx syntax validation.**

Run: `node --test nginx/config.test.mjs`

Expected: PASS.

Run only if `docker image inspect nginx:1.27-alpine` succeeds: `docker run --pull=never --rm -v "$PWD/nginx/production.conf:/etc/nginx/conf.d/default.conf:ro" nginx:1.27-alpine nginx -t`

Expected: syntax is valid. If the image is absent, report the syntax check as blocked; do not pull/install it without approval.

## Task 3: Prepare Isolated Production Compose and Service Health

**Files:**
- Create: `docker-compose.production.yml`
- Create: `nginx/production.Dockerfile`
- Create: `.dockerignore`
- Create: `frontend/.dockerignore`
- Create: `docker-context.test.mjs`
- Modify: `backend/.dockerignore`
- Modify: `docker-compose.local-staging.yml`
- Modify: `docs/deployment.md`

**Interfaces:**
- Production services: `nginx`, `frontend`, `backend`, `postgres`, `redis`, `queue`, `scheduler`, `realtime-outbox-worker`, one-shot `migrate`, and a profile-gated `reverb` service.
- Production publishes only `127.0.0.1:8081:80`; database, Redis, PHP-FPM, Astro, and Reverb have no host ports.
- Use isolated `web`, `data` (`internal: true`), and `realtime` (`internal: true`) networks and distinctly named persistent volumes.
- Named-volume initialization must preserve image directory ownership; do not use `nocopy` on backend storage, PostgreSQL, or Redis data mounts.
- The Nginx image copies `backend/public` and `nginx/production.conf` from the same source revision; production Compose consumes required digest-pinned images and has no source bind mounts.
- The production frontend receives `API_BASE_URL=http://nginx/api/v1`; Reverb server credentials remain server-side.
- Reverb profile is configuration-only until the separately approved Composer dependency is installed. `REALTIME_ENABLED` defaults to `false`.
- Production backend starts PHP-FPM without automatically running migrations; migrations are a deliberate one-shot operation.

- [x] **Step 1: Add failing build-context tests** in `docker-context.test.mjs` for excluding `.env` files, installed dependencies, uploads/logs, and cached output from the corresponding production build contexts.
- [x] **Step 2: Run the tests and verify the expected failures.**

Run: `node --test docker-context.test.mjs`

Expected: FAIL because the root/frontend ignore files do not exist and the backend ignore file does not exclude secrets or local storage.

- [x] **Step 3: Add the minimal `.dockerignore` exclusions** for each build context, then verify the context tests pass.
- [x] **Step 4: Define production Compose services** with immutable production image targets, external required env files, no source bind mounts, no insecure password fallbacks, persistent data/storage, `restart: unless-stopped`, graceful stop periods, and health checks/dependency conditions. Keep Reverb isolated and non-published under the `realtime` profile.
- [x] **Step 5: Add health checks to local-staging frontend, backend, and Nginx** while preserving its existing loopback ports, TLS mount, network/volume names, and Reverb 503 behavior. Do not recreate the already running staging containers.
- [x] **Step 6: Document commands and environment ownership** for config validation, one-shot migration, normal service rollout, and Reverb-disabled operation.
- [x] **Step 7: Validate Compose files without starting any service.**

Run:
- `docker compose config --quiet`
- `docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" -f docker-compose.local-staging.yml config --quiet`
- `docker compose --env-file "$AMARMENU_PRODUCTION_VALIDATION_ENV" -f docker-compose.production.yml config --quiet`

Expected: each exits 0. Production validation uses temporary synthetic values and temporary empty external env-file fixtures only; never use production secrets. Do not run `up`, `down`, `restart`, or `recreate`.

Additionally inspect the rendered production JSON and assert that only Nginx publishes `127.0.0.1:8081`, no service has a bind mount, both data/realtime networks are internal, all images are digest-pinned, named persistent volumes are distinct, and `REALTIME_ENABLED` resolves to `false`.

**Reverb dependency gate:** Do not run `composer require`, Composer install/update, or change Composer manifests/lockfiles in this task without separate explicit approval. If that approval is not provided, leave the profile runtime unstarted and mark Reverb service startup, signed publish, and WSS tests blocked.

## Task 4: Make Outbox Health Respect Disabled Realtime

**Files:**
- Modify: `backend/tests/Feature/Realtime/RealtimeOutboxDeliveryTest.php`
- Modify: `backend/app/Console/Commands/ShowRealtimeOutboxStatus.php`

**Interfaces:**
- Status JSON adds `realtime_enabled` (boolean).
- With realtime disabled, an unreachable Reverb listener is informational and does not fail `--check`; pending outbox backlog is reported but does not indicate delivery failure solely because delivery is intentionally disabled.
- With realtime enabled, unreachable Reverb, dead letters, and pending age over 60 seconds remain unhealthy.

- [x] **Step 1: Add `test_status_check_passes_when_realtime_is_disabled_and_reverb_is_unreachable`**. Set realtime disabled, configure an unused local port, and assert `--check` exits 0, output reports disabled mode and unreachable Reverb, and the log contains no failure warning for disabled transport.
- [x] **Step 2: Run the focused test and verify the expected failure.**

Run: `docker compose run --rm --no-deps -e APP_ENV=testing -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= -e APP_MAINTENANCE_DRIVER=file -e BCRYPT_ROUNDS=4 -e BROADCAST_CONNECTION=null -e CACHE_STORE=array -e DB_CONNECTION=sqlite -e DB_DATABASE=:memory: -e DB_URL= -e LOG_CHANNEL=stderr -e MAIL_MAILER=array -e QUEUE_CONNECTION=sync -e SESSION_DRIVER=array -e PULSE_ENABLED=false -e TELESCOPE_ENABLED=false -e NIGHTWATCH_ENABLED=false backend php artisan test tests/Feature/Realtime/RealtimeOutboxDeliveryTest.php --filter=status_check_passes_when_realtime_is_disabled_and_reverb_is_unreachable`

Expected: FAIL because current health logic treats unreachable Reverb as unhealthy without checking the delivery flag.

- [x] **Step 3: Update the status command** to distinguish enabled from disabled transport, avoid unnecessary Reverb health failure/logging while disabled, and preserve the enabled-mode health criteria.
- [x] **Step 4: Run all outbox delivery tests** with the same test-only environment.

Expected: PASS, including existing enabled/unreachable and dead-letter cases.

## Task 5: Complete Operational and Security Documentation

**Files:**
- Modify: `README.md`
- Modify: `docs/deployment.md`
- Modify: `docs/security.md`
- Modify: `docs/architecture.md`
- Modify: `docs/testing.md`
- Modify: `docs/local-setup.md`

- [x] **Step 1: Document a safe PostgreSQL backup/restore procedure** that stores backups outside the repository, avoids printing secrets, and restores to an isolated scratch database before any production recovery.
- [x] **Step 2: Document migration and rollback**: run the one-shot migration only after a verified backup; roll back the application while retaining additive/outbox data; never use `migrate:fresh` or delete production volumes as a rollback.
- [x] **Step 3: Document deployment checks, service health, outbox growth/alerts, outage recovery, and a reversible proxy rollout**. Keep monitoring responsibilities distinct from health endpoints.
- [x] **Step 4: Document production-only acceptance gates**: identify real TLS/CDN ingress; verify HTTPS/WSS, origins, signed publish, browser cookie attributes, access-log redaction on every layer, active user-connection revocation, and restore drill. Keep all pending gates explicitly pending.
- [x] **Step 5: Document the dependency blocker and phase status**: Reverb package approval is required; Phase 7 remains unstarted and unscoped.
- [x] Update README status and local setup instructions to match the root Compose Astro service and gateway URL.

Expected: documentation agrees with the actual Compose/Nginx config and claims no unverified deployment behavior.

## Task 6: Final Local Verification

**Files:** all files listed in Tasks 1–5; no further scope expansion.

- [x] Run Nginx config regression tests: `node --test nginx/config.test.mjs`.
- [x] Run root, staging, and production Compose `config --quiet` checks; do not start or recreate services.
- [x] Run backend focused authorization/receipt/outbox tests, then the full backend suite using the explicit test-only SQLite environment in `docs/testing.md`.
- [x] Run frontend tests, `npm run lint`, `npx tsc --noEmit`, and `npm run build` from `frontend/`.
- [x] If PHP changes, run Pint against the changed PHP files in the backend container; do not use `--dirty` when Git metadata is unavailable in that container.
- [x] Run `git diff --check`; review `git status` and the complete diff, confirming existing untracked files are untouched and no env/secrets/generated files are added.
- [x] Report exact results. Public WSS, signed publish, browser login/cookie verification, production routing/logs, production TLS ownership, and production restore remain unverified and must not be marked passed.
- [x] Do not create a commit without explicit approval.

## Self-Review

- Route separation and token-log safety are covered by Nginx regression tests and syntax checks.
- Private service exposure, isolated volumes/networks, external configuration, and disabled Reverb are covered by Compose config validation and manual diff review.
- Disabled-mode health, enabled-mode Reverb reachability, outbox backlog, receipt headers, and tenant/channel permissions have focused existing or planned backend tests.
- Dependency installation, production contact, actual service lifecycle changes, schema changes, financial logic, and tenant authorization changes are explicitly outside this plan.
- Remaining gaps after local verification are deployment-only: actual ingress ownership/config, public TLS/WSS, signed publish with installed Reverb, authenticated browser cookie verification, live external log redaction, operational alert delivery, and production backup/restore drill.
