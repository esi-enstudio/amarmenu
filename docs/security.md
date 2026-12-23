# Security

**Status:** Phases 1–3 implemented.

## Core controls
- **Tenant isolation (critical):** every tenant-owned query/action scoped by `restaurant_id` resolved from authenticated active membership. Client-supplied tenant/role is never trusted. `ResolveRestaurant` middleware sets tenant context and rejects missing/mismatched context (403) before member mutation. Policies/gates enforce permissions; cross-tenant access returns 403 (no data leak).
- **Auth:** Laravel Sanctum personal access tokens issued to the BFF. Astro stores token in httpOnly SameSite=Lax cookie (`amarmenu_auth`, Secure in prod). Token never exposed to browser JS. Logout revokes token. Login rate-limited (5/min per email+IP).
- **Passwords:** hashed (Laravel default). Password reset via standard token flow (generic response to avoid account enumeration).
- **Validation:** Form Requests for write endpoints; mass assignment guarded via `$fillable`/validated data only.
- **IDs:** UUIDs for externally exposed entities to reduce enumeration.
- **CORS / origin:** browser calls Astro same-origin BFF only; Astro proxies to Laravel over internal Docker network.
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
- QR codes link to `/t/{code}`. Inactive/unknown table codes are not usable for public table ordering.

Online payment, realtime order updates, receipts, delivery, discounts, inventory, order editing, and status transitions are not implemented in Phase 3.

## Deferred (later phases)
File upload hardening, realtime channel auth, payment verification workflow, backups/restore drills, monitoring/alerting, CSP/rate-limit tuning.

## Phase 2 menu controls
Menu CRUD requires `menu.manage`; cross-tenant category/product IDs return 404/403 and cannot mutate another restaurant's data. Product images are validated as images (max 5 MB each), stored under tenant-specific paths, and deleted when removed or when the product is deleted. Laravel enforces each restaurant plan's image-per-product limit (minimum 1, configurable per plan) and feature flags (`variable_products`, `product_gallery`); client-side limits are only for UX.
