# Phase 6 Reverb/Outbox Plan Review

**Review date:** 2026-12-24
**Reviewed plan:** [2026-12-24-phase-6-reverb-outbox.md](../plans/2026-12-24-phase-6-reverb-outbox.md)
**Baseline:** Phase 5 implementation `1d509345d663feb4043cb5327b84c38a8e63341d`; audit metadata `85b4913878e2a959a8beff59ed9c19bb9afce5a0`

## Executive Summary

The revised plan addresses the requested transactional-delivery, tenant-security, polling-fallback, deployment, migration, and roadmap concerns. No Critical findings remain in the plan. There is one High residual operational/security risk: if Reverb or its outbox worker is unavailable, an already-open staff socket cannot be terminated until the durable revocation control event is delivered. The plan limits the exposure to generic event IDs, requires every data read to reauthorize through Laravel, and makes successful active-connection termination a release gate. WebSocket delivery must stay disabled if the installed Reverb version cannot prove that termination behavior.

The plan preserves the important availability boundary: database mutation plus outbox insert is atomic, while all queueing and broadcasting occur after commit. Reverb, socket, worker, and scheduler failures delay only realtime hints; REST/BFF mutations and polling remain the system of record.

## Findings by Severity

### Critical

**None remaining.** The plan prohibits financial actions from socket handlers, preserves Phase 1–5 ledgers and completion rules, and makes HTTP polling authoritative.

### High

#### H-1 — Active socket access can outlive a revoked membership during delivery outage

- **Risk:** Channel authorization happens when a socket subscribes. A membership or permission change cannot revoke an already-open connection if Reverb or the worker is down.
- **Plan references:** “Review Focus” item 4; Task 4, access-revocation control-record and outage-window bullets; Task 4 acceptance; Task 6 outage/revocation verification.
- **Repository context:** The existing staff auth/BFF path uses server-side `apiFetch` and Laravel membership/permission checks; see [RestaurantMemberController.php](../../../backend/app/Http/Controllers/Api/V1/RestaurantMemberController.php), [UserAdminController.php](../../../backend/app/Http/Controllers/Api/V1/Platform/UserAdminController.php), and [Permission.php](../../../backend/app/Support/Permissions/Permission.php).
- **Plan correction:** Make access-revocation records transactional and durable, control-only (never broadcast), and terminate all active sockets for the affected user through the supported Reverb user-connection API. While delivery is pending, expose only `{ event_id, schema_version }`; continue authorizing every REST/BFF read against current membership. Require an actual Reverb integration test proving termination and reauthorization. If unsupported, leave WebSocket disabled.
- **Disposition:** Mitigated with a documented residual revocation-lag window; must remain a release gate. Do not enable any channel carrying sensitive data.

#### H-2 — Realtime infrastructure could otherwise become a request-path dependency

- **Risk:** Synchronous broadcasts, an unavailable queue broker, or an after-commit callback could delay or lose business changes or notifications.
- **Plan references:** “Global Constraints”; “Durable event delivery”; Task 2 writer/transaction requirements; Task 3 dedicated database queue, lease recovery, and outage tests.
- **Plan correction:** Write the outbox row in the business transaction; do not dispatch jobs or contact Reverb in request handlers. A failed outbox insert aborts its transaction, but later queue/broadcast failures do not undo a committed business operation. Polling and persisted business state remain available.
- **Disposition:** Addressed in the revised plan. Task 3 must prove individual and combined worker/scheduler/Reverb outages against order, kitchen, payment/refund, and tracking flows.

#### H-3 — Existing proxy routes do not support the planned Astro BFF and Reverb paths

- **Risk:** The current broad `/api` Nginx location sends Astro BFF paths to Laravel; Compose has no frontend service. Channel auth, polling, and WebSocket traffic therefore cannot be assumed to reach their intended upstream.
- **Source references:** [nginx/default.conf](../../../nginx/default.conf), [docker-compose.yml](../../../docker-compose.yml), [frontend/Dockerfile](../../../frontend/Dockerfile), and [deployment.md](../../../docs/deployment.md).
- **Plan references:** “Current Repository State”; Task 1 route split, Astro service, WebSocket upgrade, and route smoke-test bullets; Task 6 deployment verification.
- **Plan correction:** Add an explicit Astro service and route `/api/v1/**` to Laravel, Astro BFF `/api/**` to Astro, and the WebSocket path to private Reverb. Test each route through the proxy. Keep Reverb’s listener unpublished and terminate WSS at the documented TLS ingress.
- **Disposition:** Addressed in the revised plan; proxy routing and signed WSS publish smoke tests are mandatory before enabling clients.

### Medium

#### M-1 — Existing customer tracking tokens are bearer credentials in URLs

- **Risk:** The existing 64-character tracking token is plaintext in the order record, has no expiry/revocation lifecycle, and appears in a query string that may reach logs/referrers.
- **Source references:** [PublicOrderController.php](../../../backend/app/Http/Controllers/Api/V1/PublicOrderController.php), [OrderResource.php](../../../backend/app/Http/Resources/OrderResource.php), and [tracking.ts](../../../frontend/src/pages/api/orders/tracking.ts).
- **Plan references:** “Current Repository State”; Task 4 customer-channel exclusion; Task 6 tracking/receipt response and log hardening.
- **Plan correction:** Do not add customer WebSocket authorization. Retain the existing token-protected polling flow, set `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, redact query strings from relevant access logs, and avoid logging tokens. Require a separate approved token-lifecycle design before customer sockets.
- **Disposition:** Explicitly contained, not eliminated. The legacy bearer-token limitation remains and must be reported.

#### M-2 — Event delivery is at-least-once, not exactly-once

- **Risk:** A worker can publish successfully and crash before recording success; a retry can deliver the same event again or events can arrive out of order.
- **Plan references:** “Event contract”; “Review Focus” items 2 and 5; Task 3 publish/lease/retry bullets; Task 5 deduplication and poll reconciliation.
- **Plan correction:** Preserve stable event UUIDs, bound event-ID deduplication, make handlers read-only poll nudges, coalesce concurrent polls, and reconcile after reconnect/visibility. Keep sound deduplication by order ID for the page lifetime. Never invoke a mutation or financial operation from an event callback.
- **Disposition:** Addressed; Task 5 must test duplicates, replay after the bounded cache, ordering, bursts, reconnect, and sound deduplication.

#### M-3 — Rollback could destroy durable event history or cascade-delete it

- **Risk:** Dropping the outbox after events exist would lose recovery/audit evidence; cascading on restaurant deletion would remove retained events.
- **Plan references:** Task 2 migration and `down()` requirements; Task 6 additive-schema rollback instructions.
- **Plan correction:** Use a restrictive restaurant foreign key. Permit rollback only when the outbox table is empty; fail closed when any retained event exists. Production rollback is application rollback with the additive table retained. Exercise empty rollback/reapply and refusal with pending, published, and failed rows on isolated PostgreSQL and SQLite databases.
- **Disposition:** Addressed; do not use production `migrate:rollback` as emergency rollback.

#### M-4 — Roadmap phase numbers conflict

- **Source references:** [AGENTS.md](../../../AGENTS.md), [development-roadmap.md](../../../docs/development-roadmap.md), and [2026-12-23-order-processing.md](../plans/2026-12-23-order-processing.md).
- **Plan references:** “Phase Sequence Resolution”; Task 6 roadmap correction.
- **Plan correction:** Per the user's explicit sequence, identify Reverb/outbox as Phase 6, retain SaaS Administration's existing status in a separately tracked unnumbered workstream, and leave Production Launch and Exceptions deferred/unsequenced. Do not start Phase 7.
- **Disposition:** Addressed in the revised plan.

#### M-5 — Pending outbox growth can consume database capacity during long outages

- **Risk:** Pending/failed events are intentionally retained and not pruned, so a prolonged disabled-delivery period can grow the outbox and queue backlog.
- **Plan references:** Task 1 delivery-disabled behavior; Task 3 status monitoring and new storage-headroom requirement; Task 6 operational controls.
- **Plan correction:** Estimate event growth for the longest supported outage, monitor database storage/headroom, alert before capacity is threatened, and document operator response. Never enforce a capacity limit by deleting pending events.
- **Disposition:** Addressed in the revised plan; capacity estimates and alerts remain deployment work.

### Low

#### L-1 — Outbox alerts require an actual deployed monitor

- **Risk:** A health command or log line does not itself notify an operator.
- **Plan references:** Task 3 status command/monitor requirements; Task 6 operational controls.
- **Plan correction:** Alert on pending age, dead-letter rows, and worker health/restarts; prove an alert reaches the configured operator channel. Do not claim alerting if no monitor is deployed. Keep `/up` independent of Reverb and queue health.
- **Disposition:** Addressed as a deployment acceptance requirement.

#### L-2 — Local and deployment port documentation differs

- **Source references:** [docker-compose.yml](../../../docker-compose.yml) publishes 8081, while [deployment.md](../../../docs/deployment.md) documents 8080.
- **Plan references:** Task 6 proxy verification and port reconciliation.
- **Disposition:** Reconcile and test during rollout; this does not change the Reverb architecture.

## Transactional Outbox Review

The revised design requires `RealtimeOutboxWriter::record(...)` to run on the same PostgreSQL connection and transaction as its business mutation and to reject calls outside that transaction. This ensures the business change and its outbox event commit or roll back together. It also keeps Reverb and queue operations out of the request transaction.

Dispatch uses a bounded `FOR UPDATE SKIP LOCKED` claim and a per-claim token/expiry. The transaction commits before the queue insert; if the dispatcher crashes or the insert fails, the lease expires and the scanner retries from the outbox. Workers verify/renew the lease before publishing. A handled broadcast failure updates delivery attempts and retry time; after ten delivery failures the event is retained as failed for alert/replay. A crash after broadcast can redeliver the same UUID, which is expected. The plan explicitly distinguishes publisher delivery attempts from Laravel queue attempts.

Required evidence is specified in Task 2 and Task 3: commit visibility using independent PostgreSQL connections, rollback atomicity, competing claimers, stale-lease recovery, failed queue insertion, worker crash after publish, retry/dead-letter boundaries, replay with the same event ID, and SQLite feature compatibility. The event wire contract contains only event ID and schema version; internal event data is not broadcast.

## Channel Authorization and Security Review

- Each private channel is bound to an exact restaurant UUID, active membership, and the page’s current `Permission::forRole()` requirement. Client role, tenant, and arbitrary channel values are not trusted.
- Channel and user authentication go through the Astro BFF and server-side Laravel authentication; browser code receives neither Sanctum tokens nor Reverb secrets.
- The plan requires same-origin validation, rate limiting, exact Reverb/ingress origin allowlists, private listener networking, and TLS/WSS at ingress.
- Membership change, suspension, or permission revocation creates a transactional non-broadcast control event. Active socket termination is tested against the actual Reverb service; a client-side resubscribe is not accepted as a substitute.
- Customer tracking tokens are not exposed to Reverb. Existing tracking remains polling-only with planned cache, referrer, and log protections.
- Event payloads omit tenant/order identifiers, status, amounts, customer data, notes, and authorization data. Polling/read endpoints reauthorize each request.

## Polling and Frontend Reliability Review

Polling remains active before any realtime import or connection attempt and remains the authoritative reconciliation path. Socket failures update only translated connection status. Events trigger a read-only `pollNow()`; they never apply domain state or invoke mutations. Periodic polling, single-flight behavior, visibility handling, exponential error backoff, reconnect refresh, bounded event dedupe, and unbounded page-lifetime order sound dedupe are all specified.

Required failure coverage includes missing Echo/Pusher imports, socket and poll failures independently, reconnect and missed-event recovery, out-of-order/replayed events, bursts during an in-flight request, hidden tabs, tenant switch, logout, and replay after dedupe limits.

## Deployment and Migration Review

The plan now explicitly accounts for Nginx’s existing upstream mismatch, the absent Astro Compose service, internal Reverb networking, WebSocket upgrade headers/timeouts, WSS ingress, service readiness/restarts, separate public and server Reverb settings, and a signed staging publish test. The dedicated database-queue worker is decoupled from the default Redis queue; Docker stop handling is retained as a fallback if a cache-backed restart signal is unavailable.

The migration is additive and portable where possible. PostgreSQL-specific claim semantics receive explicit concurrency tests; SQLite compatibility is tested separately. Outbox history is not cascade-deleted, and production application rollback retains the table and rows. These are plan requirements only and have not been executed.

## Updated Implementation Task Sequence and Acceptance Criteria

1. **Task 1 — Reverb transport/runtime.** Install only compatible dependencies after checking PHP/Laravel floors; configure private Reverb, explicit Astro/Laravel/WebSocket proxy routing, health/restart behavior, origins, and disabled-by-default delivery. **Accept:** Compose configs validate; Laravel/Astro and REST/BFF remain usable with Reverb off; route-specific tests pass; staging proves TLS/WSS, allowed origins, signed publish, and no public Reverb listener.
2. **Task 2 — Transactional outbox/producers.** Add the restrictive additive schema, typed writer, and event records inside existing business transactions. **Accept:** exactly one matching row per successful transition; no event after rollback; independent-connection commit visibility; rollback/reapply and retained-row refusal on PostgreSQL and SQLite; no changes to financial tables/rules.
3. **Task 3 — Dispatcher/worker/operations.** Add durable database queue dispatch, leases, bounded retries, dead-letter/replay, retention, health command, monitoring, and crash recovery. **Accept:** PostgreSQL claim races have one active lease; outages and crashes recover without losing events or blocking business APIs; retry and alert boundaries pass; `/up` stays independent.
4. **Task 4 — Tenant-safe channel/user authorization.** Add BFF-backed private channel auth and durable revocation control handling. **Accept:** role/tenant matrix denies unauthorized subscriptions; active connection termination and reauthorization pass against actual Reverb; no sensitive event data is available during a pending revocation; unsupported termination keeps sockets disabled.
5. **Task 5 — Staff realtime hints and polling.** Add client transport and page subscriptions while retaining the existing poller and tracking flow. **Accept:** all event callbacks are read-only; state converges through polling under loss/reordering/reconnect; duplicate events do not duplicate actions or sounds; English/Bangla strings and frontend checks pass.
6. **Task 6 — Deployment, docs, and resilience gate.** Document staged rollout, monitoring, security, tracking-token limitations, rollback, phase numbering, and operational runbooks. **Accept:** outage/recovery and proxy smoke checks pass; PostgreSQL/SQLite migration gates, backend Pest, frontend tests/lint/typecheck/build, Pint, and diff hygiene all pass. No Phase 7 work.

## Manual UI Verification Checklist

- With authenticated users, verify Kitchen receives a new-order hint and reconciles through polling; verify waiter serving updates and item-level partial serving; verify Cashier bill/payment and Owner dashboard refresh without event-carried financial data.
- Check that duplicate/replayed events do not duplicate alerts, sounds, or mutations; confirm sound fires only once for a newly observed order.
- Disable Reverb and stop the realtime worker/scheduler separately and together; confirm order placement, kitchen workflow, serving, payment/refund workflow, customer tracking, and staff polling continue.
- Restore services; confirm pending events drain and pages converge. Simulate reconnect, a hidden/visible tab, tenant switch, and logout.
- Test two restaurants and Owner/Manager/Kitchen/Waiter/Cashier roles. Revoke a membership while connected; verify termination after control-event delivery and denied reads/subscriptions after revocation.
- Verify tracking and receipt response headers and that tracking query strings/tokens do not appear in access or application logs.

**Browser limitation:** This plan-only review did not exercise an authenticated browser session. The checklist is a required implementation/staging verification gate; report the limitation if no suitable authenticated test environment is available then.

## Final Recommendation

**Recommendation: approve the revised plan for human review; do not treat this as approval to implement.** The plan gives a testable architecture and gates for the requested reliability and security properties. The active-socket revocation delay and legacy tracking-token lifecycle remain explicitly documented risks. Implementation must wait for the user's explicit approval.

## Scope Confirmation

No application code, dependencies, migrations, runtime configuration, or existing commits were changed. This work revised the Phase 6 plan and created this review report only. No Phase 6 implementation or Phase 7 work was started, and no commit was created.
