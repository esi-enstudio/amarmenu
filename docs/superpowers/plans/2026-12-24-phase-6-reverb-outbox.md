# AmarMenu Order Processing — Phase 6 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Each task is independently gated; do not begin a later task if its tests fail.

**Goal:** Add optional Reverb/WebSocket notifications for authenticated restaurant staff workflow dashboards, backed by a durable PostgreSQL outbox, without making ordering, kitchen work, payments, or customer tracking depend on WebSocket or queue availability.

**Architecture:** Laravel remains the authority for workflow state, tenant access, and all mutations. Each eligible domain transaction writes a minimal, versioned outbox event in the same PostgreSQL transaction; a separate database-queue worker publishes it to Reverb after commit. Staff WebSocket messages are generic invalidation hints only: clients deduplicate by event ID and use the existing Astro BFF and bounded poller to read authoritative state. Customer tracking remains polling-only in this phase because the existing bearer token has no expiry or revocation lifecycle.

**Tech Stack:** Laravel 13.17 / PHP 8.3+, PostgreSQL, Laravel Reverb, Laravel Echo, Pusher protocol client, Astro 7 SSR, TypeScript, Docker Compose, Nginx.

**Spec:** `docs/superpowers/plans/2026-12-23-order-processing.md` (Task 6), accepted Phase 5 implementation `1d509345d663feb4043cb5327b84c38a8e63341d`, and the Phase 5 audit report.

## Global Constraints

- **WebSocket must never become a single point of failure.**
- **Existing polling must remain available as a fallback.**
- **Order creation, kitchen workflow, payment processing, and customer tracking must continue working if Reverb or the queue is unavailable.**
- **Events must not be published before their database transaction commits.**
- **Outbox events must survive application crashes and worker restarts.**
- **Duplicate delivery must not cause duplicate UI actions or financial operations.**
- **All channel authorization must enforce restaurant-level tenant isolation.**
- **Do not weaken or bypass existing Phase 1–5 financial integrity rules.**
- A Reverb, queue, or client-script failure must not prevent the polling script from starting or delay a business mutation.
- The outbox insert is part of the business database transaction: if PostgreSQL cannot persist the outbox row, that transaction must not commit. This intentional database failure is distinct from a later queue or broadcast failure, which must never roll back a committed business operation.
- Laravel remains the sole authority for business state, money, tenant context, and authorization. The browser submits mutations only through Astro BFF routes.
- Never expose Sanctum tokens, Reverb app secrets, tracking tokens in WebSocket URLs or messages, payment details, customer phone numbers, or order notes in event payloads.
- WebSocket messages carry only generic invalidation hints. Staff data is refreshed through the existing, authorized BFF/API paths; customer tracking continues through its token-protected poll endpoint.
- Use at-least-once delivery with stable event IDs. Do not promise exactly-once network delivery.
- Keep the Phase 5 financial ledger, receipts, sale recognitions, allocations, refund rules, and completion gates unchanged.
- Do not implement Phase 7 or subscription-billing changes.

## Current Repository State

- Baseline is clean at audit metadata commit `85b4913878e2a959a8beff59ed9c19bb9afce5a0`; its parent implementation commit is `1d509345d663feb4043cb5327b84c38a8e63341d`.
- Laravel already has database queue tables (`jobs`, `job_batches`, `failed_jobs`) and supports a database queue connection. The sample environment defaults to Redis; Compose currently has a general queue worker (`--tries=3 --timeout=90`) and a `schedule:work` service.
- No Reverb, Laravel Echo, Pusher client, application broadcast configuration, private-channel registration, realtime outbox, or application `ShouldBroadcast` event was found. `OrderPlaced` is a synchronous database notification written during order placement; it is not a WebSocket event.
- Staff workflow pages use `WorkflowLiveUpdates.astro` and `/api/dashboard/workflow-updates`. `workflow-polling.ts` currently polls every 5 seconds, caps error backoff at 30 seconds, shares one in-flight request, pauses while hidden, resumes on visibility, and has bounded alert deduplication. The poll BFF uses server-side `apiFetch` and returns `Cache-Control: no-store`.
- Customer tracking is token-protected through `/api/orders/tracking` and the existing public tracking endpoint. The 64-character tracking token is currently stored as plaintext on `orders`, has no expiry/revocation field, and is used in a query string. Do not extend this long-lived bearer credential to a new WebSocket channel in Phase 6.
- Staff API calls use `apiFetch`, which reads `amarmenu_auth` server-side and adds the Sanctum bearer header. Existing tenant middleware resolves active membership; current permissions include `ORDERS_VIEW_KITCHEN`, `ORDERS_SERVE`, `BILLS_VIEW`, `TABLES_VIEW`, and `REPORTS_VIEW`.
- Relevant transactional producers are `PublicOrderController`, `OrderWorkflowService`, `TableBillService`, `CounterPaymentService`, and `RefundWorkflowService`. The notification poller must be updated through these existing business paths, not model observers or controller-side post-commit best-effort broadcasts.
- `nginx/default.conf` currently sends every `/api` request to Laravel and all other paths to Astro on `host.docker.internal:3000`. Astro BFF routes such as `/api/dashboard/workflow-updates` and `/api/orders/tracking` are therefore intercepted if requested through this Nginx proxy. In addition, `docker-compose.yml` has no frontend service even though `frontend/Dockerfile` has dev/prod targets. Reverb auth and polling require an explicit route split and a defined Astro runtime/upstream before rollout.
- The current Nginx container listens on HTTP port 80 (published as 8081 by Compose); production TLS is described as an external/host Nginx layer in `docs/deployment.md`. The Reverb service must remain private; production WSS must terminate TLS at the explicitly documented ingress.

## Design Decisions and Alternatives

### Durable event delivery

1. **Direct `ShouldBroadcast` / `afterCommit` events:** simple and Laravel-idiomatic, but a crash between the domain commit and queue insertion can lose a notification. A Redis queue failure can also leak into the request path. Rejected for the mandatory durability and availability requirements.
2. **Transactional outbox plus a dedicated database-queue publisher:** the domain transaction writes an outbox row; an independent dispatcher queues it using the database queue; a worker publishes synchronously to Reverb and marks success only after Reverb accepts the event. Chosen: domain actions have no broker/WebSocket dependency, committed rows survive restarts, and duplicate delivery is safely handled using a stable event ID.
3. **PostgreSQL CDC/WAL streaming:** avoids explicit writes in Laravel services but adds a separate CDC stack, operational state, and more difficult local/test operation. Rejected as disproportionate for the current deployment.

### Browser transport

Use a same-origin Nginx WebSocket proxy to the internal Reverb service and route channel authorization through Astro BFF to Laravel. A separate public Reverb origin is simpler to scale independently but adds CORS/origin and cookie complexity. The selected transport is a deliberately narrow exception to the repository’s “browser talks only to Astro” rule: the socket carries only server-originated generic invalidation events; all channel authorization and business data still pass through Astro. Nginx must route `/api/v1/**` to Laravel, Astro `/api/**` BFF routes to Astro, and the Reverb WebSocket path to Reverb. Customer tracking does not subscribe to a WebSocket in this phase.

### Event contract

The outbox stores a versioned internal envelope:

```text
event_id, event_type, schema_version, restaurant_id,
aggregate_type, aggregate_id, occurred_at
```

Payloads are minimal and event-type allowlisted. They contain no money, customer PII, order note, or authorization data. The publisher sends staff clients only `{ event_id, schema_version }` on a permission-specific channel; domain IDs, restaurant IDs, status, amounts, and free-text payloads are never broadcast. The channel context determines which existing poller to nudge. The poll result—not event order or payload—is authoritative.

Planned event types include `order.placed`, `order.confirmed`, `order.rejected`, `kitchen.task.updated`, `order.item.served`, `order.completed`, `table.status.updated`, `table_bill.created`, `table_bill.orders_added`, `bill.payment.recorded`, `bill.payment.adjusted`, and `bill.refund.updated`.

Staff channels are private and permission-scoped, for example:

- `restaurants.{restaurantId}.kitchen` — `ORDERS_VIEW_KITCHEN`
- `restaurants.{restaurantId}.serving` — `ORDERS_SERVE`
- `restaurants.{restaurantId}.bills` — `BILLS_VIEW`
- `restaurants.{restaurantId}.tables` — `TABLES_VIEW`
- `restaurants.{restaurantId}.orders` — `ORDERS_VIEW`

The channel callback re-resolves the restaurant and active membership and checks the existing permission helper. Client-supplied roles and tenant claims are never trusted. Customer tracking remains token-protected polling-only. Phase 6 does not create guest channel authorization, pass tracking tokens through BFF POST bodies for socket auth, or expose tracking tokens to Reverb.

## Phase Sequence Resolution

The accepted user-directed sequence for this order-processing roadmap is: Phases 1–5 accepted; **Phase 6 is Reverb/outbox delivery**. The repository currently labels SaaS Administration as Phase 6, Production Launch as Phase 7, and the approved order-processing plan labels Exceptions as Phase 7. Task 6 must reconcile `AGENTS.md`, the development roadmap, and the order-processing plan: retain SaaS Administration’s existing implementation/status as a separate, unnumbered workstream; identify Reverb/outbox as Phase 6; mark Production Launch and Exceptions as deferred/unsequenced; do not assign either to Phase 7. Phase 7 remains unstarted and outside this plan.

## Review Focus

1. **Reverb or queue stopped during order placement/payment:** the mutation commits once, the poll endpoint reflects it, and its outbox row remains pending. Covered in Tasks 2, 3, and 6.
2. **Worker dies after publish but before marking published:** retry emits the same `event_id`; the client refreshes once and performs no mutation or duplicate sound. Covered in Tasks 3 and 5.
3. **Publisher races an uncommitted domain transaction:** no event is visible or sent until commit; rollback leaves neither mutation nor outbox row. Covered in Task 2 with independent PostgreSQL connections.
4. **Wrong-tenant, wrong-role, suspended-member, or revoked staff connection:** new channel authorization fails; an already authenticated Reverb user connection is terminated from a durable access-revocation event. Covered in Task 4.
5. **Out-of-order, replayed, or burst events while a poll is active or a tab is hidden:** state never regresses, concurrent polls are coalesced, fallback resumes on visibility/reconnect, and sound plays at most once per new order. Covered in Task 5.

---

## Task 1: Add Reverb Transport and Runtime Configuration

**Files:**

- Create: `backend/config/broadcasting.php`
- Create: `backend/config/reverb.php`
- Modify: `backend/composer.json`, `backend/composer.lock`
- Modify: `frontend/package.json`, `frontend/package-lock.json`
- Modify: `frontend/.env.example`
- Modify: `backend/bootstrap/app.php`, `backend/.env.example`
- Modify: `docker-compose.yml`, `nginx/default.conf`
- Create: `docker-compose.prod.yml`
- Test: `backend/tests/Feature/Realtime/BroadcastTransportTest.php`
- Test: Docker Compose configuration and a staging-only WSS plus signed server-publish smoke test

**Interfaces:**

- Consumes: current PHP/Laravel/Astro versions and existing `queue`, `scheduler`, `nginx`, and `postgres` services.
- Produces: a disabled-by-default, configurable Reverb transport; a defined Astro frontend service for local/production Compose; browser-safe public host/port/scheme/app key only; and an internal-only Reverb service reachable through the same-origin WebSocket proxy.

- [ ] Verify supported Reverb, Echo, and Pusher client versions against the installed Laravel 13/PHP floor; add only `laravel/reverb`, `laravel-echo`, and `pusher-js` if required. Pin resolved versions in lockfiles; do not place the Reverb secret in frontend/public configuration.
- [ ] Configure distinct Reverb addresses: `REVERB_SERVER_HOST/PORT` for the service listener, `REVERB_HOST/PORT/SCHEME` for Laravel’s internal publisher connection, and `REVERB_APP_ID/KEY/SECRET`. Set the exact origin list in `config/reverb.php` `apps[*].allowed_origins` using the installed Reverb config’s supported environment mapping. Expose only `PUBLIC_REVERB_HOST/PORT/SCHEME` and `PUBLIC_REVERB_APP_KEY` to Astro/browser code. Never use `*` origins in production.
- [ ] Define `REALTIME_ENABLED` as a delivery/client flag only: after the additive migration is installed, business transactions continue writing outbox rows when realtime delivery is disabled; the dispatcher and client do not publish/subscribe until enabled. Document backlog behavior while disabled.
- [ ] Configure Reverb as an internal Compose service with TCP/process health checking, `restart: unless-stopped`, and a graceful stop period. Do not publish its listener port directly to the public host.
- [ ] Add an Astro frontend service using the existing `frontend/Dockerfile` dev target in local Compose and prod target in `docker-compose.prod.yml`; remove the implicit `host.docker.internal:3000` production dependency. Set container-side `API_BASE_URL` to the Nginx `/api/v1` route, and keep direct-host development configuration separate.
- [ ] Give the Astro service a bounded HTTP readiness check and restart policy; make Nginx depend on the healthy frontend/backend services without creating a dependency cycle.
- [ ] Route paths explicitly in Nginx: `/app/` (or the selected Reverb path) to Reverb; `/api/v1/` to Laravel; Astro BFF `/api/` routes such as `/api/dashboard/**`, `/api/orders/**`, and `/api/realtime/**` to Astro; other frontend paths to Astro. Preserve query strings and forwarded host/protocol. Add route-specific tests proving these paths reach the intended upstream.
- [ ] Add an Nginx WebSocket `map` for `$http_upgrade` / `$connection_upgrade`, `proxy_http_version 1.1`, `Upgrade`, `Connection`, forwarded host/protocol, and a documented read timeout. Keep the Reverb upstream private and verify production TLS terminates at the documented ingress, with browser connections using WSS.
- [ ] Configure exact allowed origins on both Reverb and the deployed ingress. Add no-store / no-referrer response policy for customer tracking pages and ensure tracking query strings are redacted from access logs; never log channel-auth or user-auth request bodies.
- [ ] Add Reverb TCP/readiness and worker process/backlog health checks. Use Compose restart policies and graceful `php artisan reverb:restart` / `php artisan queue:restart` during deploy, with Docker SIGTERM/`stop_grace_period` fallback if the cache-backed restart signal is unavailable; worker health must combine process liveness with pending-age monitoring rather than merely checking that a container exists.
- [ ] Add a transport configuration test proving the broadcast connection can be disabled and missing Reverb settings do not break application boot.
- [ ] Run: `docker compose config` and production-override config; backend focused configuration test; frontend lint/build; proxy routing smoke tests for `/api/v1/health`, `/api/dashboard/workflow-updates`, `/api/orders/tracking`, and the Reverb WebSocket path.
- [ ] Acceptance: with Reverb absent or disabled, Laravel starts, Astro starts, and ordinary REST/BFF routes are unaffected. TLS/WSS and allowed-origin behavior are proven at the deployment ingress, and a signed server-publish smoke event is received; the Reverb listener is not publicly reachable.

## Task 2: Create the Transactional Outbox and Domain Event Producers

**Files:**

- Create: `backend/database/migrations/<execution_timestamp>_create_realtime_outbox_events_table.php`
- Create: `backend/app/Models/RealtimeOutboxEvent.php`
- Create: `backend/app/Enums/RealtimeEventType.php`
- Create: `backend/app/Support/Realtime/RealtimeOutboxWriter.php`
- Modify: `backend/app/Http/Controllers/Api/V1/PublicOrderController.php`
- Modify: `backend/app/Support/Orders/OrderWorkflowService.php`
- Modify: `backend/app/Support/Orders/TableBillService.php`
- Modify: `backend/app/Support/Orders/CounterPaymentService.php`
- Modify: `backend/app/Support/Orders/RefundWorkflowService.php`
- Test: `backend/tests/Feature/Realtime/RealtimeOutboxProducerTest.php`
- Test: `backend/tests/Feature/Realtime/RealtimeOutboxMigrationTest.php`

**Interfaces:**

- Consumes: domain transactions, existing status/audit/payment/refund source records, and the event catalog above.
- Produces: `RealtimeOutboxWriter::record(Restaurant $restaurant, RealtimeEventType $type, string $sourceReference, string $aggregateType, string $aggregateId, array $payload = []): RealtimeOutboxEvent`. It must use the same PostgreSQL connection/transaction as the business write, reject calls outside that transaction, and validate event-specific payload keys.

- [ ] Write tests for order placement, kitchen transitions, partial serving, completion, bill create/append, payment, adjustment, refund-request transitions, and table-status transitions. Assert outbox rows are in the same tenant and transaction as the resulting domain state.
- [ ] Add the additive outbox table with UUID primary/event ID, tenant ID, event type, schema version, aggregate type/id, unique source reference, minimal JSON payload, created/available timestamps, delivery attempt count, lease token/expiry, published/failed timestamps, and bounded last-error text. Add a composite index matching the due-pending scan (`published_at`, `failed_at`, `available_at`, `lease_expires_at`) and a tenant/age index; verify the PostgreSQL query plan at representative row counts. Use portable Laravel schema operations for SQLite compatibility.
- [ ] Use an explicit, namespaced source reference per committed domain transition (status-history/audit/source-record IDs where available). On a unique-key race, accept an existing event only if its type, aggregate, and payload match; surface mismatches instead of silently overwriting.
- [ ] Call the writer only after the domain operation has passed validation and changed state, but before its existing transaction commits. Do not broadcast, dispatch a queue job, or call Reverb in the request transaction.
- [ ] Leave the existing financial ledger, receipt, allocation, and refund tables and their constraints unchanged. Never use an outbox event to perform or repeat a financial operation.
- [ ] Add rollback protection: `down()` may drop an empty outbox table but must refuse to drop any pending, failed, or retained event record. Test on PostgreSQL and SQLite. Use `restrictOnDelete()` for the restaurant FK—never cascade-delete events. A restaurant with retained events may be deleted only after published-event retention expires and pending/failed events are resolved; no ledger/history FK behavior changes.
- [ ] Test rollback atomicity, idempotent order/payment replay, unique source references, malformed payload rejection, and no outbox row when the domain transaction rolls back.
- [ ] Test commit visibility using two independent PostgreSQL connections: the worker-side connection must not read an event until the producer commits.
- [ ] Run: focused outbox and source-domain tests on SQLite; PostgreSQL transaction-visibility and source-reference-race tests; fresh migration and empty-table rollback/reapply on isolated databases.
- [ ] Acceptance: each listed state transition writes exactly one outbox row; no row exists for a failed/rolled-back mutation; Reverb/queue outages do not affect the transaction; the wire payload contains no customer PII, payment amounts, refund amounts, status values, or free-form notes.

## Task 3: Add Durable Dispatch, Retry, Recovery, and Monitoring

**Files:**

- Create: `backend/app/Jobs/PublishRealtimeOutboxEvent.php`
- Create: `backend/app/Support/Realtime/RealtimeOutboxPublisher.php`
- Create: `backend/app/Console/Commands/DispatchRealtimeOutbox.php`
- Create: `backend/app/Console/Commands/ShowRealtimeOutboxStatus.php`
- Create: `backend/app/Console/Commands/RetryRealtimeOutboxEvent.php`
- Create: `backend/app/Console/Commands/PruneRealtimeOutbox.php`
- Modify: `backend/routes/console.php`
- Modify: `docker-compose.yml`
- Modify: `backend/config/queue.php` only if a named database queue connection is needed
- Test: `backend/tests/Feature/Realtime/RealtimeOutboxDeliveryTest.php`
- Test: `backend/tests/Feature/Realtime/RealtimeOutboxConcurrencyTest.php`
- Test: `backend/tests/Feature/Realtime/RealtimeOutboxRetentionTest.php`

**Interfaces:**

- Consumes: committed `RealtimeOutboxEvent` rows and Reverb’s configured Pusher-compatible broadcaster.
- Produces: scheduled `realtime:outbox:dispatch`, database-queue job processing on the dedicated `realtime-outbox` queue, `realtime:outbox:status`, and operator-only CLI retry by event UUID.

- [ ] Write failure tests proving a Reverb connection error leaves the outbox row durable and retryable, and retry success marks only that event published.
- [ ] Add a scheduled scanner (10-second cadence) that reads only committed due events and sends jobs to an explicit Laravel **database** queue connection on the same PostgreSQL database. Do not enqueue or broadcast from order/payment HTTP requests. Redis is not a dependency for realtime publishing.
- [ ] Set `DB_QUEUE_CONNECTION=pgsql` and `DB_QUEUE_RETRY_AFTER=120`; jobs explicitly use `onConnection('database')->onQueue('realtime-outbox')`, independent of the default `QUEUE_CONNECTION=redis`. Queue job payloads contain only outbox event ID and lease token.
- [ ] Add a dedicated Compose worker using `php artisan queue:work database --queue=realtime-outbox`; keep the existing general queue worker unchanged. A missing/stopped worker must only delay delivery.
- [ ] Claim a bounded batch in a short PostgreSQL transaction using `FOR UPDATE SKIP LOCKED`; set a random per-claim `lease_token` and `lease_expires_at`, then commit before queue insertion. Enqueue jobs after commit with `(event_id, lease_token)`. If the dispatcher dies or the queue insert fails in this gap, leave/release the lease and let the scanner retry; the outbox row is the durable source of truth. Do not hold row locks across queue or network calls.
- [ ] Configure the dedicated database queue with `retry_after=120s`, worker `--timeout=90`, and an initial claim lease of at least 240 seconds. A worker must verify the claim token, extend/renew its lease before publish, and no-op if the event is already published/failed or its claim token is stale. Expired leases make rows eligible for a new dispatch.
- [ ] Publish synchronously from the job using the configured Reverb broadcaster, then mark `published_at` only after successful acceptance. The wire message carries a stable UUID `event_id` and schema version only. A process death after publish but before marking may redeliver the same ID; this is expected and must not trigger a business mutation.
- [ ] Map each broadcast event type to one or more permission-scoped staff audiences on the server. Publish the same generic wire envelope only; never include the outbox's restaurant ID, aggregate ID, event type, or payload in client-visible data. Mark `staff.access_revoked` as a control-only event that is never broadcast.
- [ ] On a handled Reverb publish exception, increment the outbox delivery-attempt count, set `available_at` using exponential backoff plus jitter (starting at 2 seconds, capped at 5 minutes), and clear the lease; after 10 publish attempts mark the row failed, retain it, log a structured error without credentials/payload secrets, and alert. Acknowledge this queue job after persisting the retry state; do not rely on Laravel queue retry counts for delivery policy. A process crash or failure to persist the result is recovered by lease expiry. `realtime:outbox:retry {event-id}` requeues a failed row without replacing its event ID.
- [ ] Distinguish delivery attempts from Laravel queue attempts. Recovered/expired jobs keep the same event ID; after 10 publisher failures, dead-letter the outbox row. A CLI replay clears the failed state and schedules the same event again while retaining attempt/error history. Do not delete rows on dispatch, queue reservation, or publish failure.
- [ ] Retain successfully published rows for 30 days. Add a daily bounded prune command that deletes only published rows older than 30 days; pending, leased, and failed rows are never pruned automatically. Test the retention boundary and ensure a stale queue job for a pruned event safely no-ops.
- [ ] Expired leases, failed queue insertion, missing queue jobs, and worker crashes must all be recoverable by the scheduled scanner. Queue and Reverb failures affect only delivery; business request handlers never dispatch jobs or contact Reverb.
- [ ] Add `realtime:outbox:status --json --check` reporting pending/leased/failed counts, oldest pending age, last successful publish, and Reverb TCP reachability without exposing payloads or IDs. `--check` exits non-zero if oldest pending exceeds 60 seconds, any event is dead-lettered, or Reverb is unreachable. Emit structured warning/error logs; configure the deployed monitor to poll the command and alert on non-zero exit plus worker health/restart count. The deployment gate must prove an alert reaches the configured operator channel; do not claim automatic alerting if no monitor is configured. Keep `/up` independent of Reverb/queue health.
- [ ] Estimate event growth for the longest supported delivery outage and alert on PostgreSQL disk/headroom as well as outbox age/count. Never cap by dropping pending events; document operator actions if the projected backlog approaches the available storage budget.
- [ ] Give the dedicated worker a Compose restart policy and graceful stop/restart behavior. On deploy issue Laravel's queue restart signal when its cache backend is available; retain Docker SIGTERM/`stop_grace_period` as the broker-independent fallback, and verify stale leases recover after forced container termination.
- [ ] Test two PostgreSQL workers racing to claim the same event, lease recovery after simulated worker death, Reverb unavailable/recovery, delivery-attempt backoff and the 10-attempt dead-letter boundary, failed-event replay, and duplicate publish with the same event ID.
- [ ] Test `realtime:outbox:status --json --check` exit status at the 60-second pending boundary, with dead-lettered rows, and with Reverb unreachable; assert output/logs contain no event payload or credentials.
- [ ] Run: PostgreSQL concurrency tests with `AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS=true`; SQLite unit/feature tests; stop the general queue worker, realtime worker, scheduler, and Reverb independently and together while exercising order/payment/kitchen APIs and polling. Keep Redis cache available; separately simulate queue-backend rejection with `CACHE_STORE=array` so a cache outage is not confused with a queue outage. Run worker restart/lease smoke tests.
- [ ] Acceptance: order, kitchen, payment, refund, and tracking API behavior is unchanged when Reverb/WebSocket/realtime worker/scheduler are unavailable; committed outbox rows remain pending/published/failed and inspectable; no failure path silently deletes or marks an unacknowledged event delivered.

## Task 4: Add Tenant-Safe Private Channel Authorization Through the BFF

**Files:**

- Create: `backend/routes/channels.php`
- Create: `backend/app/Http/Controllers/Api/V1/RealtimeUserAuthController.php`
- Create: `backend/app/Support/Realtime/RealtimeAccessRevoker.php`
- Create: `frontend/src/pages/api/realtime/auth.ts`
- Create: `frontend/src/pages/api/realtime/user-auth.ts`
- Modify: `backend/bootstrap/app.php`
- Modify: `backend/routes/api_v1.php`
- Modify: `backend/config/broadcasting.php`
- Modify: `backend/app/Http/Controllers/Api/V1/RestaurantMemberController.php`
- Modify: `backend/app/Http/Controllers/Api/V1/Platform/UserAdminController.php`
- Test: `backend/tests/Feature/Realtime/RealtimeChannelAuthorizationTest.php`
- Test: `backend/tests/Feature/Realtime/RealtimeAccessRevocationTest.php`
- Test: `frontend/src/pages/api/realtime/auth.test.mjs`
- Test: `frontend/src/pages/api/realtime/user-auth.test.mjs`

**Interfaces:**

- Consumes: server-only Sanctum token access in Astro `apiFetch`, current `activeMembershipFor()` and `Permission` helper, and Pusher/Reverb channel and connection user-auth requests.
- Produces: staff channel/user authorization through Astro → authenticated Laravel API, plus a post-commit connection-termination control action for revoked staff access. Customer tracking remains polling-only; no guest channel or tracking-token WebSocket auth endpoint is added.

- [ ] Register Laravel private-channel authorization with `auth:sanctum` on the API route; verify the exact route registration API against the installed Laravel 13 release.
- [ ] Authorize each staff channel against the exact restaurant UUID, active membership, and the permission the associated page already requires (`ORDERS_VIEW`, `ORDERS_VIEW_KITCHEN`, `ORDERS_SERVE`, `BILLS_VIEW`, `TABLES_VIEW`, or `REPORTS_VIEW`). Do not trust frontend-selected tenant, role text, `X-Restaurant-Id`, or channel-name patterns.
- [ ] Make the Astro BFF accept only a valid `socket_id` and allowlisted private-channel name, forward through `apiFetch` to Laravel’s channel-auth route, and reject arbitrary paths/hosts/channels. Require same-origin/Origin validation and Laravel-side rate limiting. The browser never receives the Sanctum bearer token or Reverb secret.
- [ ] Add Pusher-compatible connection user authentication for staff so Reverb can associate an active socket with the authenticated Laravel user. The browser initiates Pusher user sign-in through `user-auth.ts`; Laravel validates the token server-side. Verify the installed Reverb version supports the corresponding user-auth and connection-termination APIs before locking package versions.
- [ ] When a membership is deleted, made inactive, or changes role/permissions, or a user is suspended, write a non-broadcast `staff.access_revoked` control record in the same transaction as the access change. Use `aggregate_type=staff_user` and the target user UUID as `aggregate_id` so the worker can call Reverb’s supported `terminateUserConnections(userId)` without putting target identity in a broadcast payload. For a user suspension, create the necessary control record(s) for that user’s active memberships. Future user/channel auth is rejected or limited by current active membership and permission.
- [ ] If Reverb is down or the outbox worker is unavailable during revocation, the durable control record remains pending. Active sockets may remain connected until recovery, so wire messages must contain only `{ event_id, schema_version }` and no tenant/order/status/financial data. Every poll/read remains freshly API-authorized and fails immediately after access revocation. Document this delivery-lag window; if any event detail must remain confidential during it, do not enable that channel.
- [ ] Test Owner/Manager/Kitchen/Waiter/Cashier against every channel using the actual `Permission::forRole()` matrix; include a user with access to two restaurants, inactive membership, permission change, membership deletion, user suspension, and new subscription after revocation.
- [ ] Test active-connection termination against the actual Reverb service: authenticate a socket as a staff user, subscribe, revoke membership, confirm termination is queued and delivered, and confirm re-authentication/channel authorization denies the revoked restaurant while still permitting another active restaurant. If Reverb does not support this flow, fail the release gate and keep WebSocket disabled; do not substitute client-side re-subscription as a security control.
- [ ] Do not add customer tracking channel auth in this phase. The current 64-character tracking bearer is stored plaintext, has no expiry or revocation lifecycle, and appears in URLs/access logs. Keep the existing token-protected poll endpoint, add response/log hygiene in Task 6, and require a separate approved token-lifecycle design before customer sockets.
- [ ] Acceptance: channel subscription always enforces exact tenant and permission; active staff connections are terminated on access revocation when infrastructure is healthy; while revocation delivery is pending, no sensitive event data is exposed and all API reads are denied.

## Task 5: Integrate Realtime Hints with Staff/Customer Views and Polling

**Files:**

- Create: `frontend/src/lib/realtime-client.ts`
- Create: `frontend/src/lib/realtime-client.test.mjs`
- Modify: `frontend/src/components/WorkflowLiveUpdates.astro`
- Modify: `frontend/src/components/WorkflowLiveUpdates.test.mjs`
- Modify: `frontend/src/lib/workflow-polling.ts`
- Modify: `frontend/src/lib/workflow-polling.test.mjs`
- Modify: `frontend/src/lib/i18n.ts`
- Modify: `frontend/src/pages/dashboard/kitchen.astro`
- Modify: `frontend/src/pages/dashboard/serving.astro`
- Modify: `frontend/src/pages/dashboard/orders.astro`
- Modify: `frontend/src/pages/dashboard/tables.astro`
- Modify: `frontend/src/pages/dashboard/bills.astro`
- Modify: `frontend/src/pages/dashboard/index.astro`
- Modify: `frontend/src/pages/dashboard/reports.astro`
- Modify: `frontend/src/pages/dashboard/orders/[orderId].astro`
- Modify: `frontend/src/lib/types.ts` only for the typed event envelope/config

**Interfaces:**

- Consumes: private-channel events, the existing `createWorkflowPoller<T>()`, and existing BFF polling endpoints.
- Produces: one Echo/socket instance per staff page/tenant, channel subscriptions for authorized views, `RealtimeClient.subscribe(restaurantId, audience, onEvent)` and `RealtimeClient.disconnect()`; event handling only calls the existing poller. `WorkflowLiveUpdates` has optional staff `restaurantId`/`audience` props; without them (customer tracking), it starts polling only.

- [ ] Start and retain the existing poller before attempting any realtime setup. Load Echo/Pusher dynamically inside a separate `try/catch`; import/configuration/connect failures must update only the translated realtime status and never prevent polling from running.
- [ ] Add typed parsing for the wire envelope `{ event_id, schema_version }`. Discard malformed, unknown-version, and duplicate event IDs; the authenticated channel context, not browser-supplied event fields, determines the restaurant/audience.
- [ ] On a new event, trigger the associated existing `pollNow()` immediately. Preserve the existing periodic poll every 5 seconds, capped 30-second error backoff, visibility pause/resume, and single-flight behavior whether the socket is connected, disconnected, or reconnecting.
- [ ] Coalesce a burst of distinct event IDs into one in-flight poll. Never apply order/status data from an event or invoke a mutation API from an event callback. The HTTP poll remains the only state refresh and recovery mechanism.
- [ ] Keep event-ID dedupe bounded to at least 256 IDs; keep sound-alert order-ID dedupe for the page lifetime without eviction. Replayed events may cause an extra read-only poll after event-ID eviction, but never a duplicate UI action or sound.
- [ ] Subscribe only to channels required by the page and role; disconnect on page unload, logout, restaurant switch, and socket user-auth failure. On reconnect, poll visible state immediately. Never rely on receiving every event or on event ordering.
- [ ] Keep customer tracking on `/api/orders/tracking` polling only, with `Cache-Control: no-store`, even when staff sockets are connected or Reverb is unavailable.
- [ ] Translate all new live/retry/connection/error text through `frontend/src/lib/i18n.ts` with English/Bangla coverage. Do not include localized strings in event payloads.
- [ ] Test duplicate and out-of-order events, more than 256 event IDs followed by replay of an old event, replay of an old order ID after more than 256 new orders without a second sound, multiple events during one in-flight request, Echo import failure, socket connect/disconnect/reconnect, missed-event reconciliation by polling, poll errors while socket is healthy, socket errors while polling is healthy, page visibility, tenant switch, logout, and sound once per order ID.
- [ ] Run: `node --test src/lib/workflow-polling.test.mjs src/lib/realtime-client.test.mjs src/components/WorkflowLiveUpdates.test.mjs`; `npm run lint`; `npx tsc --noEmit`; `npm run build`.
- [ ] Acceptance: users see staff updates sooner when Reverb works; current state converges through polling when WebSocket delivery is absent or delayed; no client event can repeat a financial/order mutation, UI alert, or sound.

## Task 6: Deployment, Runbook, and End-to-End Resilience Gate

**Files:**

- Modify: `docs/architecture.md`
- Modify: `docs/api-specification.md`
- Modify: `docs/database-schema.md`
- Modify: `docs/deployment.md`
- Modify: `docs/security.md`
- Modify: `docs/testing.md`
- Modify: `docs/superpowers/plans/2026-12-23-order-processing.md`
- Modify: `docs/development-roadmap.md`
- Modify: root `AGENTS.md`
- Modify: `frontend/src/pages/orders/[number].astro`
- Modify: `frontend/src/pages/orders/[number]/receipt.astro`
- Test: deployment smoke checklist and complete backend/frontend gates

**Interfaces:**

- Consumes: Tasks 1–5 transport, outbox, queue, channel-auth, and UI behavior.
- Produces: a reproducible staging/production rollout and rollback runbook with service health, retry/replay, polling fallback, and the owner-approved phase sequence.

- [ ] Document exact environment settings separately: `REVERB_SERVER_HOST/PORT` (listener), `REVERB_HOST/PORT/SCHEME` (Laravel publisher), `REVERB_APP_ID/KEY/SECRET`, the `config/reverb.php` origin allowlist, `PUBLIC_REVERB_HOST/PORT/SCHEME/APP_KEY`, `REALTIME_ENABLED`, `DB_QUEUE_CONNECTION=pgsql`, `DB_QUEUE_RETRY_AFTER=120`, job timeout/lease values, and retry thresholds. Never expose `REVERB_APP_SECRET` or Sanctum tokens. No real secrets or `.env` files are committed.
- [ ] Resolve roadmap labels in `AGENTS.md`, `docs/development-roadmap.md`, and `docs/superpowers/plans/2026-12-23-order-processing.md`: Phases 1–5 are accepted; Phase 6 is Reverb/outbox delivery; preserve SaaS Administration’s current implementation/status as a separately tracked, unnumbered workstream; mark Production Launch and Exceptions deferred/unsequenced; do not relabel either Phase 7 or expand this implementation.
- [ ] Deployment order: back up PostgreSQL; apply the additive migration; deploy the backward-compatible backend with delivery disabled; deploy Reverb and the supervised dedicated database-queue worker; configure explicit Nginx routing and WSS at the production TLS ingress; start/verify scheduler and outbox scanner; deploy the staff client; verify access/revocation; then enable realtime gradually.
- [ ] Document polling behavior during every outage: API mutations do not dispatch jobs or contact Reverb; the outbox remains durable; staff polling continues at its normal interval/backoff; customer tracking remains token-protected polling-only. On recovery, start worker/scheduler, inspect pending age/dead rows, replay by event ID, and verify client dedupe.
- [ ] Document operational controls: Compose `restart: unless-stopped`, health checks for Reverb and the dedicated queue worker, external alerts for pending age/dead events/restarts, `queue:restart`, `reverb:restart`, `stop_grace_period`, bounded worker shutdown, and how to restore service without changing financial records.
- [ ] Document rollback as application rollback with the additive outbox table retained. Production `migrate:rollback` is not the emergency rollback path once event rows exist; `down()` refuses to drop any events. Empty-database rollback/reapply is only tested in isolation. Never delete pending/failed rows to make rollback pass.
- [ ] Harden the existing customer tracking and receipt pages without adding socket auth: set `Cache-Control: no-store` and `Referrer-Policy: no-referrer`; redact query strings for `/orders/**` and `/api/**` access logs; ensure BFF/application error logs never record tracking tokens. Explicitly document that the existing token remains non-expiring/non-revocable in this phase and is a bearer credential.
- [ ] Add staging outage tests with Reverb, the general queue worker, dedicated outbox worker, and scheduler stopped individually and together. Keep shared Redis cache available; separately reject the queue backend in an isolated test with `CACHE_STORE=array`. Place an order, confirm/kitchen-update/serve it, record payment/refund workflow changes, and poll staff/customer state. Assert each business operation commits exactly once and no API request waits for or attempts an external broadcast.
- [ ] Restart services and verify queued/outbox events drain; simulate worker crash after publish and verify a duplicate event ID causes only a read-only refresh, no repeated action/notification/sound. Verify revoked staff connections are terminated after the control event drains; while it is pending, event payloads disclose no state and protected polls fail.
- [ ] Verify actual proxy routing for `/api/v1/**` to Laravel, Astro BFF `/api/**` to Astro, and the WebSocket path to private Reverb. Reconcile the existing local port mismatch (`docker-compose.yml` publishes 8081 while `docs/deployment.md` says 8080). Verify TLS/WSS at production ingress, exact allowed origins, channel auth, two-tenant membership, active-connection revocation, and customer tracking polling/no-cache/no-referrer/log redaction.
- [ ] Run PostgreSQL fresh migration/rollback/reapply on an isolated database; assert rollback refusal with pending/published/failed events and preservation of existing Phase 1–5 rows. Test SQLite migration compatibility, PostgreSQL claim races, and old application boot against the additive schema.
- [ ] Run full backend Pest suite, frontend node tests, `npm run lint`, `npx tsc --noEmit`, `npm run build`, and Pint for PHP changes.
- [ ] Acceptance: order, kitchen, payment, refund, and tracking continue to work with Reverb/WebSocket/worker/scheduler unavailable; polling converges to authoritative DB state; no user-visible success depends on broadcast delivery; production health, graceful restart, rollout, and rollback are explicit.

## Risks and Mitigations

| Risk | Severity | Mitigation / acceptance |
| --- | --- | --- |
| Reverb publish succeeds but worker dies before recording success, producing a duplicate | High | Stable `event_id`; at-least-once contract; bounded client dedupe; events only trigger read-only polls. |
| Queue outage or scheduler failure causes notification lag | High | Outbox is committed with the domain transaction; no request-path dispatch; database queue and scheduled rescan recover backlog. Polling stays active. Alert on oldest pending age >60 seconds. |
| Wrong-tenant/private-channel authorization leaks events | Critical | Permission-specific channels; server-side exact-restaurant membership lookup; BFF allowlist; cross-tenant/role tests; minimal event envelope. |
| Existing socket remains subscribed after membership revocation | High | Authenticate Reverb connections as staff users; write durable access-revocation controls on membership/role/account changes; terminate user connections and deny new channel auth. If the worker is down, only generic IDs may be delivered and API reads fail immediately. If the pinned Reverb version lacks termination support, keep realtime disabled. |
| Worker retries amplify Reverb outage or create a backlog storm | Medium | Bounded dispatch batch, lease tokens, exponential backoff+jitter, maximum 10 publisher attempts before retained dead-letter state, operator replay, queue-age alerts. |
| Nginx routes Astro BFF URLs to Laravel | High | Split `/api/v1/**` from Astro `/api/**` and `/app/**` before enabling realtime; test each upstream through the actual proxy. |
| Browser talks directly to Reverb, apparently conflicting with BFF-only rule | High | Use same-origin Nginx WSS proxy and Astro channel-auth BFF. Treat socket as a generic notification transport only; document this exception. |
| Phase numbering differs between accepted plan and roadmap/AGENTS | High | Explicit sequence: Phase 6 Reverb/outbox; Phase 7 stays unstarted; preserve SaaS Administration's current status in a separately tracked unnumbered workstream, with Production Launch and Exceptions deferred/unsequenced. |
| Long Reverb/worker outage grows pending outbox until database storage is pressured | Medium | Estimate outage backlog, monitor PostgreSQL headroom, alert early, and document capacity response; never discard pending events to enforce a cap. |
| Customer tracking token is a long-lived bearer secret | High | Do not add customer sockets in this phase. Keep the existing polling endpoint, set no-store/no-referrer, redact URLs in logs, and require a separate token expiry/revocation design before customer channels. |
| Tracking URL appears in access logs/referrers | Medium | Redact query strings for tracking/receipt routes and set `Referrer-Policy: no-referrer`; test response headers and log redaction. |
| Reverb/server config and production TLS boundary are ambiguous | High | Separate listen/publisher/browser addresses, keep the service port internal, use exact origin allowlists, and prove WSS at the TLS ingress. |
| Event/client initialization failure disables existing polling | High | Start the poller first and dynamically load Echo under an isolated catch; test import failure and connection failure. |
| New package or migration incompatible with current Laravel 13/PHP/PostgreSQL/SQLite versions | Medium | Confirm exact package API/version before adding it; isolated PostgreSQL and SQLite migration tests are a release gate. |

## Acceptance Gates and Execution Order

1. Task 1 transport/config tests pass; Compose validation and Reverb proxy smoke pass.
2. Task 2 producer and transaction-isolation tests pass on SQLite and PostgreSQL. Do not start Task 3 on failure.
3. Task 3 retry, crash recovery, PostgreSQL claim-race, stale lease, and dead-letter/replay tests pass. Outbox rollback refusal is verified.
4. Task 4 full staff permission/tenant matrix and active connection revocation tests pass against the pinned Reverb version; if the protocol cannot terminate active staff connections, do not enable realtime.
5. Task 5 confirms Echo import/connection failures cannot prevent polling, and event replay/order/reconnect tests pass; lint, TypeScript, and build pass.
6. Task 6 proves proxy routing/TLS/origins, worker supervision/restart, no-referrer/log redaction, migrations, outage/recovery, full backend and frontend gates, Pint, diff hygiene, and translated UI review.

**No Phase 7 work is included. No code, dependency, migration, environment, or infrastructure changes were made while preparing this plan.**
