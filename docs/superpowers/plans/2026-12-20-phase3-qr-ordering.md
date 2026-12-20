# Phase 3 QR Ordering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add tenant-safe QR tables, server-authoritative guest carts, counter-pay dine-in/takeaway orders, public tracking, and staff order views on top of the completed Phase 1/2 app.

**Architecture:** Laravel remains the source of truth for tables, carts, prices, order totals, and tenancy. Guests carry only two opaque httpOnly BFF cookies (`amarmenu_cart` and the existing `amarmenu_auth`); Laravel issues cart/tracking tokens, recalculates prices from `menu_products`, and scopes every tenant-owned row by `restaurant_id`. Next.js server components/actions and route handlers proxy to Laravel and render the public ordering flows and staff dashboard.

**Tech Stack:** Laravel 13.48 / PHP 8.5 host (Docker PHP 8.4 image), Sanctum 4.5, PostgreSQL, Next.js 16.5 App Router, TypeScript, Tailwind, Docker Compose, `endroid/qr-code` (QR SVG only, no stored images).

**Spec:** `docs/superpowers/specs/2026-12-20-phase3-qr-ordering-design.md`

## Global Constraints

- Laravel API base is `/api/v1`; every response uses `{data, meta, errors}`.
- Laravel 13, Next.js 16, BDT, and `Asia/Dhaka` defaults remain unchanged.
- Never trust client-supplied restaurant, table, role, price, currency, total, status, or fulfillment context for authorization/calculation.
- Staff endpoints require `auth:sanctum` + `tenant`; public endpoints derive restaurant only from slug/table code.
- Tenant-owned models use UUID PKs and `BelongsToRestaurant`; cross-tenant nested records return `404` when their existence must stay hidden.
- Sanctum token stays in httpOnly cookie `amarmenu_auth`; cart token stays in httpOnly cookie `amarmenu_cart`; neither is exposed to browser JS.
- Guest cart token is server-generated; tracking token is high-entropy and required for public tracking.
- No payment gateway, realtime updates, receipts, inventory, discounts, order editing, or status-transition endpoints in Phase 3.
- Follow existing PHPUnit-style tests (`extends TestCase`, `test_*` methods), despite Boost's Pest default: project convention wins.
- Run `vendor/bin/pint --dirty --format agent` after any PHP change before committing.
- Do not create documentation files except the Phase 3 doc updates named in Task 7.
- Confirm `endroid/qr-code` version/API with `composer show endroid/qr-code` and package docs before using it; add it only because the approved design explicitly allows a QR package.

## Review Focus

- Client-supplied `price`, `currency`, `total`, `restaurant_id`, `table_code`, or `fulfillment_type` on cart/order writes must be ignored and recalculated. Task 4 test: `test_order_placement_recalculates_totals_and_ignores_client_tampering`.
- Cross-tenant table/product/cart/order IDs must not reveal another tenant's data. Task 1 test: `test_user_cannot_manage_another_restaurants_tables`; Task 3 test: `test_cannot_add_product_from_another_restaurant`; Task 4 test: `test_staff_cannot_read_another_restaurants_orders`.
- Inactive tables, inactive restaurants, unavailable products, and expired carts must be treated as absent. Task 2 test: `test_public_table_lookup_rejects_inactive_or_unknown_code`; Task 3 test: `test_expired_cart_is_treated_as_absent`.
- A cart token presented in a different restaurant/table/fulfillment context must return `409 cart_context_mismatch` and trigger BFF cookie recovery. Task 3 test: `test_cart_context_mismatch_returns_409`; Task 5 route handler implements the recovery (frontend has no test harness; verified by lint/tsc/build).
- Tracking URLs are bearer secrets: invalid/cross-tenant tokens must return `404`, and public tracking must expose `customer_name` but omit `customer_phone` and `note`. Task 4 test: `test_public_tracking_requires_valid_token_and_omits_pii`.

---

## File structure

**Backend new**
- `app/Enums/FulfillmentType.php` — `DineIn = 'dine_in'`, `Takeaway = 'takeaway'`.
- `app/Enums/OrderStatus.php` — `Placed`, `Preparing`, `Ready`, `Served`, `Cancelled`.
- `app/Models/RestaurantTable.php`, `app/Models/Cart.php`, `app/Models/CartItem.php`, `app/Models/Order.php`, `app/Models/OrderItem.php`.
- `app/Support/CartPricing.php` — re-reads live products and returns `{items, subtotal, total, currency}`.
- `app/Support/OrderNumber.php` — generates `AM-{YYMMDD}-{6 uppercase alphanumeric}`.
- `app/Policies/RestaurantTablePolicy.php`, `app/Policies/OrderPolicy.php`.
- `app/Http/Requests/` — `StoreRestaurantTableRequest`, `UpdateRestaurantTableRequest`, `CreateCartRequest`, `AddCartItemRequest`, `UpdateCartItemRequest`, `PlaceOrderRequest`.
- `app/Http/Resources/` — `RestaurantTableResource`, `CartResource`, `CartItemResource`, `OrderResource`, `OrderItemResource`, `PublicOrderResource`.
- `app/Http/Controllers/Api/V1/` — `RestaurantTableController`, `PublicTableController`, `QrCodeController`, `PublicCartController`, `PublicOrderController`, `StaffOrderController`.
- `database/migrations/` — five `2026_12_20_21*` migrations in dependency order: tables, carts, cart_items, orders, order_items.
- `database/factories/` — matching factories for each new model.
- `tests/Feature/Tables/RestaurantTableManagementTest.php`, `tests/Feature/Public/PublicTableAndQrTest.php`, `tests/Feature/Orders/GuestCartTest.php`, `tests/Feature/Orders/GuestOrderingTest.php`.

**Backend modified**
- `app/Support/Permissions/Permission.php` — add `TABLES_MANAGE`.
- `config/amarmenu.php`, `.env.example` — add `app_origin` / `APP_ORIGIN`.
- `routes/api_v1.php` — register public and staff Phase 3 routes.
- `composer.json` / `composer.lock` — add `endroid/qr-code`.

**Frontend new**
- `src/lib/cart-session.ts`, `src/lib/cart-api.ts`, `src/lib/order-actions.ts`.
- `src/app/api/cart/bootstrap/route.ts`.
- `src/components/bootstrap-cart.tsx`.
- `src/app/t/[code]/page.tsx`, `src/app/order/[slug]/page.tsx`, `src/app/orders/[number]/page.tsx`.
- `src/app/dashboard/tables/actions.ts`, `src/app/dashboard/tables/page.tsx`.
- `src/app/dashboard/orders/page.tsx`, `src/app/dashboard/orders/[orderId]/page.tsx`.

**Frontend modified**
- `src/lib/api.ts` — add `publicApiFetch` with optional `X-Cart-Token`.
- `src/app/menu/[slug]/page.tsx` — add “Start takeaway order” link to `/order/{slug}`.
- `src/app/dashboard/page.tsx` — add Tables and Orders links.

**Docs modified (Task 7 only)**
- `docs/api-specification.md`, `docs/database-schema.md`, `docs/architecture.md`, `docs/security.md`, `docs/testing.md`, `docs/deployment.md`, `docs/development-roadmap.md`.

---

### Task 0: Commit approved design, plan, and Boost setup

**Files:**
- Modified: `backend/AGENTS.md`, `backend/CLAUDE.md`, `backend/composer.json`, `backend/composer.lock`
- Create: `backend/.agents/`, `backend/.claude/`, `backend/.grok/`, `backend/.mcp.json`, `backend/boost.json`, `backend/opencode.json`
- Create: `docs/superpowers/specs/2026-12-20-phase3-qr-ordering-design.md`, `docs/superpowers/plans/2026-12-20-phase3-qr-ordering.md`

**Interfaces:**
- Consumes: host PHP 8.5.14 / Composer 2.8.12 installed via `php.new`; Boost 2.11.2 installed.
- Produces: a clean tracked tree before Phase 3 feature code begins.

- [ ] **Step 1: Verify setup**

Run: `export PATH="$HOME/.config/herd-lite/bin:$PATH" && php -v && composer -V && composer show laravel/boost`
Expected: PHP 8.5.x, Composer 2.8.x, Boost 2.11.2.

- [ ] **Step 2: Commit setup and planning artifacts**

```bash
git add backend/AGENTS.md backend/CLAUDE.md backend/composer.json backend/composer.lock backend/.agents backend/.claude backend/.grok backend/.mcp.json backend/boost.json backend/opencode.json docs/superpowers && git commit -m "chore: install laravel boost and record phase 3 plan"
```

### Task 1: Tables, enums, permissions, and staff table CRUD

**Files:**
- Create: `backend/app/Enums/FulfillmentType.php`, `backend/app/Enums/OrderStatus.php`
- Modify: `backend/app/Support/Permissions/Permission.php`
- Create: `backend/database/migrations/2026_12_20_210000_create_restaurant_tables_table.php`
- Create: `backend/app/Models/RestaurantTable.php`, `backend/database/factories/RestaurantTableFactory.php`, `backend/app/Policies/RestaurantTablePolicy.php`
- Create: `backend/app/Http/Requests/StoreRestaurantTableRequest.php`, `backend/app/Http/Requests/UpdateRestaurantTableRequest.php`, `backend/app/Http/Resources/RestaurantTableResource.php`
- Create: `backend/app/Http/Controllers/Api/V1/RestaurantTableController.php`
- Modify: `backend/routes/api_v1.php`
- Test: `backend/tests/Feature/Tables/RestaurantTableManagementTest.php`

**Interfaces:**
- Consumes: `MemberRole`, `Permission::*` patterns from Phase 1/2; `BelongsToRestaurant`; `ApiResponse`.
- Produces: `FulfillmentType` and `OrderStatus` enums used by Tasks 2–5; `RestaurantTable` with `id`, `restaurant_id`, `name`, `code`, `is_active`; `RestaurantTableResource` exposing exactly those fields plus timestamps; staff routes `GET/POST /restaurants/{restaurant}/tables` and `PATCH/DELETE /restaurants/{restaurant}/tables/{table}`.

- [ ] **Step 1: Write the failing test**

Create `tests/Feature/Tables/RestaurantTableManagementTest.php` with PHPUnit-style methods:
- `test_owner_can_manage_tables_for_own_restaurant`: active owner posts `{name: "Table 1"}` to `/api/v1/restaurants/{id}/tables`, asserts `201`, `data.code` is a non-empty URL-safe string, patches name to `Table A`, asserts `200`, lists tables and asserts `data.0.name === 'Table A'`, deletes and asserts `200`.
- `test_user_cannot_manage_another_restaurants_tables`: active owner of restaurant A gets `403` on `GET`/`POST` against restaurant B and `404` on `PATCH`/`DELETE` with B's table ID.
- `test_cashier_and_kitchen_cannot_manage_tables`: dataset over `MemberRole::Cashier` and `MemberRole::Kitchen` asserts `403` on `POST`.

- [ ] **Step 2: Run test to verify it fails**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Tables/RestaurantTableManagementTest.php`
Expected: FAIL with missing classes/routes.

- [ ] **Step 3: Implement tables slice**

Use `php artisan make:migration create_restaurant_tables_table`, `make:model RestaurantTable --factory`, `make:policy RestaurantTablePolicy`, and matching request/resource/controller commands inside the container. Generate `code` with lowercase `Str::random(8)` and enforce `unique`. Add `TABLES_MANAGE = 'tables.manage'` to `Permission` and grant it to Owner and Manager only. Policy methods `viewAny`/`create` take `(User, Restaurant)`; `update`/`delete` take `(User, RestaurantTable)`. Register imports/routes in `routes/api_v1.php` inside the existing `auth:sanctum` + `tenant` group. Write `AuditLog` entries with actions `restaurant_table.created`, `restaurant_table.updated`, `restaurant_table.deleted`.

- [ ] **Step 4: Run test and Pint**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Tables/RestaurantTableManagementTest.php`
Expected: PASS.
Run: `docker compose -f infra/docker-compose.yml run --rm backend vendor/bin/pint --dirty --format agent`
Expected: no reported style changes after formatting.

- [ ] **Step 5: Commit**

```bash
git add backend && git commit -m "feat: add tenant-scoped restaurant tables API"
```

### Task 2: Public table lookup and QR SVG endpoint

**Files:**
- Modify: `backend/composer.json`, `backend/composer.lock`, `backend/config/amarmenu.php`, `backend/.env.example`
- Create: `backend/app/Http/Controllers/Api/V1/PublicTableController.php`, `backend/app/Http/Controllers/Api/V1/QrCodeController.php`
- Modify: `backend/routes/api_v1.php`
- Test: `backend/tests/Feature/Public/PublicTableAndQrTest.php`

**Interfaces:**
- Consumes: `RestaurantTable` from Task 1; `Restaurant::scopeActive()`.
- Produces: `GET /api/v1/public/tables/{code}` returning `{restaurant, table}` with 404 for unknown/inactive; `GET /api/v1/public/tables/{code}/qr` returning `image/svg+xml` encoding `{APP_ORIGIN}/t/{code}`; config key `amarmenu.app_origin`.

- [ ] **Step 1: Write the failing test**

Create `tests/Feature/Public/PublicTableAndQrTest.php` with:
- `test_public_table_lookup_rejects_inactive_or_unknown_code`: active active restaurant/table returns `200`, `data.table.code`; inactive table returns `404`; unknown code returns `404`; suspended restaurant's active table returns `404`.
- `test_qr_endpoint_returns_svg_for_table_code`: response `200`, `Content-Type: image/svg+xml`, body starts with `<svg` or `<?xml`; two different codes produce different bodies.

- [ ] **Step 2: Run test to verify it fails**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Public/PublicTableAndQrTest.php`
Expected: FAIL with missing endpoints.

- [ ] **Step 3: Implement public table/QR**

Run `composer require endroid/qr-code --no-interaction` in the backend container, then confirm the installed API with `composer show endroid/qr-code` and the package docs before writing `QrCodeController`. Add `APP_ORIGIN=http://localhost:8080` to `.env.example` and `'app_origin' => env('APP_ORIGIN', 'http://localhost:8080')` to `config/amarmenu.php`. Controllers use `firstOrFail()` on active restaurant/table so the global exception renderer returns the standard 404 envelope. Register both public routes before the authenticated group.

- [ ] **Step 4: Run test and Pint**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Public/PublicTableAndQrTest.php`
Expected: PASS.
Run: `docker compose -f infra/docker-compose.yml run --rm backend vendor/bin/pint --dirty --format agent`
Expected: no reported style changes after formatting.

- [ ] **Step 5: Commit**

```bash
git add backend && git commit -m "feat: add public table lookup and QR endpoint"
```

### Task 3: Server-authoritative guest cart

**Files:**
- Create: `backend/database/migrations/2026_12_20_210100_create_carts_table.php`, `backend/database/migrations/2026_12_20_210200_create_cart_items_table.php`
- Create: `backend/app/Models/Cart.php`, `backend/app/Models/CartItem.php`, matching factories
- Create: `backend/app/Support/CartPricing.php`
- Create: `backend/app/Http/Requests/CreateCartRequest.php`, `AddCartItemRequest.php`, `UpdateCartItemRequest.php`
- Create: `backend/app/Http/Resources/CartResource.php`, `CartItemResource.php`
- Create: `backend/app/Http/Controllers/Api/V1/PublicCartController.php`
- Modify: `backend/routes/api_v1.php`
- Test: `backend/tests/Feature/Orders/GuestCartTest.php`

**Interfaces:**
- Consumes: `FulfillmentType` from Task 1; `RestaurantTable` and public table resolution from Task 2; `MenuProduct`.
- Produces: `Cart` with `token`, `restaurant_id`, nullable `restaurant_table_id`, `fulfillment_type`, `expires_at`; `CartItem` with `cart_id`, `menu_product_id`, `quantity`; `CartPricing::summarize(Cart $cart): array{items:array, subtotal:string, total:string, currency:string}`; public endpoints:
  - `GET /api/v1/public/restaurants/{slug}/cart`
  - `POST /api/v1/public/restaurants/{slug}/cart`
  - `DELETE /api/v1/public/restaurants/{slug}/cart`
  - `POST /api/v1/public/restaurants/{slug}/cart/items`
  - `PATCH /api/v1/public/restaurants/{slug}/cart/items/{product}`
  - `DELETE /api/v1/public/restaurants/{slug}/cart/items/{product}`
  All token-bearing requests read `X-Cart-Token`.

- [ ] **Step 1: Write the failing test**

Create `tests/Feature/Orders/GuestCartTest.php` with:
- `test_guest_can_create_and_use_a_dine_in_cart`: active restaurant/table, POST cart `{fulfillment_type: 'dine_in', table_code: code}` asserts `201`, `data.token` non-empty; add available product `quantity: 2` asserts line total `2 × current price`; PATCH quantity to `3` then DELETE item; GET cart asserts empty.
- `test_guest_can_create_takeaway_cart_without_table`: POST `{fulfillment_type: 'takeaway'}` asserts `data.table === null`; sending `table_code` with takeaway asserts `422`.
- `test_cart_context_mismatch_returns_409`: create takeaway cart token, POST cart with `{fulfillment_type: 'dine_in', table_code: code}` using same `X-Cart-Token`; assert `409` and `errors.0.code === 'cart_context_mismatch'`.
- `test_cannot_add_product_from_another_restaurant`: cart for restaurant A; POST item with restaurant B product ID; assert `422` with `errors.0.field === 'product_id'`.
- `test_expired_cart_is_treated_as_absent`: create cart then set `expires_at` to past; GET with token asserts `404`; POST with same token creates a new cart with a different token.
- `test_quantity_and_unavailable_product_validation`: quantity `0`, `51`, and unavailable product each assert `422` with the expected `field`.

- [ ] **Step 2: Run test to verify it fails**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Orders/GuestCartTest.php`
Expected: FAIL with missing endpoints/tables.

- [ ] **Step 3: Implement cart backend**

Create migrations with `carts.restaurant_table_id` nullable `foreignUuid` to `restaurant_tables` with `nullOnDelete`, `token` unique `string(64)`, `fulfillment_type` string, `expires_at` nullable timestamp; `cart_items` has `cart_id` cascade, `menu_product_id` cascade, unsigned `quantity`, unique `(cart_id, menu_product_id)`. `Cart` uses `HasUuids`, `HasFactory`, `BelongsToRestaurant`, casts `fulfillment_type` to `FulfillmentType` and `expires_at` to datetime. `CartItem` uses `HasUuids`, `HasFactory`, casts `quantity` to integer. `CartPricing::summarize()` re-reads each `MenuProduct` by ID within the cart's restaurant, skips unavailable products, computes `number_format((float) $price * $quantity, 2, '.', '')` line totals, and sums to subtotal/total. Controllers never accept `price`, `currency`, `restaurant_id`, or `table_id` from the body. Server-generate tokens with `Str::random(64)` and return the token in `data.token` on create. Default `expires_at` is `now()->addDays(7)`.

- [ ] **Step 4: Run test and Pint**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Orders/GuestCartTest.php`
Expected: PASS.
Run: `docker compose -f infra/docker-compose.yml run --rm backend vendor/bin/pint --dirty --format agent`
Expected: no reported style changes after formatting.

- [ ] **Step 5: Commit**

```bash
git add backend && git commit -m "feat: add server-authoritative guest carts"
```

### Task 4: Order placement, tracking, and staff order views

**Files:**
- Create: `backend/database/migrations/2026_12_20_210300_create_orders_table.php`, `backend/database/migrations/2026_12_20_210400_create_order_items_table.php`
- Create: `backend/app/Models/Order.php`, `backend/app/Models/OrderItem.php`, matching factories
- Create: `backend/app/Support/OrderNumber.php`, `backend/app/Policies/OrderPolicy.php`
- Create: `backend/app/Http/Requests/PlaceOrderRequest.php`
- Create: `backend/app/Http/Resources/OrderResource.php`, `OrderItemResource.php`, `PublicOrderResource.php`
- Create: `backend/app/Http/Controllers/Api/V1/PublicOrderController.php`, `backend/app/Http/Controllers/Api/V1/StaffOrderController.php`
- Modify: `backend/routes/api_v1.php`
- Test: `backend/tests/Feature/Orders/GuestOrderingTest.php`

**Interfaces:**
- Consumes: `Cart`, `CartPricing::summarize()`, `OrderStatus`, `FulfillmentType`, `AuditLog`, `ApiResponse`.
- Produces: `Order` with `order_number`, `tracking_token`, `status`, snapshots, `placed_at`; `OrderItem` snapshots; `OrderNumber::generate(): string`; public `POST /api/v1/public/restaurants/{slug}/orders`, public `GET /api/v1/public/orders/{order_number}?token={tracking_token}`, staff `GET /api/v1/restaurants/{restaurant}/orders` and `GET /api/v1/restaurants/{restaurant}/orders/{order}`.

- [ ] **Step 1: Write the failing test**

Create `tests/Feature/Orders/GuestOrderingTest.php` with:
- `test_guest_can_place_dine_in_order_and_track_it`: create dine-in cart with active table and item; POST order with `{customer_name: "Rahim", customer_phone: "017...", note: "Less spice", price: 1, currency: "USD", total: 1}`; assert `201`, `data.order_number` matches `/^AM-\d{6}-[A-Z0-9]{6}$/`, `data.total` equals the live product price × quantity in BDT, status `placed`, order/items persisted with snapshots, cart deleted, and audit log `order.placed` exists.
- `test_guest_can_place_takeaway_order`: takeaway cart with item; POST order; assert `data.fulfillment_type === 'takeaway'` and `data.table === null`.
- `test_order_placement_recalculates_totals_and_ignores_client_tampering`: change product price after adding to cart; POST with `price: 1`, `currency: 'USD'`, `total: 1`, `fulfillment_type: 'takeaway'`, `restaurant_id` of another restaurant; assert response price/currency/total come from current DB and restaurant/table remain from cart.
- `test_public_tracking_requires_valid_token_and_omits_pii`: valid token returns `200`, `data.customer_name`, and does not contain `customer_phone`, `phone`, or `note`; wrong token and another order's token on this order number both return `404`.
- `test_staff_cannot_read_another_restaurants_orders`: active owner of restaurant A gets `403` on list for B and `404` on B order detail; cashier of A can list A; kitchen of A can list A via `orders.view_kitchen`.

- [ ] **Step 2: Run test to verify it fails**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Orders/GuestOrderingTest.php`
Expected: FAIL with missing endpoints/tables.

- [ ] **Step 3: Implement order backend**

Create `orders` with nullable `restaurant_table_id`, unique `order_number`, unique `tracking_token`, enum-backed `fulfillment_type`/`status`, nullable customer fields, `currency` default `BDT`, decimal `subtotal`/`total`, `placed_at`. Create `order_items` with `order_id` cascade, `restaurant_id` cascade, nullable `menu_product_id` `nullOnDelete`, and snapshot columns. `OrderNumber::generate()` uses `now()->format('ymd')` and `Str::upper(Str::random(6))` and retries while a row exists. `PlaceOrderRequest` allows only `customer_name`, `customer_phone`, `note`. In `PublicOrderController::store`, use `DB::transaction()` to reload the cart by token scoped to restaurant, reject missing/expired/empty carts with `422`, call `CartPricing::summarize()`, reject unavailable products, create order/items with snapshots and `status = Placed`, write `AuditLog` action `order.placed`, delete cart, and return `OrderResource`. Apply `throttle:10,1` to the place-order route. `OrderPolicy::viewAny` accepts `orders.manage` OR `orders.view_kitchen`; `view` checks the order's restaurant. `PublicOrderResource` omits phone/note; `OrderResource` includes them for staff.

- [ ] **Step 4: Run test and Pint**

Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test tests/Feature/Orders/GuestOrderingTest.php`
Expected: PASS.
Run: `docker compose -f infra/docker-compose.yml run --rm backend vendor/bin/pint --dirty --format agent`
Expected: no reported style changes after formatting.

- [ ] **Step 5: Commit**

```bash
git add backend && git commit -m "feat: add counter-pay ordering and tracking API"
```

### Task 5: BFF cart bootstrap and public ordering pages

**Files:**
- Create: `frontend/src/lib/cart-session.ts`, `frontend/src/lib/cart-api.ts`, `frontend/src/lib/order-actions.ts`
- Modify: `frontend/src/lib/api.ts`
- Create: `frontend/src/app/api/cart/bootstrap/route.ts`, `frontend/src/components/bootstrap-cart.tsx`
- Create: `frontend/src/app/t/[code]/page.tsx`, `frontend/src/app/order/[slug]/page.tsx`, `frontend/src/app/orders/[number]/page.tsx`
- Modify: `frontend/src/app/menu/[slug]/page.tsx`

**Interfaces:**
- Consumes: public Laravel endpoints from Tasks 2–4.
- Produces: `getCartToken(): Promise<string|null>`, `setCartToken(token: string)`, `clearCartToken()`; `publicApiFetch<T>(path, init, token?)` adding `X-Cart-Token`; `bootstrapCart` route handler; server actions `addToCart`, `updateCartItem`, `removeCartItem`, `placeCustomerOrder` exported from `src/lib/order-actions.ts`; pages `/t/{code}`, `/order/{slug}`, `/orders/{number}`.

- [ ] **Step 1: Add BFF cart plumbing**

`cart-session.ts` mirrors `session.ts` with `CART_COOKIE = 'amarmenu_cart'`, httpOnly, SameSite=Lax, Secure in production, path `/`, maxAge `604800`. Add `publicApiFetch<T>(path, init = {}, token?)` to `api.ts` to set `X-Cart-Token`. `cart-api.ts` exposes typed `CartData`, a `cartRequest<T>(path, init, token?)` wrapper around `publicApiFetch`, and `deleteCart(slug, token)`. `/api/cart/bootstrap/route.ts` accepts `{slug, fulfillment_type, table_code?}`, reads the existing cookie, calls Laravel `POST .../cart`; on `409 cart_context_mismatch` it clears the cookie, calls `deleteCart` with the old token, and retries once with no token; sets the returned token cookie when Laravel issues one. `order-actions.ts` is `'use server'` and binds the current cart token to Laravel cart/order calls; on `409` it clears the cookie and `redirect()`s back to the current ordering page so bootstrap runs again; `placeCustomerOrder` redirects to `/orders/{number}?token={token}` after success.

- [ ] **Step 2: Add public pages and components**

`bootstrap-cart.tsx` is a `'use client'` component that POSTs to `/api/cart/bootstrap` on mount and calls `router.refresh()`. `/t/[code]` resolves the public table, renders `<BootstrapCart>` with dine-in context, then renders menu categories/products and cart with add/update/remove forms bound to the shared server actions. `/order/[slug]` does the same with takeaway context. `/orders/[number]` reads `searchParams.token`, fetches the public tracking endpoint, calls `notFound()` on `404`, and renders status/context/items/totals/`customer_name` only. Edit `/menu/[slug]` to add a “Start takeaway order” link to `/order/{slug}`.

- [ ] **Step 3: Verify frontend**

Run: `docker compose -f infra/docker-compose.yml run --rm frontend sh -lc "npm run lint && npx tsc --noEmit && npm run build"`
Expected: all three commands exit `0`; build output includes `/t/[code]`, `/order/[slug]`, `/orders/[number]`, and `/api/cart/bootstrap`.

- [ ] **Step 4: Commit**

```bash
git add frontend && git commit -m "feat: add guest ordering pages and BFF cart bootstrap"
```

### Task 6: Dashboard table and order management

**Files:**
- Create: `frontend/src/app/dashboard/tables/actions.ts`, `frontend/src/app/dashboard/tables/page.tsx`
- Create: `frontend/src/app/dashboard/orders/page.tsx`, `frontend/src/app/dashboard/orders/[orderId]/page.tsx`
- Modify: `frontend/src/app/dashboard/page.tsx`

**Interfaces:**
- Consumes: staff table/order endpoints from Tasks 1 and 4; `apiFetch`, `AUTH_COOKIE` flow; `RestaurantTableResource` and staff `OrderResource` shapes.
- Produces: `/dashboard/tables`, `/dashboard/orders`, `/dashboard/orders/{id}`; server actions `createTable`, `deleteTable`.

- [ ] **Step 1: Add dashboard pages and actions**

Mirror `src/app/dashboard/menu/page.tsx`: select an active restaurant membership, show a restaurant switcher, list tables with `/t/{code}` link and `<Image src={`/api/public/tables/${code}/qr`} unoptimized ... />`, and provide create/delete table forms via `'use server'` actions. Orders list shows order number, status, fulfillment, table, customer name, total, placed time; detail page shows item snapshots, totals, phone, and note. No status controls are rendered. Add `Tables` and `Orders` links to `/dashboard`.

- [ ] **Step 2: Verify frontend**

Run: `docker compose -f infra/docker-compose.yml run --rm frontend sh -lc "npm run lint && npx tsc --noEmit && npm run build"`
Expected: all three commands exit `0`; build output includes the new dashboard routes.

- [ ] **Step 3: Commit**

```bash
git add frontend && git commit -m "feat: add table and order management dashboard"
```

### Task 7: Documentation and full phase gate

**Files:**
- Modify: `docs/api-specification.md`, `docs/database-schema.md`, `docs/architecture.md`, `docs/security.md`, `docs/testing.md`, `docs/deployment.md`, `docs/development-roadmap.md`

**Interfaces:**
- Consumes: all prior tasks.
- Produces: Phase 3 marked complete with verified counts and unchanged deferred scope.

- [ ] **Step 1: Update docs**

Append Phase 3 sections: public/staff endpoints and cart-token header, five new tables, QR/cookie/tenant controls, new tests, `APP_ORIGIN` note, and a roadmap entry with the exact passing gate. Do not add realtime/payment/status-transition claims.

- [ ] **Step 2: Run full gate**

Run: `docker compose -f infra/docker-compose.yml config`
Expected: `config ok`.
Run: `docker compose -f infra/docker-compose.yml run --rm backend php artisan test`
Expected: all Phase 1 + 2 + 3 tests pass.
Run: `docker compose -f infra/docker-compose.yml run --rm frontend sh -lc "npm run lint && npx tsc --noEmit && npm run build"`
Expected: all commands exit `0`.

- [ ] **Step 3: Commit**

```bash
git add docs && git commit -m "docs: finalize phase 3 qr ordering"
```
