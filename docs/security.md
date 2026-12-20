# Security

**Status:** Phase 1 baseline.

## Core controls
- **Tenant isolation (critical):** every tenant-owned query scoped by `restaurant_id` resolved from authenticated active membership. Client-supplied tenant/role is never trusted. Policies/gates enforce permissions; cross-tenant access returns 403/404.
- **Auth:** Laravel Sanctum personal access tokens issued to the BFF. Next.js stores token in httpOnly SameSite=Lax cookie (`amarmenu_auth`, Secure in prod). Token never exposed to browser JS. Logout revokes token. Login rate-limited.
- **Passwords:** hashed (Laravel default bcrypt/argon). Password reset via standard token flow.
- **Validation:** Form Requests for all write endpoints; mass assignment guarded via `$fillable`/validated data only.
- **IDs:** UUIDs for externally exposed entities to reduce enumeration.
- **CORS:** restricted to frontend origin; browser does not call Laravel directly (BFF).
- **Secrets:** env vars only; `.env` files never committed; `.env.example` provided.
- **Network:** Postgres/Redis not published to public internet in Docker Compose.
- **Audit:** sensitive actions (approve/reject/suspend restaurant, member/role changes) recorded in `audit_logs`.

## Public endpoints
Only health and public restaurant profile (by slug) and auth endpoints are public; all others require auth + authorization. Rate limiting applied.

## Deferred (later phases)
File upload hardening, realtime channel auth, payment verification workflow, backups/restore drills, monitoring/alerting.
