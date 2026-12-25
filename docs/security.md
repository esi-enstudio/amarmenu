# Security

**Status:** Phases 1–6 implemented in code. Realtime remains disabled until its manual deployment/security gates pass.

## Core controls
- **Tenant isolation (critical):** every tenant-owned query/action scoped by `restaurant_id` resolved from authenticated active membership. Client-supplied tenant/role is never trusted. `ResolveRestaurant` middleware sets tenant context and rejects missing/mismatched context (403) before member mutation. Policies/gates enforce permissions; cross-tenant access returns 403 (no data leak).
- **Auth:** Laravel Sanctum personal access tokens issued to the BFF. Astro stores token in httpOnly SameSite=Lax cookie (`amarmenu_auth`, Secure in prod). Token never exposed to browser JS. Tokens expire after 7 days (`SANCTUM_EXPIRATION=10080`); when `/auth/me` returns 401 the BFF clears the auth cookie and redirects to `/login` without a redirect loop. Logout revokes the token. Login rate-limited (5/min per email+IP).
- **Passwords:** hashed (Laravel default). Password reset via standard token flow (generic response to avoid account enumeration). A successful reset revokes all existing Sanctum tokens for the user.
- **Owner role protection:** managers (`restaurant.members.manage`) cannot create, update, demote, deactivate, or remove owner memberships; only an active owner or super admin can assign or change the owner role.
- **Rate limits and client IP:** auth register (`10/min`), forgot-password (`5/min`), reset-password (`10/min`), profile/refresh (`30/min`), account availability (`30/min`), cart writes (`30-120/min`), restaurant creation (`20/min`), login (`5/min` per identifier+IP), checkout and reviews (`10/min`) are throttled with a standard 429 envelope. The API trusts internal container proxies (`TRUSTED_PROXIES`) and resolves the real client IP from `X-Forwarded-For`; edge Nginx configs overwrite `X-Forwarded-For` with `$remote_addr`, and the Astro BFF forwards the validated client IP in `X-Forwarded-For` so limits never key on the BFF or Nginx container IP.
- **Validation:** Form Requests for write endpoints; mass assignment guarded via `$fillable`/validated data only.
- **IDs:** UUIDs for externally exposed entities to reduce enumeration.
- **CORS / origin:** browser API calls use the Astro same-origin BFF; the optional same-origin WSS connection carries generic staff hints only and cannot mutate application state.
- **Secrets:** env vars only; `.env` files never committed; `.env.example` provided. Root/backend/frontend Docker build contexts exclude local `.env` files, installed dependencies, generated caches/logs, and uploaded files.
- **Network:** Postgres/Redis are not published to the host/public internet in Docker Compose.
- **Audit:** sensitive actions (approve/reject/suspend restaurant, member create/update/delete) recorded in `audit_logs`.

## Public endpoints
Health, public restaurant profile/menu, auth register/login/forgot/reset, active table lookup/QR, guest cart and checkout, and token-protected order tracking are public. The public restaurant profile is served only for active restaurants and returns a public-safe field set (contact, branding, currency/timezone) without internal status, subscription, or approval fields. Staff table/order endpoints require authentication, tenant context, and policy authorization. Subscription payment-account details and payment history require `restaurant.manage`; other active members only see plan and expiry.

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
- Customer tracking remains HTTP polling only. Its token must never appear in application logs, access-log request targets, referrers, or error messages. The development, local-staging, and production-container Nginx access-log formats use `$uri` and omit query-bearing request variables and Referer.
- The root development and production-container proxy configs route `/api/v1/**` to Laravel and `/api/**` to Astro. The production container config prepares `/app/**` for private Reverb and fails closed if that upstream is unavailable. The host TLS-ingress example is a template, not an installed configuration. Do not enable production realtime until the actual ingress and every log layer are verified.
- Local config tests prove repository-owned Nginx routing/log format contracts only. They do not prove the live VPS ingress, CDN, TLS termination, access logs outside this repository, or WSS.

## Operational security gates
- Keep production secrets in externally supplied environment files or an approved secret manager. Production Compose requires digest-pinned images and has no source bind mounts; it binds only the Nginx gateway to loopback and keeps PostgreSQL/Redis on an internal network.
- Backups must be encrypted, stored outside the repository and host failure domain, access-controlled, and restore-tested against an isolated scratch database. Never verify restore procedures against production data or volumes.
- Keep `REALTIME_ENABLED=false` until interactive browser cookie attributes, actual public HTTPS/WSS routing, signed server publishing, origin restrictions, access revocation, and token-safe logging on all deployed proxy layers have passed.
- Production monitoring/alert delivery and backup/restore drills remain pending until run and recorded in the deployment environment.

## Phase 2 menu controls
Menu CRUD requires `menu.manage`; cross-tenant category/product IDs return 404/403 and cannot mutate another restaurant's data. Product images are validated as images (max 5 MB each), stored under tenant-specific paths, and deleted when removed or when the product is deleted. Laravel enforces each restaurant plan's image-per-product limit (minimum 1, configurable per plan) and feature flags (`variable_products`, `product_gallery`); client-side limits are only for UX.
