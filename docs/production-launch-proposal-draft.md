# Production Launch Proposal (Draft)

**Status:** Draft for review only. This is not authorization to deploy. Phase 7
Order Exceptions is complete and remains outside this operational launch
proposal.

## Scope and separation

Production Launch is a deferred, unsequenced release-readiness workstream, not
Phase 7. This proposal covers operational acceptance for a production release:
TLS ingress, backup/restore, monitoring, and load/tenant testing. Order
Exceptions and any future product features are out of scope.

The repository already contains [`docker-compose.production.yml`](../docker-compose.production.yml)
and [`nginx/production.Dockerfile`](../nginx/production.Dockerfile). They are
deployment configuration and an image recipe, not proof of a running
production environment. `laravel/reverb` is already in the backend Composer
dependencies; no package change is proposed. Keep `REALTIME_ENABLED=false`.

## Proposed acceptance gates

### 1. TLS ingress and conditional WSS

- Identify the actual production DNS, TLS termination point, certificate
  owner/renewal process, forwarded-header trust boundary, and firewall rules.
- Verify HTTPS health, application and BFF routing, secure/HttpOnly cookie
  attributes, redirects, and query-free access logging at every deployed proxy
  layer.
- Verify WSS routing, origin restrictions, signed publishing, cookie-based
  browser authorization, and active-connection revocation only if a separate
  realtime rollout is approved. These checks do not authorize enabling
  realtime; the switch remains false until its gates are separately accepted.
- Acceptance evidence: timestamped configuration review and synthetic browser
  checks with no real customer credentials or tracking tokens.

### 2. Backup and restore drill

- Define database and uploaded-file backup coverage, encryption, off-host
  retention, access controls, recovery objectives, and operator ownership.
- Verify a production-format backup, checksums, and `pg_restore --list`.
- Restore to an isolated scratch PostgreSQL instance and verify schema,
  representative records, and application-level consistency. Never use
  production volumes or overwrite production data for the drill.
- Acceptance evidence: recorded backup/restore duration, verification result,
  recovery objective comparison, and follow-up remediation.

### 3. Monitoring and alerting

- Define service-health, error-rate, latency, database capacity, queue/scheduler
  progress, storage, and backup-age signals with named owners.
- Route alerts to an actively monitored destination and perform a synthetic
  alert-delivery test.
- Acceptance evidence: dashboards, alert thresholds/runbooks, and confirmed
  delivery/acknowledgement. Local health endpoints alone do not satisfy this
  gate.

### 4. Load and tenant-isolation tests

- Agree on expected concurrency, request mix, duration, latency/error budgets,
  and safe test-data limits before running a load test.
- Use an isolated production-like environment and synthetic tenants. Include
  tenant-boundary assertions during list, detail, ordering, and operational
  requests; do not target production with load traffic.
- Record resource utilization, database/queue behavior, observed limits,
  failures, and remediation. No numeric capacity target is implied until
  stakeholders approve one.

### 5. Release and rollback evidence

- Review immutable image digests, external secret/configuration sources,
  migration/back-up ordering, health checks, and an application rollback that
  preserves persistent data.
- Run the release checklist only after the preceding gates are accepted and a
  separately approved deployment window exists.
- Record the exact revision, image digests, gate evidence, operator approval,
  and rollback decision.

## Explicitly not authorized by this draft

- Starting production or staging deployment services, changing DNS/firewall/
  certificates, or deploying any release.
- Enabling realtime or changing `REALTIME_ENABLED=false`.
- Installing or changing packages, adding product features, or assigning work
  to Phase 7.
- Running a production load test, backup, restore, or migration.

Each gate requires a separate review of its environment, owners, and evidence
before execution.
