# AmarMenu Local Production Readiness Design

## Intent

Prepare repository-owned deployment configuration and operational guidance that
can be validated locally without connecting to or changing a production server.
The immediate purpose is to close the known proxy, access-log, service-health,
and deployment-documentation gaps while preserving the existing local
development and isolated WSL staging workflows.

## Goals

- Route Laravel `/api/v1/**`, Astro BFF `/api/**`, and optional Reverb `/app/**`
  to distinct internal services.
- Exclude query strings and Referer values from sensitive access logs at every
  repository-owned Nginx layer.
- Keep database, Redis, PHP-FPM, Astro, and Reverb off public host ports in the
  production topology; publish only a loopback-bound Nginx gateway for the
  documented host TLS ingress.
- Add service health/restart policy and persistent storage where appropriate.
- Document backup/restore, migration, rollout, rollback, monitoring, and
  production-only acceptance gates.
- Keep `REALTIME_ENABLED=false` by default and do not claim local validation
  proves public WSS.

## Non-goals and Anti-goals

- No production SSH, provider access, deployment, firewall/DNS/certificate
  changes, or live acceptance tests.
- No production credentials, real customer data, dependency installation, Git
  commit, or service restart/recreation.
- No financial workflow, database schema, payment/refund, or tenant
  authorization changes.
- Do not remove tracking tokens from customer URLs: they are required by the
  existing tracking/receipt contract. Protect them by excluding query values
  from logs and preserving `no-store`/`no-referrer`.
- Do not enable Reverb or represent a private local proxy route as verified
  public WSS.

## Constraints

- Preserve the root development stack and `docker-compose.local-staging.yml` as
  distinct environments with distinct networks and persistent volumes.
- Keep all production values in externally supplied environment files or a
  secret manager; never put real credentials in the repository.
- Do not modify the existing untracked Phase 6 plan/review files.
- `laravel/reverb` is already present in the backend Composer dependencies and
  the production Compose file has an optional Reverb service. This design does
  not add or update packages; production realtime remains disabled pending its
  separate deployment gates.
- Repository documentation describes a host-level HTTPS ingress in front of a
  container HTTP gateway. This is a local design assumption only; production
  topology must be confirmed before deployment.

## Approaches

1. **Production-only Compose and Nginx configuration (chosen).** Add an
   independent production Compose file and gateway configuration; retain the
   development and local-staging boundaries. This avoids changing local
   service semantics and permits config-only validation without starting
   production services.
2. **Make the root Compose file production-first and move development to an
   override.** This reduces duplicated service definitions but changes the
   established default local workflow and increases regression risk.
3. **Reuse local staging as production.** Rejected: it runs Astro's development
   server, binds only to localhost, uses a local certificate, and deliberately
   returns 503 for `/app/`.

## Proposed Design

- Correct the root development proxy's API split and declare the Astro
  development service it currently lacks. Keep `/app/` fail-closed in
  development when Reverb is absent.
- Add production-specific Compose and Nginx files. The Compose topology uses
  immutable application images, external environment files, private app/data
  networks, named persistent volumes, service health checks and restart
  policies. It binds only the Nginx gateway to loopback; the host TLS ingress
  remains responsible for HTTPS/WSS termination and must overwrite forwarded
  protocol headers. `docs/deployment.md` will include a host-ingress
  configuration template with placeholders, not actual host/certificate values.
- The production Nginx configuration routes `/api/v1/**` to Laravel,
  `/api/**` and normal pages to Astro, and `/app/**` to a private Reverb
  upstream using HTTP/1.1 upgrade headers and bounded WebSocket timeouts. Its
  access-log format uses method, `$uri`, status, and byte count only; it omits
  `$request`, `$request_uri`, `$args`, and `$http_referer`. If the optional
  Reverb service is absent, `/app/` fails closed rather than preventing
  application startup.
- Keep local staging's TLS files, loopback ports, and isolated volumes
  unchanged. Add health checks only where they can be validated without
  restarting its currently running services.
- Reverb's production service/runtime activation remains gated on its separate
  deployment acceptance checks. Do not add dependencies, enable realtime, or
  attempt public WSS verification as part of this local configuration design.
- Extend the existing deployment and security/testing documentation rather
  than changing API contracts. Make the outbox status check distinguish an
  intentionally disabled transport from an enabled-but-unreachable Reverb
  service, with focused tests.

## Validation and Acceptance

- Validate all affected Compose files with `docker compose config --quiet`.
- Validate Nginx syntax using a disposable configuration-test invocation; do
  not reload or recreate existing services.
- Add focused checks for route precedence, WebSocket upgrade directives, safe
  access-log variables, disabled-Reverb health behavior, and token response
  headers/logging protections.
- Run backend focused and full tests, frontend tests/lint/typecheck/build, Pint
  for PHP changes, and `git diff --check`.
- Local WSS, browser-cookie, signed-publish, host TLS ingress, external
  access-log redaction, and production restore/deployment drills remain
  explicitly pending until their separate prerequisites are met.
