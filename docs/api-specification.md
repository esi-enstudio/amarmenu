# API Specification

**Status:** Phase 1 (implemented). Base URL: `/api/v1`. JSON only.

## Response envelope
Success:
```json
{ "data": <payload|null>, "meta": <object|null>, "errors": null }
```
Error:
```json
{ "data": null, "meta": null, "errors": [ { "code": "string", "message": "string", "field": "string?" } ] }
```
Validation errors use HTTP 422 with one entry per field. Auth 401, forbidden 403, not found 404, conflict 409, rate limit 429.

## Auth (BFF-facing; token held server-side by Next.js)
- `POST /auth/register` — body: `{name,email,phone?,password,password_confirmation,restaurant_name,restaurant_slug?}`. Creates user + restaurant (pending by default) + owner membership in a transaction. 201 `{data:{user,restaurant,token}}` (token consumed by BFF, never exposed to browser).
- `POST /auth/login` — `{email,password}`. 200 `{data:{user,token}}`. Rate-limited (5 attempts/min/email+IP).
- `POST /auth/logout` — auth required. Revokes current token. 200.
- `GET /auth/me` — auth required. 200 `{data:{user,memberships:[{restaurant_id,role,status,restaurant:{id,name,slug,status}}]}}`.
- `POST /auth/refresh` — auth required. Rotates token. 200 `{data:{token}}`.
- `POST /auth/forgot-password` — `{email}`. 200 generic message.
- `POST /auth/reset-password` — `{token,email,password,password_confirmation}`. 200/422.

## Restaurants
- `POST /restaurants` — auth. Create restaurant (pending) + owner membership. 201.
- `GET /restaurants` — super admin only (paginated). 200.
- `GET /restaurants/{slug}` — public restaurant profile. 200/404.
- `PATCH /restaurants/{id}` — owner or super admin. 200.

## Platform admin
- `POST /platform/restaurants/{id}/approve` — super admin. 200.
- `POST /platform/restaurants/{id}/reject` — super admin. 200.
- `POST /platform/restaurants/{id}/suspend` — super admin. 200.

## Members (tenant-scoped, requires `tenant` middleware)
- `GET /restaurants/{restaurant}/members` — active membership + `restaurant.members.view`. 200.
- `POST /restaurants/{restaurant}/members` — `restaurant.members.manage`. 201.
- `PATCH /restaurants/{restaurant}/members/{member}` — `restaurant.members.manage`. 200.
- `DELETE /restaurants/{restaurant}/members/{member}` — `restaurant.members.manage`; cannot remove last active owner (409). 200.

## Health
- `GET /health` — 200 `{data:{status:"ok"},meta:null,errors:null}`.

## Notes
- Tenant context resolved from authenticated active membership; `restaurant_id`/role in client payload is never trusted for authorization.
- `X-Restaurant-Id` header, when present, must match route restaurant or request is rejected (403).
- Tenant mismatch / cross-tenant access is rejected (403) without leaking target membership data.
- Pagination: `meta` includes `current_page, per_page, total` when applicable.

## Phase 2: Menu management & public menu
Tenant management routes require `auth:sanctum` + `tenant` middleware and `menu.manage` permission (owner/manager).

- `GET /restaurants/{restaurant}/menu-categories` — list categories. 200.
- `POST /restaurants/{restaurant}/menu-categories` — `{name,description?,sort_order?,is_active?}`. 201.
- `PATCH /restaurants/{restaurant}/menu-categories/{category}` — partial update. 200.
- `DELETE /restaurants/{restaurant}/menu-categories/{category}` — 200.
- `GET /restaurants/{restaurant}/menu-products` — list products. 200.
- `POST /restaurants/{restaurant}/menu-products` — multipart or JSON: `{menu_category_id,name,description?,price,currency?,is_available?,sort_order?,image?}`. 201.
- `PATCH /restaurants/{restaurant}/menu-products/{product}` — partial update; `remove_image=true` deletes current image. 200.
- `DELETE /restaurants/{restaurant}/menu-products/{product}` — deletes product and stored image. 200.
- `GET /restaurants/{slug}/menu` — public browse-only menu (active restaurant only); active categories with available products. 200/404.
