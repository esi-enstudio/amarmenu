# Security

**Status:** Phase 1 baseline (implemented).

## Core controls
- **Tenant isolation (critical):** every tenant-owned query/action scoped by `restaurant_id` resolved from authenticated active membership. Client-supplied tenant/role is never trusted. `ResolveRestaurant` middleware sets tenant context and rejects missing/mismatched context (403) before member mutation. Policies/gates enforce permissions; cross-tenant access returns 403 (no data leak).
- **Auth:** Laravel Sanctum personal access tokens issued to the BFF. Next.js stores token in httpOnly SameSite=Lax cookie (`amarmenu_auth`, Secure in prod). Token never exposed to browser JS. Logout revokes token. Login rate-limited (5/min per email+IP).
- **Passwords:** hashed (Laravel default). Password reset via standard token flow (generic response to avoid account enumeration).
- **Validation:** Form Requests for write endpoints; mass assignment guarded via `$fillable`/validated data only.
- **IDs:** UUIDs for externally exposed entities to reduce enumeration.
- **CORS / origin:** browser calls Next.js same-origin BFF only; Next.js proxies to Laravel over internal Docker network.
- **Secrets:** env vars only; `.env` files never committed; `.env.example` provided.
- **Network:** Postgres/Redis are not published to the host/public internet in Docker Compose.
- **Audit:** sensitive actions (approve/reject/suspend restaurant, member create/update/delete) recorded in `audit_logs`.

## Public endpoints
Only health, public restaurant profile (by slug), and auth register/login/forgot/reset are public; all others require auth + authorization.

## Deferred (later phases)
File upload hardening, realtime channel auth, payment verification workflow, backups/restore drills, monitoring/alerting, CSP/rate-limit tuning.

## Phase 2 menu controls
Menu CRUD requires `menu.manage`; cross-tenant category/product IDs return 404/403 and cannot mutate another restaurant's data. Product images are validated as images (max 5 MB), stored under tenant-specific paths, and deleted when the product is removed or image replaced.
