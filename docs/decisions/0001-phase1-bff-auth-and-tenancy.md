# Decision 0001: Phase 1 BFF Auth and Tenancy

- **Date:** 2026-12-20
- **Status:** Accepted
- **Context:** PRD Phase 1 requires Next.js + Laravel API with strict tenant isolation and secure auth.

## Decision
1. **BFF proxy (Option 1).** Browser talks only to Next.js. Next.js server route handlers proxy to Laravel `/api/v1/*`. Laravel remains the single source of truth.
2. **Auth.** Laravel Sanctum personal access tokens issued for the BFF; token stored server-side in httpOnly SameSite=Lax cookie (`amarmenu_auth`, Secure in prod). Never exposed to browser JS. No browser-stored bearer token.
3. **Tenancy.** Shared DB, row-scoped by `restaurant_id`. Tenant resolved from authenticated active membership; client-supplied tenant/role never trusted. Permission map + Laravel Policies/Gates.
4. **Infra.** Docker Compose: nginx, frontend, backend, postgres, redis, queue, scheduler. Postgres/Redis internal-only. Reverb deferred to Phase 4.
5. **Registration.** Admin approval required by default (`RESTAURANT_AUTO_APPROVE=false`).

## Consequences
- Slight proxy overhead, but simpler/safer CORS-CSRF posture and clean separation.
- BFF layer must carefully forward status codes and never leak tokens.
- Realtime deferred; Redis provisioned now for future queue/cache/realtime.
