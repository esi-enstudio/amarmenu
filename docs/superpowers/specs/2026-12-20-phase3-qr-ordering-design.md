# Phase 3 Design: QR Tables, Guest Cart, and Counter-Pay Orders

## Intent and why
Phase 2 delivered tenant-scoped menu management and a public browse-only menu. Phase 3 lets a customer scan a table QR code, browse that restaurant's menu, build a cart, choose dine-in or takeaway, and place an order without logging in. Payment happens at the counter. The owner/staff need to see placed orders. Laravel remains the source of truth for products, prices, cart state, order creation, and tenancy; Next.js remains the BFF.

## Goals
- Generate per-table QR codes that resolve to a public table ordering page.
- Support guest carts keyed by a server-side random token, scoped to one restaurant and optional table.
- Recalculate all prices in Laravel from current menu product data; never trust client-supplied prices, currency, table, restaurant, or role.
- Create dine-in and takeaway orders with a human-friendly order number and a private tracking token.
- Show a public order tracking page with the current order status.
- Show staff a tenant-scoped orders list and detail view.
- Preserve Phase 1/2 security: active membership, `tenant` middleware, policies, UUIDs, and `restaurant_id` scoping everywhere.

## Non-goals (deferred)
- **Phase 4:** realtime updates (Reverb), kitchen display board, status transition workflow, receipts/PDF.
- **Phase 6:** online/card/mobile payment gateways, subscription restrictions. No payment is collected online; orders are `counter` pay at placement.
- Customer accounts or login for ordering.
- Delivery, table merging, split bills, tips, taxes, discounts, coupons, inventory deduction.
- Editing an order after placement.

## Anti-goals
- A guest must not be able to read or mutate another restaurant's cart, table, or order by guessing IDs.
- A guest must not be able to set prices, currency, status, table, or restaurant through the request body.
- A table code must not reveal or grant access to staff functionality.
- No client-side-only cart as the authoritative source.

## Constraints and current-state facts
- Backend: Laravel 13 API at `/api/v1`, Sanctum, API envelope `{data,meta,errors}`, Policies, enums, UUID models, `BelongsToRestaurant` global scope.
- Existing permission constants in `App\Support\Permissions\Permission`: `MENU_MANAGE`, `ORDERS_MANAGE`, `ORDERS_VIEW_KITCHEN`, `RESTAURANT_MANAGE`, etc.
- Existing menu tables: `menu_categories`, `menu_products`; public menu endpoint `GET /restaurants/{slug}/menu`.
- Frontend: Next.js 16 App Router, BFF route handlers at `/api/auth/*` and `/api/backend/[...path]`, httpOnly cookie helper in `frontend/src/lib/session.ts`.
- Docker: nginx publishes 8080; internal services only; PHP image now has GD.
- Store images via Laravel public disk; QR codes are generated, not stored.
- BDT and `Asia/Dhaka` remain defaults.

## Approaches considered
1. **Guest + counter pay (chosen).** QR -> public table page -> menu/cart -> optional name/phone -> place order -> tracking page. Lowest friction and matches QR-menu use. Price/cart authority stays in Laravel.
2. **Customer account required.** More identity and order history, but adds signup/login friction and more auth surface; rejected because the user chose guest checkout.
3. **Online payment during checkout.** Pulls Phase 6 payment work forward and adds gateway/webhook/refund complexity; rejected for this phase.
4. **Browser-only cart.** Fewer backend tables but allows stale/tampered prices and poor staff visibility; rejected because Laravel must be source of truth.

## Decisions (binding for the plan)

### Data model
All new tenant-owned tables use UUID PKs, `restaurant_id` FK, timestamps, and `BelongsToRestaurant` global scope.

- `restaurant_tables`
  - `id`, `restaurant_id`, `name`, `code` (unique, URL-safe random), `is_active` bool default true, timestamps.
  - Index: (`restaurant_id`, `is_active`); unique `code`.
  - QR encodes `APP_ORIGIN/t/{code}`; no QR image stored in DB.
- `carts`
  - `id`, `restaurant_id`, `restaurant_table_id` nullable FK, `token` unique random UUID/hex, `fulfillment_type` enum `dine_in|takeaway`, `expires_at` nullable, timestamps.
  - Cart token is server-generated; no client-supplied cart ID is accepted for creation.
- `cart_items`
  - `id`, `cart_id` FK cascade, `menu_product_id` FK, `quantity` unsigned int > 0, timestamps.
  - Unique (`cart_id`, `menu_product_id`).
  - Price is never stored as authoritative; current `menu_products.price` is read when rendering/checking out.
- `orders`
  - `id`, `restaurant_id`, `restaurant_table_id` nullable FK, `order_number` unique, `tracking_token` unique, `fulfillment_type`, `status` default `placed`, `customer_name` nullable, `customer_phone` nullable, `note` nullable, `currency` char(3), `subtotal` decimal(12,2), `total` decimal(12,2), `placed_at`, timestamps.
  - `payment_method` is implicitly `counter`; no payment table in Phase 3.
  - Status enum values: `placed`, `preparing`, `ready`, `served`, `cancelled`. Phase 3 only creates `placed` orders; transition endpoints/UIs are Phase 4.
  - `order_number` format: `AM-{YYMMDD}-{6 uppercase alphanumeric}` with uniqueness retry.
- `order_items`
  - `id`, `order_id` FK cascade, `restaurant_id`, `menu_product_id` nullable (null on delete), `name_snapshot`, `unit_price_snapshot` decimal(12,2), `quantity`, `line_total` decimal(12,2), timestamps.
  - Snapshot fields preserve what the customer ordered even if the product changes later.
- `audit_logs` entries for table create/update/delete and order placement.

### Permissions
- Add `TABLES_MANAGE = 'tables.manage'` to `Permission`. Owner and Manager receive it. Cashier/Kitchen do not.
- Table CRUD requires `tables.manage` via `RestaurantTablePolicy`.
- Staff order list/detail requires `orders.manage` OR `orders.view_kitchen` via `OrderPolicy`; Owner/Manager/Cashier get `orders.manage`, Kitchen gets `orders.view_kitchen`.
- Public cart/order endpoints require no Sanctum auth; authorization comes from restaurant slug/table code + cart token + order tracking token.

### Cart rules
- BFF stores cart token in httpOnly cookie `amarmenu_cart` (SameSite=Lax, Secure in prod) and forwards it as `X-Cart-Token` to Laravel.
- Laravel validates that the token belongs to the route restaurant and, for dine-in, the table code resolved from the QR URL.
- `dine_in` always requires `table_code` resolving to an active table in the active restaurant. `table_code` is rejected for `takeaway`. The nullable `restaurant_table_id` on carts/orders exists only to serve takeaway.
- `POST .../cart` is idempotent for the same context: it returns the existing cart. If `fulfillment_type` or `table_code` differs from the existing cart's context, Laravel returns `409 cart_context_mismatch`; it never silently mutates the existing cart.
- When a browser already has `amarmenu_cart` but the requested context differs (different restaurant, different table, or dine-in vs takeaway), the BFF clears the cookie, asks Laravel to delete the stale cart, and retries once with a fresh cart for the current context. No user prompt is shown.
- Quantity must be integer 1..50. Adding an inactive/unavailable product or a product from another restaurant returns 422 without leaking data.
- Cart reads return current product name, price, currency, availability, line total, subtotal, and fulfillment/table context.
- Changing cart item quantity to 0 removes the item. Removing an item is by product UUID.
- Placing an order deletes the cart and its items; BFF clears `amarmenu_cart`.
- Cart expiration is a nullable `expires_at`; default 7 days. Expired carts are treated as absent and recreated.

### Public flow and URLs
- QR target: `/t/{code}` (dine-in ordering page).
- Takeaway ordering page: `/order/{slug}`.
- Public table API: `GET /api/v1/public/tables/{code}` -> active restaurant + active table; 404 otherwise.
- Public cart API (slug-derived restaurant):
  - `GET /api/v1/public/restaurants/{slug}/cart`
  - `POST /api/v1/public/restaurants/{slug}/cart` with `{fulfillment_type, table_code?}`. Same context returns the existing cart; different context returns `409 cart_context_mismatch`. `table_code` is required for `dine_in` and rejected for `takeaway`.
  - `POST /api/v1/public/restaurants/{slug}/cart/items` with `{product_id, quantity}`
  - `PATCH /api/v1/public/restaurants/{slug}/cart/items/{product}`
  - `DELETE /api/v1/public/restaurants/{slug}/cart/items/{product}`
- Public order API:
  - `POST /api/v1/public/restaurants/{slug}/orders` with `{customer_name?, customer_phone?, note?}`; fulfillment/table are read from the cart, not the body.
  - `GET /api/v1/public/orders/{order_number}?token={tracking_token}` returns order + items + status + totals + restaurant/table context + `customer_name`. It omits `customer_phone` and `note`. Invalid token returns 404.
- Response envelope remains unchanged.

### Staff API
All under `auth:sanctum` + `tenant` middleware:
- `GET/POST /restaurants/{restaurant}/tables`
- `PATCH/DELETE /restaurants/{restaurant}/tables/{table}`
- `GET /restaurants/{restaurant}/orders`
- `GET /restaurants/{restaurant}/orders/{order}`
- No order status update endpoint in Phase 3.

### Order placement transaction
Laravel performs, in one DB transaction:
1. Load cart by token scoped to restaurant; reject expired/missing/empty cart.
2. Reload each product from DB; reject unavailable/missing/cross-tenant products.
3. Recalculate subtotal/total from current prices; ignore all client price/currency/total fields.
4. Create order + order items with snapshots and `placed` status.
5. Delete cart and write audit log.
6. Return order number, tracking token, tracking URL, totals, and item snapshots.

### Frontend
- Dashboard `/dashboard/tables`: create/list/edit/delete tables, show `/t/{code}` link and generated QR image.
- Dashboard `/dashboard/orders`: list placed orders with restaurant-scoped data; detail page shows items, totals, customer name/phone/note, table/fulfillment, status. No status controls.
- Public `/t/{code}`: resolves table via BFF, bootstraps a `dine_in` cart, and shows restaurant/table context plus menu, cart, and checkout.
- Public `/menu/{slug}` remains browse-only; its "Start takeaway order" action links to `/order/{slug}`, which bootstraps a `takeaway` cart and reuses the same ordering/checkout UI as `/t/{code}`.
- Public checkout on the ordering page: optional name/phone/note, cart summary, place order.
- Public confirmation/tracking `/orders/{number}?token={token}` shows status/context/items/totals and `customer_name`; it does not show phone or note.
- BFF helpers: get/set/clear `amarmenu_cart`; forward `X-Cart-Token`; on `409 cart_context_mismatch`, clear the cookie and retry once in the new context; proxy public endpoints without requiring `amarmenu_auth`.
- QR rendering: add a QR generator package (e.g. `endroid/qr-code`) to backend and serve an SVG endpoint for `/t/{code}`, or render SVG in the dashboard. No stored QR files.

### Security and isolation
- All new models use `BelongsToRestaurant`.
- Staff routes pass through `auth:sanctum` + `tenant`; policies check permissions.
- Public routes derive restaurant from slug/table code only; never from body/header.
- Cart token and tracking token are high-entropy random values; one token cannot access another restaurant's data.
- Cross-tenant table/product/order IDs return 404/403 without revealing target existence.
- Rate limiting on public order placement (e.g. 10/min/IP) to reduce abuse.

### Testing and gate
Backend feature tests must cover:
- Table CRUD tenant isolation and permission denial (cashier/kitchen).
- Cart creation/add/update/remove, quantity validation, unavailable/cross-tenant product rejection, price tampering ignored.
- Order placement for dine-in and takeaway, totals recalculated from DB, snapshots stored, cart cleared.
- Public tracking with valid token and 404 for invalid/cross-tenant token.
- Staff order list/detail tenant isolation.
Frontend lint/typecheck/build must pass.
Phase gate: full backend suite green (Phase 1 + 2 + 3), frontend lint/tsc/build green, docs updated, no realtime/payment/order-status-transition code added.

## Builder-check resolutions
A fresh engineer reviewed the design before planning. The open points were resolved as follows:

- **Already decided by the user:** every dine-in cart/order is tied to an active table; takeaway is not tied to a table. The nullable `restaurant_table_id` exists only for takeaway. No further question needed.
- **My call — takeaway route:** `/menu/{slug}` stays browse-only. Its "Start takeaway order" action links to a separate `/order/{slug}` ordering page, which shares cart/checkout UI with `/t/{code}`. This keeps the browse page simple and gives both flows one ordering component.
- **My call — cart context switch:** one `amarmenu_cart` cookie per browser. A token presented in a different restaurant/table/fulfillment context yields `409 cart_context_mismatch`; the BFF clears the cookie, deletes/replaces the stale cart, and retries once in the new context. No prompt is shown.
- **My call — POST cart semantics:** same context is idempotent; a changed context returns `409 cart_context_mismatch` rather than silently mutating the cart. `table_code` is required for dine-in and rejected for takeaway.
- **My call — tracking privacy:** public tracking exposes order number, status, placed time, fulfillment, restaurant/table context, item snapshots, totals/currency, and `customer_name`. It omits `customer_phone` and `note`; those remain visible to staff.

None of these changed the user-chosen guest/counter-pay approach; they are the mechanical how decisions the design leaves to the builder.

## What is left to the builder
The implementation plan should decide exact file names, migration order, controller/request/resource class names, route grouping, the QR rendering endpoint vs client-side rendering, and the precise test file layout. Those are mechanical choices that do not change the behavior above.
