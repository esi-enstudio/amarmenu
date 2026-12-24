# Subscription Limit Enforcement Implementation Plan

> **For agentic workers:** REQUIRED SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Enforce product, table, and staff plan limits at Laravel mutation boundaries.

**Architecture:** Add one `SubscriptionLimitService` that resolves the restaurant plan, locks the restaurant row for creation checks, counts tenant resources, and emits the standard 422 envelope. Integrate it into product/table/member creation and staff activation paths only.

**Tech Stack:** Laravel 13, Eloquent, Pest, PostgreSQL/SQLite, existing API envelope.

**Spec:** `docs/superpowers/specs/2026-12-24-subscription-limit-enforcement-design.md`

## Global Constraints

- Laravel remains the source of truth.
- Preserve tenant isolation: every count includes `restaurant_id`.
- Null means unlimited; 0 blocks creation.
- Do not retroactively delete resources or block edits to existing resources.
- Owners do not consume `max_staff`.
- Existing image-limit behavior remains unchanged.
- Use HTTP 422 and `subscription_limit_exceeded`.

## Review Focus

- Lowered limits do not block edits of existing resources. Owned by update endpoint tests.
- Concurrent creation cannot bypass a limit; restaurant locking and count ordering are owned by the service tests.
- Null values remain unlimited. Owned by the service endpoint tests.
- 0 blocks the next create. Owned by product/table/staff endpoint tests.
- `max_staff` ignores owners and counts only active non-owner memberships. Owned by member endpoint tests.

---

### Task 1: Add failing subscription limit tests

**Files:**
- Create: `backend/tests/Feature/Platform/SubscriptionLimitTest.php`

**Interfaces:**
- Produces `App\Support\SubscriptionLimitService`.
- Uses `subscription_limit_exceeded` 422 errors with fields `name`, `name`, and `email`.

- [ ] **Step 1: Write product limit test**

Create a plan with `max_products=1`, a restaurant with the plan, and one existing product. POST a second product and assert 422 `subscription_limit_exceeded`. Then set `max_products=null` and assert a second product is allowed.

- [ ] **Step 2: Write table limit test**

Create a plan with `max_tables=1`, a restaurant with the plan, and one existing table. POST a second table and assert 422 `subscription_limit_exceeded`.

- [ ] **Step 3: Write staff limit tests**

Create a plan with `max_staff=1`, a restaurant with the plan, and one active cashier. POST a second active member and assert 422 `subscription_limit_exceeded`. Update an inactive cashier to active and assert 422. Create an owner while no owner limit is enforced.

- [ ] **Step 4: Write unlimited and edit tests**

Create a plan with `max_products=null`, `max_tables=null`, `max_staff=null`; assert creates remain allowed. Lower all limits to `0` and assert existing products/tables/members can still update.

- [ ] **Step 5: Run tests and confirm RED**

Run the focused test using the explicit test-only SQLite environment. Expected: FAIL because the service and guards do not exist.

### Task 2: Implement central subscription limit service

**Files:**
- Create: `backend/app/Support/SubscriptionLimitService.php`

**Interfaces:**
- `ensureCanCreateProduct(Restaurant $restaurant): void`
- `ensureCanCreateTable(Restaurant $restaurant): void`
- `ensureCanCreateStaff(Restaurant $restaurant): void`
- `ensureCanActivateStaff(Restaurant $restaurant, RestaurantMember $member): void`

- [ ] **Step 1: Implement plan resolution and 0/null semantics**

Load `subscriptionPlan`. Return immediately for null. Throw `HttpResponseException` with `subscription_limit_exceeded`, 422, and `name` or `email`.
- [ ] **Step 2: Implement tenant counts**

Count MenuProduct, RestaurantTable, and active non-owner RestaurantMember rows by `restaurant_id`.

- [ ] **Step 3: Lock the restaurant row**

Inside `DB::transaction`, lock the restaurant and count before a create/activation mutation. The service methods may call the count inside a caller transaction.

### Task 3: Integrate limit guards

**Files:**
- Modify: `backend/app/Http/Controllers/Api/V1/MenuProductController.php`
- Modify: `backend/app/Http/Controllers/Api/V1/RestaurantTableController.php`
- Modify: `backend/app/Http/Controllers/Api/V1/RestaurantMemberController.php`

- [ ] **Step 1: Add failing endpoint tests before each guard**

The focused tests in Task 1 cover all endpoints.

- [ ] **Step 2: Guard product and table create**

Call the service before storing files or database rows. Use a transaction plus restaurant row lock when practical.

- [ ] **Step 3: Guard staff create and activation**

Guard active new members. In `update`, guard only when the next state is active and countable and the member was not already countable active.

- [ ] **Step 4: Run focused tests**

Expected: product/table/staff limit tests pass.

### Task 4: Add UI copy and final verification

**Files:**
- Modify: `frontend/src/lib/i18n.ts`
- Modify: `docs/development-roadmap.md`
- Modify: `docs/testing.md`

- [ ] **Step 1: Add Bangla copy for limit errors**

Add keys for product/table/staff limit and no hardcoded English in new UI.

- [ ] **Step 2: Update roadmap**

Mark subscription limit enforcement implemented.

- [ ] **Step 3: Run verification**

Run Pint, focused and full backend suites, frontend lint/typecheck/build, and `git diff --check`.
