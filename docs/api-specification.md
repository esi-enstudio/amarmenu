# API Specification

**Status:** Phase 1. Base URL: `/api/v1`. JSON only.

## Response envelope
Success:
```json
{ "data": <payload|null>, "meta": <object|null>, "errors": null }
```
Error:
```json
{ "data": null, "meta": null, "errors": [ { "code": "string", "message": "string", "field": "string?" } ] }
```
Validation errors use HTTP 422 with one entry per field. Auth 401, forbidden 403, not found 404, invalid state/conflict 409/422 (documented per endpoint).

## Auth (BFF-facing; token held server-side by Next.js)
- `POST /auth/register` — body: `{name,email,phone?,password,password_confirmation,restaurant_name,restaurant_slug?}`. Creates user + pending restaurant + owner membership (transaction). 201 `{data:{user,restaurant,token}}` (token consumed by BFF, never exposed to browser).
- `POST /auth/login` — `{email,password}`. 200 `{data:{user,token}}`.
- `POST /auth/logout` — auth required. Revokes current token. 200.
- `GET /auth/me` — auth required. 200 `{data:{user,memberships:[{restaurant_id,role,status,restaurant:{id,name,slug,status}}]}}`.
- `POST /auth/refresh` — auth required. Rotates token. 200 `{data:{token}}`.
- `POST /auth/forgot-password` — `{email}`. 200 generic message.
- `POST /auth/reset-password` — `{token,email,password,password_confirmation}`. 200.

## Restaurants
- `POST /restaurants` — auth. Create restaurant (pending) + owner membership. 201.
- `GET /restaurants` — super admin. Paginated list. 200.
- `GET /restaurants/{slug}` — public-safe restaurant profile. 200/404.
- `PATCH /restaurants/{id}` — owner or super admin. 200.
- `POST /platform/restaurants/{id}/approve` — super admin. 200.
- `POST /platform/restaurants/{id}/reject` — super admin. 200.
- `POST /platform/restaurants/{id}/suspend` — super admin. 200.

## Members (tenant-scoped)
- `GET /restaurants/{restaurant}/members` — requires active membership + permission `restaurant.members.view`.
- `POST /restaurants/{restaurant}/members` — requires `restaurant.members.manage`.
- `PATCH /restaurants/{restaurant}/members/{member}` — requires `restaurant.members.manage`.
- `DELETE /restaurants/{restaurant}/members/{member}` — requires `restaurant.members.manage`.

## Health
- `GET /health` — 200 `{data:{status:"ok"},meta:null,errors:null}`.

## Notes
- Rate limiting on auth endpoints.
- Tenant context resolved from authenticated membership; `restaurant_id`/role in client payload is not trusted for authorization.
- Pagination: `meta` includes `current_page, per_page, total` when applicable.
