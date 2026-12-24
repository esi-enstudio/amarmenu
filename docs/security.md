# Security

**Status:** Phases 1–6 implemented in code. Realtime remains disabled until its manual deployment/security gates pass.

## Core controls
- **Tenant isolation (critical):** every tenant-owned query/action scoped by `restaurant_id` resolved from authenticated active membership. Client-supplied tenant/role is never trusted. `ResolveRestaurant` middleware sets tenant context and rejects missing/mismatched context (403) before member mutation. Policies/gates enforce permissions; cross-tenant access returns 403 (no data leak).
- **Auth:** Laravel Sanctum personal access tokens issued to the BFF. Astro stores token in httpOnly SameSite=Lax cookie (`amarmenu_auth`, Secure in prod). Token never exposed to browser JS. Logout revokes token. Login rate-limited (5/min per email+IP).
- **Passwords:** hashed (Laravel default). Password reset via standard token flow (generic response to avoid account enumeration).
- **Validation:** Form Requests for write endpoints; mass assignment guarded via `$fillable`/validated data only.
- **IDs:** UUIDs for externally exposed entities to reduce enumeration.
- **CORS / origin:** browser API calls use the Astro same-origin BFF; the optional same-origin WSS connection carries generic staff hints only and cannot mutate application state.
- **Secrets:** env vars only; `.env` files never committed; `.env.example` provided.
- **Network:** Postgres/Redis are not published to the host/public internet in Docker Compose.
- **Audit:** sensitive actions (approve/reject/suspend restaurant, member create/update/delete) recorded in `audit_logs`.

## Public endpoints
Health, public restaurant profile/menu, auth register/login/forgot/reset, active table lookup/QR, guest cart and checkout, and token-protected order tracking are public. Staff table/order endpoints require authentication, tenant context, and policy authorization.

## Phase 3 guest cart and order controls
- Laravel issues `amarmenu_cart` as HttpOnly, SameSite=Lax, path `/`, max-age `604800`, Secure in production. The Astro BFF reads Laravel's `Set-Cookie` server-side and sets the browser cookie using matching attributes.
- Browser JavaScript cannot read the cart token. The BFF reads the cookie server-side and forwards its value to Laravel as `X-Cart-Token`; cart tokens are never returned in API/BFF JSON.
- Cart lookup is scoped to the active restaurant and unexpired cart; dine-in carts require an active table in that restaurant. Product availability and totals are checked by Laravel.
- Checkout is limited to 10 requests per minute and uses counter-pay. Public tracking requires the separate order tracking token and omits `customer_phone` and `note`; staff views are tenant-authorized.
- Public tracking tokens are bearer credentials that remain non-expiring and non-revocable in this phase. Tokenized tracking/receipt HTML responses and the public receipt API use `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and `X-Content-Type-Options: nosniff`. The tracking JSON BFF response preserves `no-store` and also sets the two security headers; no customer tracking channel is created.
- QR codes link to `/t/{code}`. Inactive/unknown table codes are not usable for public table ordering.

Online payment, delivery, discounts, inventory, and order editing remain out of scope.

## Phase 6 realtime and outbox controls
- Every order/workflow/bill/payment/refund outbox row is written inside the source domain transaction. A database-queue worker publishes a minimal generic hint only; no event payload carries status, customer data, payment/refund values, or free-form notes. WebSocket events may only trigger an authorized read-only poll and never a mutation.
- Private channel authorization resolves the exact restaurant and checks active membership plus the audience permission. Realtime user auth requires an active staff membership. Same-origin Astro BFF routes use the HttpOnly authentication cookie server-side; neither the token nor `REVERB_APP_SECRET` is exposed to browser code.
- Reverb delivery is disabled by default. Keep `REALTIME_ENABLED=false` until the interactive cookie-jar, public WSS, signed server-publish, actual proxy-routing, and active-connection revocation checks pass.
- Customer tracking remains HTTP polling only. Its token must never appear in application logs, access-log request targets, referrers, or error messages. The isolated local-staging Nginx format logs `$uri` (without a query string); production access logging has not been changed or accepted in this task and must be fixed/verified before exposing tracking URLs.
- The default `nginx/default.conf` currently routes `/api` to Laravel and logs the full `$request`; this does not meet the Astro BFF routing or tracking-token log-redaction requirements. Do not enable production realtime until the separately authorized production proxy configuration corrects and verifies these controls.

## Deferred and unsequenced security work
Production monitoring/alerting, backup/restore drills, and other security hardening remain deferred until a separate reviewed proposal.

## Phase 2 menu controls
Menu CRUD requires `menu.manage`; cross-tenant category/product IDs return 404/403 and cannot mutate another restaurant's data. Product images are validated as images (max 5 MB each), stored under tenant-specific paths, and deleted when removed or when the product is deleted. Laravel enforces each restaurant plan's image-per-product limit (minimum 1, configurable per plan) and feature flags (`variable_products`, `product_gallery`); client-side limits are only for UX.
