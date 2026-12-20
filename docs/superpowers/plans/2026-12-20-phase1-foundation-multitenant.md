# Phase 1 Foundation & Multi-Tenant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Phase 1 runnable foundation (Next.js + Laravel + PostgreSQL + Redis + Nginx via Docker) with auth, restaurant registration/membership, role-permission enforcement, and strict tenant isolation backed by passing tests.

**Architecture:** Monorepo (`backend/` Laravel API source of truth, `frontend/` Next.js App Router BFF, `infra/` Docker/Nginx, `docs/`). Browser talks only to Next.js; Next.js server route handlers proxy to Laravel and store a Laravel Sanctum personal access token in an httpOnly server-side cookie. Laravel enforces validation, auth, tenancy, and permissions.

**Tech Stack:** PHP 8.3+ / Laravel 12 (stable at implementation), Sanctum, PHPUnit/Pest (Laravel default), PostgreSQL 16, Redis 7, Node 22 LTS, Next.js (App Router, stable), TypeScript, Tailwind CSS, Docker Compose, Nginx.

**Spec:** `docs/superpowers/specs/2026-12-20-phase1-foundation-multitenant-design.md` (approved). Executors read the spec and this plan.

## Global Constraints

- Phase 1 only: no categories/products/menu/cart/orders/QR/realtime/subscription-payment flows. Do not build them.
- Laravel is the single source of truth for business logic; no business-critical auth/tenant/validation logic duplicated in Next.js.
- Multi-tenant isolation is mandatory: every tenant query scoped by authenticated membership; never trust client-submitted `restaurant_id`/role for authorization; cross-tenant access returns 403 or 404.
- IDs for externally exposed entities are UUIDs (`users`, `restaurants`, `restaurant_members`, `audit_logs`, public-facing ids). Money uses `decimal(12,2)` (no money transacted in Phase 1 but rule holds).
- Timestamps stored UTC; display timezone default `Asia/Dhaka`; currency default `BDT`.
- Restaurant slug unique; path-based identity (`/r/[slug]`). Registration default `RESTAURANT_AUTO_APPROVE=false`.
- Auth: Sanctum personal access token held server-side in Next.js httpOnly cookie (`amarmenu_auth`, SameSite=Lax, Secure in prod, Path=/); never exposed to browser JS.
- API base `/api/v1`; consistent JSON envelope `{ "data": <payload|null>, "meta": <object|null>, "errors": <array|null> }`; errors are `[{ "code": string, "message": string, "field"?: string }]`.
- Use Form Requests, API Resources, Policies/Gates, DB transactions for multi-write operations, Laravel migrations for all schema changes.
- Postgres/Redis not exposed to host/public internet in compose (internal network only; optional localhost bind for dev only via explicit override, not default).
- No secrets committed; provide `.env.example` files. No floating-point money.
- No task complete without running relevant tests.

## Review Focus

- Cross-tenant IDOR: member of restaurant A reading/updating/listing restaurant B by guessing UUID/slug (including via `X-Restaurant-Id` header) must return 403/404 and leak nothing.
- Auth boundary: expired/revoked/missing token, and a logged-in non-admin hitting `/api/v1/platform/*` or approve/suspend endpoints, must be rejected (401/403) with the standard error envelope.
- Registration/approval race & state: approving an already-approved/rejected restaurant, or duplicate member insertion, must be handled safely (transaction + unique constraint) with a clear 4xx, not a 500.
- BFF cookie handling: token never reaches client JS/response body; logout clears cookie and revokes token; proxy forwards only safe headers and preserves 401/403/422 status codes.
- Tenant context confusion: requests without a resolvable authorized restaurant membership (or with mismatched restaurant route vs membership) are rejected before any data access.

## File Structure (target)

- `backend/` — Laravel API. Owns migrations, models, policies, form requests, resources, controllers, routes, tests.
  - `app/Models/` (`User`, `Restaurant`, `RestaurantMember`, `AuditLog`) — Eloquent models; tenant models use `BelongsToRestaurant` concern.
  - `app/Enums/` (`RestaurantStatus`, `MemberRole`, `MemberStatus`) — string-backed enums.
  - `app/Support/Permissions/Permission.php` — permission constants + role->permissions map.
  - `app/Http/Middleware/ResolveRestaurant.php` — resolves/validates acting restaurant from route/header against membership.
  - `app/Http/Controllers/Api/V1/` — auth, restaurant, member, platform controllers.
  - `app/Policies/` — `RestaurantPolicy`, `RestaurantMemberPolicy`.
  - `routes/api.php` — `/api/v1` routes.
  - `database/migrations/` — schema; `database/seeders/` — dev super admin + demo restaurant.
  - `tests/Feature/` — auth, restaurant, tenancy isolation, membership tests.
- `frontend/` — Next.js App Router (TypeScript).
  - `src/app/` — routes (`/`, `/login`, `/register`, `/dashboard/*`, `/platform-admin/*`).
  - `src/app/api/[...path]/route.ts` (or per-area handlers) — BFF proxy to Laravel.
  - `src/lib/api.ts` — server-side fetch wrapper (adds bearer from cookie), `src/lib/session.ts` — cookie helpers.
  - `src/middleware.ts` — protects `/dashboard` and `/platform-admin`.
  - `src/components/` — small UI primitives (shell, form, button).
- `infra/` — `docker-compose.yml`, `nginx/default.conf`, dev/prod notes.
- `docs/` — required docs + `decisions/0001-phase1-bff-auth-and-tenancy.md`.

---

### Task 1: Repository scaffold, git, docs skeleton, env examples

**Files:**
- Create: `.gitignore`, `README.md`, `docs/architecture.md`, `docs/database-schema.md`, `docs/api-specification.md`, `docs/security.md`, `docs/deployment.md`, `docs/development-roadmap.md`, `docs/testing.md`, `docs/decisions/0001-phase1-bff-auth-and-tenancy.md`
- Create: `backend/.env.example`, `frontend/.env.example`, `infra/.env.example`

**Interfaces:**
- Produces: repo structure and env key names consumed by Tasks 2-8 (`APP_URL`, `FRONTEND_URL`, `DB_*`, `REDIS_*`, `SANCTUM_STATEFUL_DOMAINS` not used for BFF but document; `API_BASE_URL` for frontend server-side, `NEXT_PUBLIC_APP_NAME`).

- [ ] **Step 1: Initialize git and base ignore rules**
  Run: `cd /home/neelemil/projects/amarmenu && git init && git branch -M main`
  Create `.gitignore` covering: `.env`, `.env.*`, `!.env.example`, `backend/vendor/`, `backend/.phpunit.result.cache`, `frontend/node_modules/`, `frontend/.next/`, `infra/.env`, `.DS_Store`, `*.log`.
  Expected: `.git/` exists; `git status` shows untracked scaffold files only.

- [ ] **Step 2: Create required docs skeletons and decision record**
  Write each doc with a Phase 1 header, current status, and TODO sections for later phases (keep short, factual). `docs/decisions/0001-phase1-bff-auth-and-tenancy.md` records: BFF proxy chosen (option 1), Sanctum PAT in httpOnly cookie, Laravel source of truth, Reverb deferred to Phase 4.
  Expected: all files exist and name-match PRD-required docs.

- [ ] **Step 3: Create env examples (no secrets)**
  `backend/.env.example`: `APP_NAME=AmarMenu`, `APP_ENV=local`, `APP_URL=http://localhost:8080`, `FRONTEND_URL=http://localhost:3000`, `DB_CONNECTION=pgsql`, `DB_HOST=postgres`, `DB_PORT=5432`, `DB_DATABASE=amarmenu`, `DB_USERNAME=amarmenu`, `DB_PASSWORD=change-me`, `REDIS_HOST=redis`, `REDIS_PORT=6379`, `RESTAURANT_AUTO_APPROVE=false`.
  `frontend/.env.example`: `API_BASE_URL=http://nginx/api/v1` (server-side, docker network) and `APP_ORIGIN=http://localhost:3000`.
  `infra/.env.example`: POSTGRES/REDIS creds matching backend.
  Expected: keys align across files; no real secrets.

- [ ] **Step 4: Commit**
  Run: `git add .gitignore README.md docs backend/.env.example frontend/.env.example infra/.env.example && git commit -m "chore: scaffold repository and phase 1 docs"`

---

### Task 2: Docker/Nginx infrastructure (runnable local stack)

**Files:**
- Create: `infra/docker-compose.yml`, `infra/nginx/default.conf`, `backend/Dockerfile`, `frontend/Dockerfile`
- Modify: `README.md` (run instructions)

**Interfaces:**
- Produces: services `nginx`, `frontend`, `backend`, `postgres`, `redis`, `queue`, `scheduler` on an internal network; nginx routes `/api/*` to backend php-fpm (via backend service) and everything else to frontend.
- Consumes: env keys from Task 1.

- [ ] **Step 1: Write infra config files**
  `docker-compose.yml`: postgres 16-alpine + redis 7-alpine (no published ports by default), backend (php-fpm) built from `backend/Dockerfile`, frontend (node) from `frontend/Dockerfile`, queue `php artisan queue:work` using backend image, scheduler `php artisan schedule:work`, nginx alpine publishing `8080:80` only. All on `amarmenu` network. Volumes for pgdata and backend storage.
  `nginx/default.conf`: `location /api { try_files $uri /index.php?$query_string; }` proxied to php-fpm; `location / { proxy_pass http://frontend:3000; }` with websocket/upgrade headers. Health endpoint pass-through.
  `backend/Dockerfile`: php 8.3-fpm-alpine, pdo_pgsql, redis, composer install layer. `frontend/Dockerfile`: node 22-alpine, npm ci/build for prod target + dev target.
  Expected: files parse (YAML/conf) and reference correct service names.

- [ ] **Step 2: Smoke-check compose config**
  Run: `docker compose -f infra/docker-compose.yml config > /tmp/amarmenu-compose.txt`
  Expected: exit 0; rendered config shows all 7 services and no published postgres/redis ports.

- [ ] **Step 3: Document run commands**
  Update `README.md` with: `cp` env examples, `docker compose -f infra/docker-compose.yml up -d --build`, run migrations, run tests commands.
  Expected: README contains exact commands.

- [ ] **Step 4: Commit**
  Run: `git add infra backend/Dockerfile frontend/Dockerfile README.md && git commit -m "chore: add docker compose and nginx foundation"`

---

### Task 3: Laravel backend scaffold + base API conventions

**Files:**
- Create: `backend/` Laravel 12 app (scaffold) plus `app/Support/ApiResponse.php`, `app/Http/Controllers/Api/V1/HealthController.php`
- Modify: `backend/bootstrap/app.php`, `backend/routes/api.php`, `backend/config/cors.php`, `backend/config/sanctum.php` (as needed), `backend/.env.example`

**Interfaces:**
- Produces: `GET /api/v1/health` returning `{ "data": {"status":"ok"}, "meta": null, "errors": null }` (200). Base JSON envelope helpers and exception rendering that returns the standard error envelope for validation/auth/404/403.
- Consumes: infra service names (`postgres`, `redis`).

- [ ] **Step 1: Scaffold Laravel API app in `backend/`**
  Run: `composer create-project laravel/laravel:^12.0 backend` (or equivalent current stable). Then `cd backend && composer require laravel/sanctum` and `php artisan install:api` as needed.
  Expected: `backend/artisan` exists; `php artisan --version` shows Laravel 12.x.

- [ ] **Step 2: Configure base app for API/tenancy**
  Set `.env.example` DB/Redis values (Task 1). In `config/cors.php` allow `FRONTEND_URL` origin, credentials false (BFF uses server-side token). Set `config/sanctum.php`/auth guard for PAT (`auth:sanctum`). Ensure API routes prefixed `/api/v1` in `routes/api.php`.
  Expected: config references env vars; no wildcard CORS.

- [ ] **Step 3: Add response envelope + health endpoint (failing test first)**
  Create `tests/Feature/HealthTest.php`:
  ```php
  public function test_health_endpoint_returns_standard_envelope(): void {
      $response = $this->getJson('/api/v1/health');
      $response->assertOk()->assertExactJson([
          'data' => ['status' => 'ok'],
          'meta' => null,
          'errors' => null,
      ]);
  }
  ```
  Run: `cd backend && php artisan test --filter=HealthTest` → FAIL (route missing).
  Implement `ApiResponse::success($data, $meta=null)` / `::error(...)`, `HealthController@show`, route `GET /api/v1/health`. Add exception handling in `bootstrap/app.php` to render validation (422), authentication (401), authorization (403), model-not-found (404) as the standard error envelope.
  Run test → PASS.

- [ ] **Step 4: Run backend test suite**
  Run: `cd backend && php artisan test`
  Expected: PASS (including health test).

- [ ] **Step 5: Commit**
  `git add backend && git commit -m "feat(backend): scaffold laravel api with health endpoint and response envelope"`

---

### Task 4: Core data model and migrations (tenancy foundation)

**Files:**
- Create: migrations for `users` (uuid + phone/status), `restaurants`, `restaurant_members`, `audit_logs`, `personal_access_tokens` (sanctum)
- Create: `app/Models/User.php`, `Restaurant.php`, `RestaurantMember.php`, `AuditLog.php`
- Create: `app/Enums/RestaurantStatus.php`, `MemberRole.php`, `MemberStatus.php`
- Create: `app/Models/Concerns/BelongsToRestaurant.php`
- Test: `tests/Feature/DatabaseSchemaTest.php`

**Interfaces:**
- Produces: Eloquent models with relationships: `User->memberships()`, `User->restaurants()`, `Restaurant->members()`, `RestaurantMember->restaurant()/->user()`; `Restaurant` scopes for active/pending; `BelongsToRestaurant` global scope helper (applied in Task 7, defined now).
- Enums: `RestaurantStatus: pending|active|suspended|rejected`; `MemberRole: owner|manager|cashier|kitchen`; `MemberStatus: active|inactive`.

- [ ] **Step 1: Write failing schema/constraint tests**
  In `tests/Feature/DatabaseSchemaTest.php` assert: users/restaurants/members/audit_logs tables exist; restaurant slug unique; `(restaurant_id,user_id)` unique on members; `restaurant_id` foreign keys exist; UUID primary keys are non-integer strings (assert model keyType/isIncrementing false).
  Run: `php artisan test --filter=DatabaseSchemaTest` → FAIL.

- [ ] **Step 2: Create enums and migrations (exact columns)**
  `restaurants`: uuid id pk, name, slug unique, description nullable, logo_path/cover_path nullable, phone/email/address nullable, status string default `pending`, timezone default `Asia/Dhaka`, currency default `BDT`(3), approved_at nullable timestamp, timestamps, softDeletes. Indexes: status, created_at.
  `users`: uuid id pk, name, email unique, phone nullable, password, `is_super_admin` boolean default false, email_verified_at nullable, status string default `active`, timestamps.
  `restaurant_members`: uuid id pk, foreignUuid restaurant_id constrained cascadeDelete, foreignUuid user_id constrained cascadeDelete, role string, status string default `active`, timestamps, unique [restaurant_id,user_id], index [user_id,role].
  `audit_logs`: uuid id pk, foreignUuid restaurant_id nullable constrained nullOnDelete, foreignUuid user_id nullable constrained nullOnDelete, action string, entity_type string, entity_id uuid nullable, metadata jsonb nullable, ip_address nullable, timestamp created_at (immutable). Index [restaurant_id, created_at].
  Publish Sanctum migration (uuid-compatible personal_access_tokens) and default password reset/session tables per Laravel 12 defaults.
  Run: `php artisan migrate` → PASS.

- [ ] **Step 3: Implement models and BelongsToRestaurant concern**
  Models use `HasUuids` (or `Str::uuid()`), `$fillable` limited to safe fields, casts for status/role enums and booleans. `BelongsToRestaurant` (concern) defines `scopeForRestaurant($q,$restaurantId)` and a static `bootBelongsToRestaurant` that adds a global scope only when a tenant context is set (context resolver added Task 7) — define the concern and scope now; global auto-apply wired in Task 7 to avoid breaking platform queries.
  Run: `php artisan test --filter=DatabaseSchemaTest` → PASS.

- [ ] **Step 4: Add model factory/seed dev data**
  Factories for User/Restaurant/RestaurantMember. `DatabaseSeeder` creates one super admin (`is_super_admin=true`, email from env `SEED_ADMIN_EMAIL` default `admin@amarmenu.test`) and one demo active restaurant with an owner member (dev only).
  Run: `php artisan migrate:fresh --seed` (in container) → PASS.

- [ ] **Step 5: Commit**
  `git add backend && git commit -m "feat(backend): add core tenant schema and models"`

---

### Task 5: Authentication API (Sanctum PAT for BFF)

**Files:**
- Create: `app/Http/Controllers/Api/V1/Auth/RegisterController.php`, `LoginController.php`, `LogoutController.php`, `MeController.php`, `RefreshController.php`, `ForgotPasswordController.php`, `ResetPasswordController.php`
- Create: Form Requests `RegisterRequest`, `LoginRequest`, `ForgotPasswordRequest`, `ResetPasswordRequest`
- Create: `app/Http/Resources/UserResource.php`
- Modify: `routes/api.php`
- Test: `tests/Feature/Auth/AuthTest.php`

**Interfaces:**
- Produces endpoints (all under `/api/v1`):
  - `POST /auth/register` body `{name,email,phone?,password,password_confirmation,restaurant_name,restaurant_slug?}` → 201 creates user + pending restaurant + owner membership (transaction), returns `{data:{user, restaurant, token}}`.
  - `POST /auth/login` `{email,password}` → 200 `{data:{user, token}}` (token plain text for BFF only; frontend never exposes to browser).
  - `POST /auth/logout` (auth) → 200 revokes current token.
  - `GET /auth/me` (auth) → 200 `{data:{user, memberships:[{restaurant_id,role,status,restaurant:{id,name,slug,status}}]}}`.
  - `POST /auth/refresh` (auth) → 200 rotates token.
  - `POST /auth/forgot-password` / `POST /auth/reset-password` → standard Laravel password reset flow, JSON responses.
- Consumes: User/Restaurant/RestaurantMember models, Permission map (none required beyond auth).

- [ ] **Step 1: Write failing auth tests**
  `tests/Feature/Auth/AuthTest.php` covering: register creates user+restaurant(status pending, `RESTAURANT_AUTO_APPROVE=false`)+owner membership and returns token; login returns token for valid creds / 401 for bad; me requires auth; logout revokes token (subsequent me fails 401); refresh rotates token; duplicate email/slug rejected 422; password confirmation required.
  Run: `php artisan test --filter=AuthTest` → FAIL.

- [ ] **Step 2: Implement register (transaction) + Form Request validation**
  `RegisterRequest` rules: name required, email unique users, password confirmed min 8, restaurant_name required, restaurant_slug nullable alpha_dash unique restaurants. Controller wraps user+restaurant+member creation in `DB::transaction()`; restaurant status `pending` unless `config('amarmenu.restaurant_auto_approve')` true; member role `owner` status `active`. Issue Sanctum token named `bff`.
  Run register-related tests → PASS.

- [ ] **Step 3: Implement login/logout/me/refresh/reset endpoints**
  Login validates credentials, rate-limited (`RateLimiter`), returns token + UserResource. Logout deletes current access token. Me returns user + memberships with restaurant summary. Refresh deletes current and issues new token. Forgot/reset use Laravel `Password` broker with JSON responses.
  Run: `php artisan test --filter=AuthTest` → PASS.

- [ ] **Step 4: Add auth boundary tests (review focus)**
  Add tests: expired/deleted token → 401 envelope; missing token → 401; login rate limit returns 429 (or 422/429 per limiter) — assert not 500.
  Run: `php artisan test --filter=AuthTest` → PASS.

- [ ] **Step 5: Commit**
  `git add backend && git commit -m "feat(backend): add auth endpoints with sanctum tokens"`

---

### Task 6: Restaurant registration/admin management + permissions

**Files:**
- Create: `app/Support/Permissions/Permission.php`, `app/Policies/RestaurantPolicy.php`
- Create: `app/Http/Controllers/Api/V1/RestaurantController.php`, `Platform/RestaurantAdminController.php`
- Create: `app/Http/Requests/StoreRestaurantRequest.php`, `UpdateRestaurantRequest.php`
- Create: `app/Http/Resources/RestaurantResource.php`
- Modify: `routes/api.php`, `app/Providers/AppServiceProvider.php` (gates) as needed
- Test: `tests/Feature/Restaurant/RestaurantManagementTest.php`

**Interfaces:**
- Permission constants (strings): `platform.restaurants.view`, `platform.restaurants.manage`, `restaurant.manage`, `restaurant.members.manage`, `restaurant.members.view`, `menu.manage`, `orders.manage`, `orders.view_kitchen`, `reports.view`.
- Role map: `owner` => all restaurant.* + menu/orders/reports/staff; `manager` => restaurant.members.view, menu.manage, orders.manage, reports.view (no platform, no member role admin unless allowed — keep simple: can manage members except owner); `cashier` => orders.manage; `kitchen` => orders.view_kitchen. `super_admin` (user flag) passes platform.*.
- Endpoints: `POST /api/v1/restaurants` (auth) creates pending restaurant + owner membership; `GET /api/v1/restaurants` (super admin) lists; `GET /api/v1/restaurants/{slug}` public-safe profile; `PATCH /api/v1/restaurants/{restaurant}` (owner/super admin); `POST /api/v1/platform/restaurants/{restaurant}/approve|reject|suspend` (super admin).

- [ ] **Step 1: Write failing tests**
  Tests: non-admin cannot list/approve/suspend (403); super admin can approve pending restaurant (status becomes active, approved_at set) and reject/suspend; approving non-pending returns 409/422; owner can PATCH own restaurant but not another's; public slug lookup returns safe fields only (no internal notes) and 404 for unknown.
  Run: `php artisan test --filter=RestaurantManagementTest` → FAIL.

- [ ] **Step 2: Implement permission map and policies/gates**
  `Permission::forRole(MemberRole $role): array` returns allowed permissions; `User::hasPermission(string $perm, ?Restaurant $restaurant)` checks super_admin or active membership role map. `RestaurantPolicy` methods `viewAny` (super admin), `view` (public-safe handled separately), `update` (owner or super admin), `approve/reject/suspend` (super admin). Register policies.
  Run: policy-related unit/feature assertions → PASS.

- [ ] **Step 3: Implement controllers/routes with Form Requests + transactions**
  Approve/reject/suspend wrap status change + audit log in `DB::transaction()` and are idempotent-safe (reject invalid transitions with 422 `{code:"invalid_status_transition"}`). Public show uses slug binding and `RestaurantResource` (only public fields). List paginated.
  Run: `php artisan test --filter=RestaurantManagementTest` → PASS.

- [ ] **Step 4: Commit**
  `git add backend && git commit -m "feat(backend): add restaurant management and permission policies"`

---

### Task 7: Membership management + tenant isolation enforcement

**Files:**
- Create: `app/Http/Controllers/Api/V1/RestaurantMemberController.php`, `app/Http/Requests/StoreMemberRequest.php`, `UpdateMemberRequest.php`, `app/Http/Resources/RestaurantMemberResource.php`
- Create: `app/Policies/RestaurantMemberPolicy.php`, `app/Http/Middleware/ResolveRestaurant.php`
- Modify: `app/Models/Concerns/BelongsToRestaurant.php`, `routes/api.php`, `bootstrap/app.php` (middleware alias)
- Test: `tests/Feature/Tenancy/TenantIsolationTest.php`, `tests/Feature/Membership/RestaurantMemberTest.php`

**Interfaces:**
- Produces: `GET/POST/PATCH/DELETE /api/v1/restaurants/{restaurant}/members` (authorized). `ResolveRestaurant` middleware sets tenant context from route `{restaurant}` and verifies authenticated user has active membership (or is super admin where allowed); rejects missing/mismatched context with 403.
- Consumes: Permission map (`restaurant.members.view/manage`), RestaurantMember model.

- [ ] **Step 1: Write failing isolation + membership tests (critical)**
  `TenantIsolationTest`: user in restaurant A cannot list A? (can) and cannot list/get/update/delete restaurant B members (403/404); cannot use `X-Restaurant-Id` of B to access B; cannot PATCH restaurant B; member with cashier role cannot manage members (403); super admin can access platform routes but tenant data access still explicit. `RestaurantMemberTest`: owner can add member (creates user invite-lite: existing user by email or create user with random password reset flow marker — keep simple: require existing user id/email; if not found return 422 "user_not_found" for Phase 1), update role/status, remove member; cannot remove last owner (422); duplicate member 422.
  Run: `php artisan test --filter=TenantIsolationTest --filter=RestaurantMemberTest` → FAIL.

- [ ] **Step 2: Implement ResolveRestaurant + BelongsToRestaurant enforcement**
  Middleware resolves restaurant from route binding; confirms `$request->user()->activeMembershipFor($restaurant)` exists unless super admin on permitted platform action; stores current restaurant in app container/context (e.g. `TenantContext` singleton/service) used by `BelongsToRestaurant` scope. Apply `BelongsToRestaurant` to tenant-owned models (RestaurantMember; future models). Ensure queries in member controller use `->forRestaurant($restaurant->id)` / scoped relationship, never unscoped find.
  Run isolation tests → PASS.

- [ ] **Step 3: Implement member CRUD with policies and audit logs**
  Authorize via `RestaurantMemberPolicy` (view/manage). Validate role in enum, prevent demoting/removing last active owner, wrap create/update/delete with audit log in transaction. Return 404 (not 403) for cross-tenant resource IDs to avoid existence leak where appropriate — be consistent and document (pick 404 for missing-in-scope).
  Run: `php artisan test --filter=TenantIsolationTest --filter=RestaurantMemberTest` → PASS.

- [ ] **Step 4: Run full backend suite**
  Run: `cd backend && php artisan test`
  Expected: all pass.

- [ ] **Step 5: Commit**
  `git add backend && git commit -m "feat(backend): enforce tenant isolation and member management"`

---

### Task 8: Next.js frontend scaffold + BFF proxy + auth/dashboard shells

**Files:**
- Create: `frontend/` Next.js App Router TS app
- Create: `frontend/src/lib/api.ts`, `frontend/src/lib/session.ts`, `frontend/src/middleware.ts`
- Create: `frontend/src/app/api/auth/[...op]/route.ts` (or explicit login/logout/me/register handlers), `frontend/src/app/api/backend/[...path]/route.ts` (generic proxy for authed calls)
- Create pages: `src/app/page.tsx`, `login/page.tsx`, `register/page.tsx`, `dashboard/page.tsx`, `dashboard/settings/page.tsx`, `platform-admin/page.tsx`, `platform-admin/restaurants/page.tsx`
- Create: `frontend/src/components/ui/*` minimal primitives
- Test: `frontend` lint/typecheck/build; `frontend/src/lib/session.test.ts` (small unit test for cookie options)

**Interfaces:**
- Produces: browser-facing BFF endpoints (same-origin) that proxy to Laravel `/api/v1/*`. Login/register handlers set `amarmenu_auth` httpOnly cookie (token value, never returned in JSON body to client; return only user + redirect info). Logout clears cookie and calls Laravel logout. Auth guard redirects unauthenticated users from `/dashboard` and `/platform-admin` to `/login`.
- Consumes: backend API envelope and endpoints from Tasks 3-7.

- [ ] **Step 1: Scaffold Next.js app**
  Run: `npx create-next-app@latest frontend --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm` (non-interactive). Remove boilerplate.
  Run: `cd frontend && npm run lint && npx tsc --noEmit` → PASS.

- [ ] **Step 2: Implement session cookie helpers and BFF proxy**
  `session.ts`: `AUTH_COOKIE='amarmenu_auth'`, `getAuthToken()`, `setAuthToken(token)`, `clearAuthToken()` using `cookies()` with `httpOnly:true, sameSite:'lax', secure: process.env.NODE_ENV==='production', path:'/'`. Unit-test cookie option values.
  `api.ts`: server-side `apiFetch(path, init)` reads token, calls `${process.env.API_BASE_URL}${path}` with `Authorization: Bearer <token>` and JSON headers; returns parsed envelope/status without leaking token.
  BFF routes: `/api/auth/login` POST proxies to Laravel login, sets cookie, returns `{data:{user}}`; `/api/auth/register` similar; `/api/auth/logout` proxies then clears cookie; `/api/auth/me` proxies. Generic `/api/backend/[...path]` proxies allowed methods to Laravel for authenticated dashboard calls.
  Expected: no token in any JSON response body.

- [ ] **Step 3: Add middleware and protected pages/shells**
  `middleware.ts`: if path starts with `/dashboard` or `/platform-admin` and no auth cookie, redirect `/login?next=...`. (Role gating is enforced by backend; frontend shows 403 state when backend returns 403.)
  Pages: minimal accessible forms for login/register (email/password; register includes restaurant name); dashboard shell shows current user + restaurant name via server-side `me` fetch; platform-admin lists restaurants via BFF. English copy, i18n-ready structure (`src/lib/i18n/messages.en.ts` placeholder).
  Run: `npm run lint && npx tsc --noEmit && npm run build` → PASS.

- [ ] **Step 4: Manual smoke via compose (documented)**
  Run stack, register, see pending restaurant, login as seeded super admin, approve restaurant, confirm dashboard access. (Manual verification step; record in `docs/testing.md`.)
  Expected: end-to-end flow works locally.

- [ ] **Step 5: Commit**
  `git add frontend && git commit -m "feat(frontend): add next.js bff auth and dashboard shells"`

---

### Task 9: Final verification, docs, and Phase 1 gate

**Files:**
- Modify: `docs/architecture.md`, `docs/database-schema.md`, `docs/api-specification.md`, `docs/security.md`, `docs/deployment.md`, `docs/development-roadmap.md`, `docs/testing.md`, `README.md`

**Interfaces:**
- Produces: documented, verified Phase 1 baseline.

- [ ] **Step 1: Update docs to match actual implementation**
  Architecture: diagram/text of BFF flow, services, tenancy. Database schema: tables/columns/indexes/constraints actually created. API spec: endpoints, request/response envelope, auth, error codes. Security: tenant isolation, auth, rate limits, secrets, backups note. Deployment: compose + VPS notes. Testing: commands and what’s covered. Roadmap: mark Phase 1 complete only after tests pass.
  Expected: docs match code/routes/migrations.

- [ ] **Step 2: Run full verification (Phase 1 gate)**
  Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test`
  Run: `docker compose -f infra/docker-compose.yml run --rm frontend npm run lint && docker compose -f infra/docker-compose.yml run --rm frontend npx tsc --noEmit && docker compose -f infra/docker-compose.yml run --rm frontend npm run build`
  Run: `docker compose -f infra/docker-compose.yml config`
  Expected: all exit 0; backend tests pass including TenantIsolationTest and AuthTest.

- [ ] **Step 3: Confirm no secrets / no out-of-scope features**
  Run: `git status` clean of `.env`/vendor/node_modules; verify no menu/order/QR/subscription controllers exist. Verify Postgres/Redis not published.
  Expected: clean.

- [ ] **Step 4: Commit**
  `git add docs README.md && git commit -m "docs: finalize phase 1 foundation documentation"`

---

## Self-Review Notes (performed)

- **Spec coverage:** foundation stack (T1-2), auth (T5,T8), restaurant registration+approval (T5-6), membership (T7), roles/permissions (T6-7), tenant isolation (T4,T7), BFF (T8), docs (T1,T9), tests (each task + T9 gate). Menu/QR/order/subscription intentionally excluded per scope.
- **Step scan:** steps name exact files/endpoints/signatures/values; code blocks limited to a small test example and key signatures/values; no "TBD/handle edge cases" placeholders.
- **Type/consistency:** endpoint paths, role/status enum values, cookie name `amarmenu_auth`, envelope shape, and permission names used consistently across tasks.
- **Review focus:** each line maps to tests (T7 isolation tests, T5/T6 auth-boundary & transition tests, T8 cookie/proxy behavior, T7 context-mismatch tests).
- **Proportion:** plan is decision-heavy (files/signatures/values/commands), not a full code transcript.
