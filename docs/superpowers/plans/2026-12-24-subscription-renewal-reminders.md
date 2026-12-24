# Subscription Renewal Reminders Implementation Plan

> **For agentic workers:** REQUIRED SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add deduplicated daily subscription expiry reminders for restaurant owners using existing database notifications.

**Architecture:** A scheduled Artisan command calculates 30/7/1/0-day thresholds from persisted expiry timestamps, sends a new database notification to active owners, and deduplicates with a deterministic reminder key. The existing dashboard notification API and shell render the reminder and link to subscription billing.

**Tech Stack:** Laravel 13, Pest, database notifications, Laravel scheduler, Astro, TypeScript, existing i18n.

**Spec:** `docs/superpowers/specs/2026-12-24-subscription-renewal-reminders-design.md`

## Global Constraints

- Do not enforce subscription limits or automatically suspend restaurants.
- Do not add email/SMS dependencies.
- Use active owner memberships only.
- Deduplicate each threshold for one expiry timestamp.
- Keep new UI copy in Bangla translation data.
- Run tests with the repository's explicit test-only backend environment.

## Review Focus

- An expiry at exactly 30/7/1/0 remaining days sends one reminder, while an ineligible day sends none. Owned by the command test.
- A second scheduler run does not create duplicate reminders. Owned by the dedupe test.
- Only active owners receive reminders; inactive owners and non-owner members receive none. Owned by the recipient test.
- Renewing to a later expiry starts a new notification cycle for that expiry timestamp. Owned by the expiry-cycle test.
- A missing or past expiry does not send reminders; an expired state beyond the 0-day threshold stays silent after expiry. Owned by the command test.

---

### Task 1: Add failing renewal reminder tests

**Files:**
- Create: `backend/tests/Feature/Platform/SubscriptionRenewalReminderTest.php`
- Modify: `backend/app/Console/Commands/.gitkeep` no-op not needed

**Interfaces:**
- Produces: notification class `App\Notifications\SubscriptionRenewalReminder`.
- Produces: command `subscription:send-renewal-reminders`.
- Produces notification data keys: `type`, `restaurant_id`, `restaurant_name`, `plan_name`, `subscription_expires_at`, `reminder_key`, `days_remaining`.

- [ ] **Step 1: Write tests for threshold delivery and silence outside thresholds**

Create a focused feature test with four restaurants expiring exactly 30, 7, 1, and 0 days in the future. Create one active owner each and assert four reminders are created after running the command. Add one restaurant expiring 29 days in the future and assert it gets no reminder.

- [ ] **Step 2: Write tests for active-owner recipients and expiry-cycle dedupe**

Assert inactive owner and manager memberships receive no notification. Run the command twice for the same 7-day expiry and assert one notification remains. Renew the restaurant expiry to a later timestamp and run again to assert a new reminder key creates one notification for the new expiry cycle.

- [ ] **Step 3: Run the focused test and confirm it fails**

Run:

```bash
docker compose run --rm --no-deps \
  -e APP_ENV=testing \
  -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
  -e APP_MAINTENANCE_DRIVER=file \
  -e BCRYPT_ROUNDS=4 \
  -e BROADCAST_CONNECTION=null \
  -e CACHE_STORE=array \
  -e DB_CONNECTION=sqlite \
  -e DB_DATABASE=:memory: \
  -e DB_URL= \
  -e LOG_CHANNEL=stderr \
  -e MAIL_MAILER=array \
  -e QUEUE_CONNECTION=sync \
  -e SESSION_DRIVER=array \
  -e PULSE_ENABLED=false \
  -e TELESCOPE_ENABLED=false \
  -e NIGHTWATCH_ENABLED=false \
  backend php artisan test tests/Feature/Platform/SubscriptionRenewalReminderTest.php
```

Expected: FAIL because the notification class and command do not exist.

### Task 2: Implement notification and reminder command

**Files:**
- Create: `backend/app/Notifications/SubscriptionRenewalReminder.php`
- Create: `backend/app/Console/Commands/SendSubscriptionRenewalReminders.php`
- Modify: `backend/routes/console.php`

**Interfaces:**
- `SubscriptionRenewalReminder` extends `Illuminate\Notifications\Notification`, delivers only on `database`, and emits the interface data keys listed in Task 1.
- `SendSubscriptionRenewalReminders` signature is `subscription:send-renewal-reminders`.
- Scheduler runs the command once daily at `08:00`.

- [ ] **Step 1: Implement the notification class**

Add `SubscriptionRenewalReminder` with restaurant, expiry, and days remaining fields. Set `type` to `subscription.renewal_reminder`.

- [ ] **Step 2: Implement deterministic dedupe and threshold selection**

Use full-day remaining values computed from the start of the current day and the start of the expiry date. Eligible values are `[30, 7, 1, 0]`; past expiries are excluded. Build `reminder_key` from the UUID restaurant ID, expiry ISO date, and threshold. Check the active owner's notifications for `data->reminder_key` before sending.

- [ ] **Step 3: Register the command and schedule**

Register the command by class or discover it in Laravel's console bootstrap. Schedule `subscription:send-renewal-reminders` at `08:00` daily.

- [ ] **Step 4: Run the focused test**

Expected: threshold, recipient, and dedupe tests pass.

### Task 3: Expose reminders in the restaurant notification API

**Files:**
- Modify: `backend/app/Http/Controllers/Api/V1/RestaurantNotificationController.php`
- Modify: `backend/tests/Feature/Restaurant/RestaurantNotificationTest.php`

**Interfaces:**
- Add `subscription.renewal_reminder` to `NOTIFICATION_TYPES`.
- Serialize `days_remaining` and `reminder_key` in notification items.

- [ ] **Step 1: Add a failing API test**

Assert an owner can list a renewal reminder for their restaurant and cannot list one from another restaurant.

- [ ] **Step 2: Update the allowlist and serializer**

Add the notification type and fields so the existing dashboard shell can render it.

- [ ] **Step 3: Run the focused notification tests**

Run the existing restaurant notification test plus the renewal reminder test.

### Task 4: Add dashboard rendering and Bangla copy

**Files:**
- Modify: `frontend/src/components/DashboardShell.astro`
- Modify: `frontend/src/lib/i18n.ts`
- Modify: `frontend/src/lib/types.ts`

**Interfaces:**
- Renewal reminder link targets `/dashboard/subscription?restaurant=<id>#payment-history`.
- Copy covers 30/7/1/0 days and includes the expiry date.
- `NotificationItem` includes `days_remaining`.

- [ ] **Step 1: Add failing or existing frontend verification**

No snapshot harness is established for this shell; rely on typecheck/build plus backend notification coverage.

- [ ] **Step 2: Implement rendering**

Render the reminder title and description distinctly from payment activity. Link it to the subscription page.

- [ ] **Step 3: Add English/Bangla i18n entries**

Add every new user-facing key used by the shell.

- [ ] **Step 4: Run frontend checks**

Run `npm run lint`, `npx tsc --noEmit`, and `npm run build`.

### Task 5: Document and verify the reminder workflow

**Files:**
- Modify: `docs/development-roadmap.md`
- Modify: `docs/testing.md`

- [ ] **Step 1: Update roadmap status**

Mark renewal reminders implemented and leave subscription limit enforcement deferred.

- [ ] **Step 1: Add test command documentation**

Document the focused renewal test and daily schedule in `docs/testing.md`.

- [ ] **Step 2: Run final verification**

Run Pint for changed PHP files, the focused backend tests, full backend suite, frontend lint/typecheck/build, and `git diff --check`.
