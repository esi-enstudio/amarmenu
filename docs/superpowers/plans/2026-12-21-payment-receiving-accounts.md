# Payment Receiving Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let super admins configure one receiving account/details per payment method and show the selected method's payment destination inside the restaurant **Submit a payment** section.

**Architecture:** Laravel owns a singleton `platform_settings` row and exposes super-admin-only GET/PATCH endpoints plus sanitized receiving accounts in the existing tenant-scoped subscription response. Astro renders the real settings form on `/platform-admin/settings` through a BFF route and displays method-specific details on `/dashboard/subscription` using the existing form-state cookie pattern.

**Tech Stack:** Laravel 13, PostgreSQL/SQLite tests, Sanctum policies, Astro 7 SSR, TypeScript, Tailwind CSS v4.

**Spec:** `docs/superpowers/specs/2026-12-21-payment-receiving-accounts-design.md`

## Global Constraints

- Laravel is the source of truth for validation, authorization, tenancy, and payment data.
- Super-admin settings endpoints require the existing `managePlatform` policy; non-super-admins receive 403.
- No fake/default account numbers: unconfigured methods return null/empty and the UI shows a clear "not configured" message.
- bKash/Nagad receiving numbers, when present, must be exactly 11 digits.
- Keep existing payment submission/verification behavior unchanged; do not add payment blocking based on settings.
- Validation errors render inside the relevant form section with `role="alert"`; invalid fields get red border/focus styling (`aria-invalid="true"`, `aria-describedby`).
- Preserve submitted values on validation failure via `stashFormState`/`consumeFormState`; never repopulate passwords or file inputs.
- Redirected `error`/`notice` messages are one-time only (global `Layout.astro` cleanup remains).
- Required fields use the existing red asterisk markup; optional fields in this feature do not.
- Do not add dependencies. Do not modify `dineflow/`. Do not commit changes; leave work uncommitted. Restore tracked `frontend/dist` and `frontend/.astro` after builds.

## Review Focus

- Direct `PATCH /platform/settings` with whitespace-only strings must normalize to null, not fail digit validation or store empty strings.
- Unauthorized platform users must not read receiving account numbers through any platform endpoint.
- Subscription response must expose only sanitized receiving details and never unrelated settings or other tenant data.
- Switching the payment method must show the matching destination details, and a method with missing settings must not render a stale number from another method.
- A validation error on the settings form must retain every submitted field value (including clearing a field back to blank) after redirect.

---

### Task 1: Store platform settings and expose super-admin GET/PATCH API

**Files:**
- Create: `backend/database/migrations/2026_12_21_130000_create_platform_settings_table.php`
- Create: `backend/app/Models/PlatformSetting.php`
- Create: `backend/app/Http/Resources/PlatformSettingResource.php`
- Create: `backend/app/Http/Requests/UpdatePlatformSettingRequest.php`
- Create: `backend/app/Http/Controllers/Api/V1/Platform/PlatformSettingController.php`
- Modify: `backend/routes/api_v1.php`
- Create: `backend/tests/Feature/Platform/PlatformSettingsTest.php`

**Interfaces:**
- `PlatformSetting::current(): self` returns the singleton row (creates an empty row when missing).
- `GET /api/v1/platform/settings` and `PATCH /api/v1/platform/settings` return `data` with flat keys: `bkash_number`, `nagad_number`, `bank_name`, `bank_account_name`, `bank_account_number`, `bank_branch`, `payment_instructions` (all string|null).
- `PATCH` request accepts any subset of those same nullable string keys; bKash/Nagad numbers use `digits:11`.
- Route registration is inside the existing authenticated `platform` prefix; controller calls `$this->authorize('managePlatform', Restaurant::class)` in both methods.

- [x] **Step 1: Write the migration and model**

Create the `platform_settings` table with UUID primary key, nullable `bkash_number`, `nagad_number`, `bank_name`, `bank_account_name`, `bank_account_number`, `bank_branch` strings and nullable `payment_instructions` text, plus timestamps. Add `down()` dropping the table.

`PlatformSetting` uses `HasUuids`, has `$fillable` for all seven fields, and implements:

```php
public static function current(): self
{
    return static::query()->first() ?? static::query()->create([]);
}
```

- [x] **Step 2: Write the failing settings API tests**

Create `PlatformSettingsTest` with `RefreshDatabase` and helper `actingAsUser(User $user): array` matching sibling platform tests.

Include:
- `test_non_super_admin_cannot_view_or_update_platform_settings`: regular user GET and PATCH both return 403 without changing the row.
- `test_super_admin_can_view_and_update_payment_receiving_settings`:
  - initial GET returns 200 with every flat field as null.
  - PATCH invalid phone values `['0171234567', '017123456789', '01712abc789']` on `bkash_number` returns 422 with `errors.0.field === 'bkash_number'`; repeat one invalid value for `nagad_number`.
  - PATCH valid flat payload (`bkash_number` `'01711111111'`, `nagad_number` `'01822222222'`, bank fields and instructions) returns 200 with the persisted values.
  - GET returns the same values.
  - `audit_logs` has `action = 'platform_settings.updated'` and `entity_type = PlatformSetting::class`.
  - PATCH whitespace-only nullable values clears them to null and GET reflects null.

- [x] **Step 3: Run the new test to verify it fails**

Run:

```bash
docker compose run --rm \
  -e APP_ENV=testing -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
  -e APP_MAINTENANCE_DRIVER=file -e BCRYPT_ROUNDS=4 -e BROADCAST_CONNECTION=null \
  -e CACHE_STORE=array -e DB_CONNECTION=sqlite -e DB_DATABASE=:memory: -e DB_URL= \
  -e MAIL_MAILER=array -e QUEUE_CONNECTION=sync -e SESSION_DRIVER=array \
  -e PULSE_ENABLED=false -e TELESCOPE_ENABLED=false -e NIGHTWATCH_ENABLED=false \
  backend php artisan test --filter=PlatformSettingsTest
```

Expected: failure because the route/controller does not exist.

- [x] **Step 4: Implement resource, request, controller, and routes**

- `PlatformSettingResource::toArray()` returns the seven flat fields.
- `UpdatePlatformSettingRequest::authorize()` returns `(bool) $this->user()?->is_super_admin`. `prepareForValidation()` trims string values and converts whitespace-only strings to null. Rules allow `sometimes`, `nullable`, `string`, max lengths (phone numbers `digits:11`, `bank_account_number` max 64, `bank_branch` max 255, `payment_instructions` max 2000). Override messages for invalid bKash/Nagad digits to identify the specific field.
- `PlatformSettingController::show()` authorizes, returns `ApiResponse::success(new PlatformSettingResource(PlatformSetting::current()))`.
- `PlatformSettingController::update(UpdatePlatformSettingRequest $request)` authorizes inside `DB::transaction`, updates the singleton, writes an audit log with `restaurant_id => null`, `action => 'platform_settings.updated'`, `entity_type => PlatformSetting::class`, `entity_id => $setting->id`, `metadata => ['changed' => array_keys($data)]`, and returns the updated resource.
- Add `Route::get('/settings', ...)` and `Route::patch('/settings', ...)` in `backend/routes/api_v1.php` within the authenticated platform group.

- [x] **Step 5: Re-run the focused test and Pint**

Run the `PlatformSettingsTest` command above, then:

```bash
cd backend && vendor/bin/pint --dirty --format agent
```

Expected: all `PlatformSettingsTest` tests pass and Pint exits 0.

---

### Task 2: Include sanitized payment accounts in subscription response

**Files:**
- Modify: `backend/app/Http/Controllers/Api/V1/RestaurantSubscriptionController.php`
- Modify: `backend/tests/Feature/Platform/PlatformPaymentTest.php`

**Interfaces:**
- `GET /api/v1/restaurants/{restaurant}/subscription` adds `payment_accounts` to `data`:
  - `bkash`: `['account_number' => string|null] | null`
  - `nagad`: `['account_number' => string|null] | null`
  - `bank_transfer`: `['bank_name' => string|null, 'account_name' => string|null, 'account_number' => string|null, 'branch' => string|null] | null`
  - `payment_instructions`: string|null

- [x] **Step 1: Add the failing subscription response test**

Add `test_subscription_response_includes_configured_payment_accounts` to `PlatformPaymentTest`:
- Create owner/restaurant via existing helper.
- Create/update singleton setting with `01711111111`, `01822222222`, bank name/account name/account number/branch, and instructions.
- GET subscription as owner returns 200 and asserts every nested `payment_accounts` value.
- Assert a second setting-less scenario (fresh test or delete setting fields) returns `payment_accounts.bkash` null and `payment_accounts.bank_transfer` null.

- [x] **Step 2: Run the test to verify it fails**

Run `PlatformPaymentTest` with the focused test environment; expected failure `payment_accounts` missing.

- [x] **Step 3: Implement the sanitized response mapping**

In `RestaurantSubscriptionController::show()`, load `PlatformSetting::current()` and add `payment_accounts` built as:
- bKash object only when `bkash_number` is non-empty.
- Nagad object only when `nagad_number` is non-empty.
- Bank transfer object only when at least one bank field is non-empty; include all four bank keys with null where unset.
- `payment_instructions` always included as nullable string.
Do not include timestamps or other settings.

- [x] **Step 4: Run focused platform tests and Pint**

Run `--filter='PlatformSettingsTest|PlatformPaymentTest'` with the test environment, then `cd backend && vendor/bin/pint --dirty --format agent`. Expected: both suites pass.

---

### Task 3: Add settings types, BFF route, and live super-admin settings form

**Files:**
- Modify: `frontend/src/lib/types.ts`
- Create: `frontend/src/pages/api/platform/settings.ts`
- Modify: `frontend/src/pages/platform-admin/settings.astro`
- Modify: `frontend/src/layouts/Layout.astro`
- Modify: `AGENTS.md`

**Interfaces:**
- Add `PlatformSettings` type with flat nullable string fields matching the API.
- BFF `POST /api/platform/settings` accepts hidden `intent=update_settings` and flat form fields, calls `PATCH /platform/settings`, stashes submitted values under form key `platform_settings` on failure, and redirects to `/platform-admin/settings` with `error` or `notice` (plus `error_field=<field>` when the API error includes `field`).
- Settings page consumes `platform_settings` form state via `consumeFormState`, renders the real form, and keeps preview-only sections with `PreviewBanner`.
- Global `Layout.astro` one-time cleanup clears `error`, `notice`, and `error_field` from the URL.

- [x] **Step 1: Add the `PlatformSettings` type**

Append to `frontend/src/lib/types.ts` a type with `bkash_number: string | null`, `nagad_number: string | null`, `bank_name: string | null`, `bank_account_name: string | null`, `bank_account_number: string | null`, `bank_branch: string | null`, `payment_instructions: string | null`.

- [x] **Step 2: Add the BFF settings route**

Create `frontend/src/pages/api/platform/settings.ts` following `plans.ts` style:
- Read `intent`; only accept `update_settings` (otherwise redirect with error).
- Build payload with `String(form.get(name) || '').trim()` for all seven fields; convert empty strings to null.
- `apiFetch(cookies, '/platform/settings', { method: 'PATCH', body: JSON.stringify(payload) })`.
- On non-2xx: `stashFormState(cookies, 'platform_settings', submittedValues)` and redirect with `?error=<first error message>` plus `&error_field=<error.field>` when present.
- On success: redirect with `?notice=Payment receiving accounts updated.`.
- Update `Layout.astro`'s URL cleanup loop to include `error_field` alongside `error` and `notice`, and update the `AGENTS.md` one-time-message instruction to mention `error_field`.

- [x] **Step 3: Convert settings page payment section to live**

In `platform-admin/settings.astro`:
- On `session.state === 'ok'`, `apiFetch<PlatformSettings>(Astro.cookies, '/platform/settings')`; capture `settings` and `loadError`.
- Consume old form values with `consumeFormState(Astro.cookies, 'platform_settings')` only when session state is ok; use `old.field ?? settings.field ?? ''` for each input so a cleared submitted value stays blank.
- Render error and notice near the top; render `loadError` as a `role="alert"` message. Read `errorField = Astro.url.searchParams.get('error_field')`.
- Add a real **Payment receiving accounts** section at top with a form posting to `/api/platform/settings`, hidden `intent`, optional fields for bKash number (`inputmode="numeric"`, `pattern="[0-9]{11}"`, `minlength="11"`, `maxlength="11"`, placeholder `01XXXXXXXXX`), Nagad number (same), bank name, bank account name, bank account number, bank branch, and payment instructions textarea. Include a Save button. Show validation error inside this section as `role="alert"`; when `errorField` matches an input's `name`, mark that input red with `border-error`/`focus:border-error`/`focus:ring-error/20`, `aria-invalid="true"`, and `aria-describedby` pointing to the error message id. Show existing `error` inside the form section.
- Keep the existing onboarding and billing preview cards below, but update the PreviewBanner wording/placement so it clearly applies only to those remaining preview sections.

- [x] **Step 4: Run frontend checks**

Run `cd frontend && npm run lint && npx tsc --noEmit && npm run build`. Restore generated files:

```bash
git checkout -- frontend/dist frontend/.astro
git clean -fdq frontend/dist
```

Expected: lint/tsc/build pass and `git status` shows only source changes.

---

### Task 4: Show selected payment destination in Submit a payment

**Files:**
- Modify: `frontend/src/lib/types.ts`
- Modify: `frontend/src/pages/dashboard/subscription.astro`

**Interfaces:**
- Add `SubscriptionPaymentAccounts` type for the nested `payment_accounts` response.
- Subscription loader captures `payment_accounts` into page state and renders method-specific **Pay to** details tied to the existing `method` select.

- [x] **Step 1: Add the payment accounts type**

Add `SubscriptionPaymentAccounts` matching Task 2 output (`bkash`, `nagad`, `bank_transfer`, `payment_instructions`). Add `payment_accounts?: SubscriptionPaymentAccounts | null` to `SubscriptionData` inside `subscription.astro`.

- [x] **Step 2: Render Pay-to details**

Inside the **Submit a payment** form section:
- Keep existing method select and add `data-payment-method`.
- Add a bordered **Pay to** info block after the method/amount grid and before Transaction ID.
- Render one block per method with `data-payment-details="bkash"`, `"nagad"`, `"bank_transfer"` and `hidden={method !== oldMethod}` for initial server state.
- For bKash/Nagad show the configured monospace `account_number` with a short instruction to send the plan amount; if missing show "bKash receiving number is not configured yet. Contact platform support." / Nagad equivalent.
- For bank transfer show each configured non-empty value (Bank, Account name, Account number, Branch) as a definition list; if none configured show "Bank transfer details are not configured yet. Contact platform support."
- Show `payment_instructions` when present (escaped text, preserve line breaks with `whitespace-pre-line`).

- [x] **Step 3: Toggle details when method changes**

Extend the existing `<script>` in `subscription.astro`: select `[data-payment-method]` and all `[data-payment-details]`; on `change`, set `hidden` on each detail block based on matching `data-payment-details === methodSelect.value`. Run once on load so server state and script agree.

- [x] **Step 4: Verify types and build**

Run `cd frontend && npm run lint && npx tsc --noEmit && npm run build`, then restore `frontend/dist` and `frontend/.astro` as in Task 3.

---

### Task 5: Update authoritative docs and run final verification

**Files:**
- Modify: `docs/api-specification.md`
- Modify: `docs/database-schema.md`
- Modify: `docs/development-roadmap.md`

- [x] **Step 1: Document the API and schema**

- `docs/api-specification.md`: document `GET/PATCH /platform/settings`, flat fields, super-admin-only access, 11-digit validation, and `payment_accounts` in subscription response.
- `docs/database-schema.md`: add `platform_settings` table fields.
- `docs/development-roadmap.md`: update platform settings note to say payment receiving accounts are implemented while other platform settings remain preview.

- [x] **Step 2: Run full relevant verification**

Run `docker compose run --rm backend php artisan migrate --force` for the local dev database, then run focused backend tests (`PlatformSettingsTest|PlatformPaymentTest|PlatformNotificationTest|PlatformPlanTest`) with the test-only env, Pint on dirty PHP files, and frontend `npm run lint && npx tsc --noEmit && npm run build`. Restore generated frontend files.

- [x] **Step 3: Review final diff**

Run `git status --short` and `git diff --stat`; confirm no generated artifacts, secrets, `dineflow/` changes, or unintended edits. Leave everything uncommitted.
