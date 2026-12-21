# Payment Receiving Accounts — Design

## Intent

Restaurant owners submitting a manual subscription payment need to see where to send the money (bKash, Nagad, or bank transfer). Platform super admins need to configure those receiving account details from the platform admin area.

## Scope

- One receiving account/details set per fixed payment method: `bKash`, `Nagad`, `bank_transfer`.
- Super admin can view and update the settings.
- Restaurant owners see the receiving details for the selected payment method inside the **Submit a payment** section.
- Existing payment submission, verification, and amount validation behavior stays unchanged.

## Non-goals

- Multiple receiving accounts per method.
- Online payment gateways or automatic payment matching.
- Converting other preview sections on `/platform-admin/settings` to live settings.

## Data Model

Add a singleton `platform_settings` table and `PlatformSetting` model with nullable fields:

- `bkash_number` (11 digits when present)
- `nagad_number` (11 digits when present)
- `bank_name`
- `bank_account_name`
- `bank_account_number`
- `bank_branch` (optional)
- `payment_instructions` (optional text shown with the payment details)
- timestamps

No account details are seeded; unconfigured methods return empty/null values and the UI shows a clear "not configured" message instead of a fake number.

## API

- `GET /api/v1/platform/settings` — super admin only; returns the current payment receiving settings.
- `PATCH /api/v1/platform/settings` — super admin only; validates and updates the settings and writes an audit log (`platform_settings.updated`). bKash/Nagad numbers, when present, must be exactly 11 digits.
- `GET /api/v1/restaurants/{restaurant}/subscription` — include a sanitized `payment_accounts` object containing the receiving details for `bkash`, `nagad`, and `bank_transfer` alongside the existing subscription data.

Authorization uses the existing `managePlatform` policy for platform endpoints and tenant middleware/access checks for the subscription endpoint. Only receiving account data is exposed to restaurant users.

## Frontend

- `/platform-admin/settings`: replace the preview-only billing section with a real **Payment receiving accounts** form posted through a BFF route (`/api/platform/settings`) with CSRF-safe server-side cookie auth, validation messages inside the form, required-field markers, red error field highlighting, and old-value repopulation on validation errors. Other still-preview sections keep the PreviewBanner.
- `/dashboard/subscription`: add a **Pay to** details card inside **Submit a payment** that shows the selected method's account number and bank details/instructions. Switching the payment method updates the visible details; the server-rendered state uses the selected/preserved method. If the selected method has no configured details, show a clear fallback message.
- Reuse existing shells, `inputClass`, shared helpers, and the existing form-state pattern.

## Verification

- Backend feature tests for super-admin-only settings access, validation, persistence, audit logging, and subscription response exposing receiving accounts without leaking unrelated data.
- Frontend `npm run lint`, `npx tsc --noEmit`, `npm run build`, restoring generated artifacts afterward.
- Update `docs/api-specification.md` and `docs/database-schema.md`.
