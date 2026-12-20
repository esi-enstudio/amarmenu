# API Specification

**Status:** Phases 1–3 implemented. Base URL: `/api/v1`. JSON only, except the public QR endpoint which returns SVG.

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

## Auth (BFF-facing; token held server-side by Astro)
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
- `POST /restaurants/{restaurant}/menu-products` — multipart or JSON: `{menu_category_id,name,description?,price,currency?,is_available?,sort_order?,image?}`. 201. When supplied, `currency` must match the restaurant currency.
- `PATCH /restaurants/{restaurant}/menu-products/{product}` — partial update; `remove_image=true` deletes current image. A supplied `currency` must match the restaurant currency. 200.
- `DELETE /restaurants/{restaurant}/menu-products/{product}` — deletes product and stored image. 200.
- `GET /restaurants/{slug}/menu` — public browse-only menu (active restaurant only); active categories with available products. 200/404.

The public page `/menu/{slug}` is browse-only and links to `/order/{slug}` to start a takeaway order.

## Phase 3: Tables, QR ordering, and orders

### Public endpoints
- `GET /public/tables/{code}` — resolve an active table and its active restaurant for QR ordering. 200/404.
- `GET /public/tables/{code}/qr` — return an SVG QR code linking to `/t/{code}`. Inactive or unknown table codes are rejected.
- `GET /public/restaurants/{slug}/cart` — read the cart for this restaurant.
- `POST /public/restaurants/{slug}/cart` — create or reuse a cart; body: `{fulfillment_type:"dine_in"|"takeaway",table_code?}`. Dine-in requires an active table code.
- `DELETE /public/restaurants/{slug}/cart` — delete the cart.
- `POST /public/restaurants/{slug}/cart/items` — add an available product and quantity to the cart.
- `PATCH /public/restaurants/{slug}/cart/items/{product}` — change a cart item's quantity.
- `DELETE /public/restaurants/{slug}/cart/items/{product}` — remove a cart item.
- `POST /public/restaurants/{slug}/orders` — place an order from a non-empty cart; optional body fields: `customer_name`, `customer_phone`, `note`. Uses counter-pay (payment at the restaurant counter) and is limited to 10 requests/minute.
- `GET /public/orders/{order_number}?token={tracking_token}` — read a tracked order using its tracking token. The public response omits `customer_phone` and `note`.

Cart reads, item changes, deletion, and checkout require `X-Cart-Token`; initial cart creation may omit it. Cart pricing and checkout reject legacy products whose currency differs from the restaurant currency with `422`; no currency conversion is performed. The Astro BFF reads the HttpOnly browser cookie and forwards the value server-to-server. Laravel creates `amarmenu_cart` as an HttpOnly, SameSite=Lax cookie with path `/`, max-age `604800`, and Secure in production. The BFF reads Laravel's `Set-Cookie` server-side and sets the browser cookie. Cart tokens are never returned in API/BFF JSON or exposed to JavaScript. The order `tracking_token` is distinct from the cart token; public tracking requires it.

Public tracking includes `customer_name` when present, but omits `customer_phone` and `note`.

The customer ordering page is `/order/{slug}` for takeaway and `/t/{code}` for dine-in. Successful checkout redirects to `/orders/{number}` with the tracking token.

### Authenticated staff endpoints
These routes require `auth:sanctum` and tenant context; Laravel policies enforce restaurant membership and role permissions.

- `GET /restaurants/{restaurant}/tables` — list tenant tables.
- `POST /restaurants/{restaurant}/tables` — create a table (owner/manager `tables.manage`).
- `PATCH /restaurants/{restaurant}/tables/{table}` — update a table (owner/manager `tables.manage`).
- `DELETE /restaurants/{restaurant}/tables/{table}` — delete a table (owner/manager `tables.manage`).
- `GET /restaurants/{restaurant}/orders` — list tenant orders for staff with order-view permission.
- `GET /restaurants/{restaurant}/orders/{order}` — show a tenant order for staff with order-view permission.

The Astro staff views are `/dashboard/tables`, `/dashboard/orders`, and `/dashboard/orders/{id}`. Staff order details may include customer phone and note; these fields are not returned by public tracking. Order views are read-only: order editing and status transitions are not implemented. Online payment, realtime updates, receipts, delivery, discounts, and inventory are deferred.
