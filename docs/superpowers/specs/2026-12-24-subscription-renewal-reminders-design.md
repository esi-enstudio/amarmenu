# Subscription Renewal Reminders Design

## Intent

Notify active restaurant owners before their subscription expires and on the
expiration day, without introducing a new email/SMS dependency.

## Goals

- Send database notifications at 30, 7, 1, and 0 days before expiry.
- Notify active owner memberships for each restaurant with a subscription expiry.
- Deduplicate reminders for the same expiry timestamp and threshold.
- Reuse the existing dashboard notification bell and Bangla i18n system.
- Run the reminder job daily through Laravel scheduler.

## Non-goals

- Email or SMS delivery.
- Subscription limit enforcement.
- Restricting or suspending restaurants automatically.
- Platform-admin reminders.
- Renewal or payment workflow changes.

## Approach

Add a `subscription:send-renewal-reminders` Artisan command that queries
restaurants with an expiry timestamp and sends a database notification to each
active owner. A reminder is eligible only when its remaining full-day window
matches 30, 7, 1, or 0. The notification data includes a deterministic
`reminder_key` containing the restaurant ID, expiry timestamp, and threshold.
The command checks for that key across the owner's existing database
notifications before sending, making repeated scheduler runs idempotent.

Use the existing restaurant notification endpoint and DashboardShell renderer.
Add `subscription.renewal_reminder` to the backend notification allowlist and
localized copy. The existing `/dashboard/subscription` payment-history link
remains the reminder action target.
