# Subscription Limit Enforcement Design

## Intent

Enforce the limits already stored on subscription plans at Laravel mutation
boundaries, so browsers cannot bypass plan restrictions.

## Goals

- Enforce `max_products` before creating a menu product.
- Enforce `max_tables` before creating a restaurant table.
- Enforce `max_staff` when creating or activating a non-owner active staff
  membership.
- Treat `null` as unlimited and a numeric `0` as no resources allowed.
- Return the existing API envelope with `subscription_limit_exceeded` and an
  HTTP 422 field-specific error.
- Preserve existing behavior for updates that do not change resource counts.
- Keep expired/suspended-subscription handling separate; this work enforces the
  restaurant's assigned plan limits regardless of expiry.

## Non-goals

- Automatic suspension or restriction on expiry.
- Billing or payment changes.
- Retroactive deletion of resources that exceed a newly lowered plan limit.
- Applying `max_staff` to owners.

## Approaches

1. **Central Laravel limit service at mutation boundaries (chosen).** It
   resolves the assigned plan, locks the restaurant row where practical,
   counts existing tenant resources, and throws the standard structured 422
   response before mutation.
2. **Astro/BFF-only checks.** Rejected because browser calls can bypass the
   BFF and the Laravel source of truth would remain unenforced.
3. **Middleware-wide restriction.** Rejected because it would block unrelated
   reads and mutations and duplicate resource-count semantics.

## Behavior

- Product limit counts all non-trashed `MenuProduct` rows for the restaurant.
- Table limit counts all non-deleted `RestaurantTable` rows for the restaurant.
- Staff limit counts active `RestaurantMember` rows whose role is not `owner`.
- Updating an inactive staff member to active, or changing an active member
  into a countable staff role, is checked before save.
- Existing resources remain editable after a plan is lowered.
