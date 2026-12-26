# API Specification

**Status:** Phases 1–7 implemented in code; realtime remains disabled pending external deployment/security gates. Base URL: `/api/v1`. JSON only, except the public QR endpoint which returns SVG.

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
- `POST /auth/register` — body: `{name,email,phone?,password,password_confirmation,restaurant_name,restaurant_slug?}`. Email is trimmed and normalized to lowercase; uniqueness is case-insensitive. Creates user + restaurant + owner membership in a transaction. Uses the saved platform onboarding defaults: manual approval on status (`pending` unless approval is disabled or `RESTAURANT_AUTO_APPROVE=true`), default trial plan (falls back to the first active plan ordered by `sort_order`, `name`), default currency, and default timezone. 201 `{data:{user,restaurant,token}}` (token consumed by BFF, never exposed to browser). Rate-limited (10/min per client IP).
- `POST /auth/login` — `{email,password}`. 200 `{data:{user,token}}`. Rate-limited (5 attempts/min/identifier+IP plus 10 attempts/min per account across IPs). Suspended accounts receive 403 `account_suspended`; successful login updates `last_login_at`. Sanctum tokens expire after 7 days (`SANCTUM_EXPIRATION` minutes, default 10080).
- Rate-limited endpoints return HTTP 429 with `{errors:[{code:"too_many_requests",message:...}]}`. Limits use the real client IP forwarded through trusted internal proxies (`X-Forwarded-For`).
- `POST /auth/logout` — auth required. Revokes current token. 200.
- `GET /auth/me` — auth required. 200 `{data:{user,memberships:[{restaurant_id,role,status,restaurant:{id,name,slug,status}}]}}`.
- `PATCH /auth/profile` — auth required. Partial update of `name`, `email`, and optional `phone` (`null` or exactly 11 digits). Email uniqueness is case-insensitive; phone remains unique when supplied. Returns the updated user resource. 200/422/401.
- `POST /auth/refresh` — auth required. Rotates token. 200 `{data:{token}}`.
- `POST /auth/forgot-password` — `{email}`. 200 always returns the same generic message (`If the email exists, a reset link has been sent.`) for existing, missing, and throttled broker outcomes. Rate-limited (5/min per client IP).
- `POST /auth/reset-password` — `{token,email,password,password_confirmation}`. 200/422. Invalid/expired tokens and unknown emails always return the same 422 `invalid_reset_token` message. Revokes all existing Sanctum tokens for the user and activates pending `password_setup_required` staff memberships. Reset emails link to the Astro `/reset-password` page. Rate-limited (10/min per client IP).
- `POST /auth/invitations/accept` — auth required. `{token}`. Activates the authenticated user's pending staff invitation when the hashed token matches, is unexpired, and the restaurant is not suspended/rejected. Returns the active membership with `invitation_pending=false`; invalid/expired tokens return 422 `invalid_invitation`, unavailable restaurants 403 `restaurant_unavailable`. Rate-limited (30/min). Audit action: `restaurant_member.invitation_accepted`.

## Restaurants
- `POST /restaurants` — auth. Create restaurant (pending) + owner membership. 201.
- `GET /restaurants` — super admin only; cursor-paginated ordered by `created_at desc, id desc`; query: `cursor` (opaque, optional), `per_page` (default 20, max 100), and optional `status` filter. Includes `created_at` and loaded `subscription_plan`. 200 with `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `GET /restaurants/{slug}` — public restaurant profile for active restaurants only. Returns a public-safe field set (`id,name,slug,description,logo_path,cover_path,phone,email,address,timezone,currency`) without internal status, subscription, or approval fields. 200/404 (unknown or non-active restaurants return 404). Rate-limited (120/min).
- `PATCH /restaurants/{restaurant}` — tenant-scoped (requires active membership and matching `X-Restaurant-Id` when sent); owner or super admin. 200/403.
- Suspended restaurants reject staff requests with 403 `restaurant_suspended`; active owners may still use subscription and notification endpoints.

## Platform admin
All routes require a super admin (`managePlatform`).

- `GET /platform/overview` — server-side platform dashboard aggregates: `total_restaurants`, `restaurant_counts` by status, `pending_payments`, `active_plans`, `total_users`, and `recent_restaurants` (6 newest by `created_at desc, id desc`). 200.
- `POST /platform/restaurants/{id}/approve` — 200.
- `POST /platform/restaurants/{id}/reject` — 200.
- `POST /platform/restaurants/{id}/suspend` — 200.
- `GET /platform/plans` — list plans ordered by `sort_order`, `name`, with `restaurants_count` and `max_images_per_product`. 200.
- `POST /platform/plans` — `{name,slug?,description?,price,currency?,billing_period?,max_products?,max_tables?,max_staff?,max_images_per_product?,features?,is_active?,sort_order?}`. `max_images_per_product` is a positive integer (minimum 1, no small fixed cap) and defaults to 1. `feature_flags` is an object of boolean feature keys (`variable_products`, `product_gallery`) and defaults both to `true` when omitted; unknown keys are rejected. Slug is generated from the name when omitted. 201.
- `PATCH /platform/plans/{plan}` — partial update. `feature_flags` updates the plan's boolean feature keys (`variable_products`, `product_gallery`) and keeps omitted keys unchanged. 200.
- `DELETE /platform/plans/{plan}` — 200; returns 409 `plan_in_use` when referenced by restaurants or payments.
- `GET /platform/payments` — cursor-paginated list ordered by `created_at desc, id desc`; query: `cursor` (opaque, optional), `per_page` (default 20, max 100), filters `status`, `q`, and optional `include_total=true` to include an exact total for summary cards. 200 with `meta: {per_page, next_cursor, prev_cursor, has_more}` and optional `total`.
- `POST /platform/payments/{payment}/verify` — `{notes?}`. Assigns the paid plan, extends `subscription_expires_at` by the billing period and records reviewer/time. 200/422.
- `POST /platform/payments/{payment}/reject` — `{reason}` required. 200/422.
- `GET /platform/users` — cursor-paginated ordered by `name, email, id`; query: `cursor` (opaque, optional), `per_page` (default 20, max 100), filters `q`, `status`, and `role` (`super_admin`, `owner`, `manager`, `cashier`, `waiter`, or `kitchen`). Includes memberships/roles. 200 with `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `PATCH /platform/users/{user}` — `{status?:"active"|"suspended",is_super_admin?}`. Cannot modify own status/admin access (422 `cannot_modify_self`); suspending revokes tokens. 200/422.
- `GET /platform/audit-logs` — cursor-paginated ordered by `created_at desc, id desc`; query: `cursor` (opaque, optional), `per_page` (default 25, max 100), filters `action`, `q`, `restaurant_id`, `user_id`. 200 with `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `GET /platform/settings` — 200 `{data:{bkash_number,nagad_number,bank_name,bank_account_name,bank_account_number,bank_branch,routing_number,payment_instructions,require_manual_approval,default_subscription_plan_id,default_currency,default_timezone,support_email}}`. Payment account fields and `support_email` are nullable; unconfigured values are `null`. Defaults: manual approval `true`, trial plan `null` (automatic first active plan), currency `BDT`, timezone `Asia/Dhaka`.
- `PATCH /platform/settings` — partial update of any of the same flat keys. Payment account values are nullable and whitespace-only values clear to `null`; `bkash_number` and `nagad_number`, when present, must be exactly 11 digits; `routing_number`, when present, must contain digits only. `require_manual_approval` is boolean; `default_subscription_plan_id` must be an existing subscription plan or `null`; `default_currency` is a 3-letter code (normalized to uppercase); `default_timezone` must be a valid timezone; `support_email` must be a valid email or `null`. 200/422. Audit log action: `platform_settings.updated`.
- `GET /public/platform-settings` — public 200 `{data:{support_email}}` for public support contact pages; never exposes payment or admin settings.

## Restaurant subscription (tenant-scoped)
Requires `auth:sanctum` + `tenant` middleware; active membership to read the current plan, owner permission (`restaurant.manage`) for payment accounts, payment history, and writes.

- `GET /restaurants/{restaurant}/subscription` — current `{plan,expires_at,plans,payment_accounts}`. `payment_accounts` is returned only when the user has `restaurant.manage`; otherwise it is `null`. When returned, it is `{bkash:{account_number}|null, nagad:{account_number}|null, bank_transfer:{bank_name,account_name,account_number,branch,routing_number}|null, payment_instructions}` built only from configured receiving details; unconfigured methods are `null`. 200.
- `GET /restaurants/{restaurant}/subscription/payments` — requires `restaurant.manage` (403 otherwise). Cursor-paginated payment history ordered by `created_at desc, id desc`. Query: `cursor` (opaque, optional), `per_page` (default 10, max 100). 200 with `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `POST /restaurants/{restaurant}/subscription/payments` — `{subscription_plan_id,method:"bkash"|"nagad"|"bank_transfer",amount,transaction_id,sender_reference,notes?}`. Amount must match the selected plan price; `transaction_id` is unique; `sender_reference` must be exactly 11 digits. 201/422.

## Owner notifications (tenant-scoped)
Requires `auth:sanctum` + `tenant` middleware and an active owner membership for the route restaurant.

- `GET /restaurants/{restaurant}/notifications` — latest subscription-payment notifications and unread count, scoped to the current user and restaurant. Query: `limit` (default 20, max 50). 200.
- `POST /restaurants/{restaurant}/notifications/{notification}/read` — mark one of the current user's payment notifications for this restaurant as read. 200/404.
- `POST /restaurants/{restaurant}/notifications/read-all` — mark all of the current user's payment notifications for this restaurant as read. 200.

Owner payment notifications are created for submitted, verified, and rejected subscription payments and delivered to every active owner of the affected restaurant.

## Members (tenant-scoped, requires `tenant` middleware)
- `GET /restaurants/{restaurant}/members` — active membership + `restaurant.members.view`; cursor-paginated ordered by `created_at, id`; query: `cursor` (opaque, optional), `per_page` (default 20, max 100). 200 with `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `GET /restaurants/{restaurant}/members/summary` — active membership + `restaurant.members.view`; returns `{total_members, active_members}` for dashboard stats. 200.
- `POST /restaurants/{restaurant}/members` — `restaurant.members.manage`; body: `{email,name?,role,status?}` where role is `owner`, `manager`, `cashier`, `waiter`, or `kitchen`. Only an active owner or super admin can assign the `owner` role; other managers receive 403 `forbidden`. Waiters can view/confirm/serve orders and update table status, but cannot manage table records; cashiers can view orders but cannot change order lifecycle status. Email matching is case-insensitive. Both new and existing accounts receive a pending inactive membership (`invitation_pending=true`, `response.meta=null`): new accounts get a password setup email; existing accounts get a 7-day invitation email. Pending invitation resources expose only user id/email (no name or phone), and pending invitations count toward the plan staff limit. 201/422.
- `PATCH /restaurants/{restaurant}/members/{member}` — `restaurant.members.manage`. Only an active owner or super admin can change an owner membership or assign the `owner` role; other managers receive 403 `forbidden`. Manually activating a pending invitation returns 422 `invitation_pending` on `status`. 200/422.
- `DELETE /restaurants/{restaurant}/members/{member}` — `restaurant.members.manage`; only an active owner or super admin can remove an owner membership (403 otherwise); cannot remove last active owner (409). 200.

## Health
- `GET /health` — 200 `{data:{status:"ok"},meta:null,errors:null}`.

## Notes
- Tenant context resolved from authenticated active membership; `restaurant_id`/role in client payload is never trusted for authorization.
- `X-Restaurant-Id` header, when present, must match route restaurant or request is rejected (403).
- Tenant mismatch / cross-tenant access is rejected (403) without leaking target membership data.
- Pagination: list endpoints use server-side cursor (keyset) pagination:
  clients pass `cursor` and an optional bounded `per_page`; `meta` is
  `{per_page, next_cursor, prev_cursor, has_more}` and ordering is deterministic
  with a unique tie-breaker so deep pages stay fast without offset/total-count
  scans. Platform payments support an explicit `include_total=true` when a
  summary card needs an exact total; list responses otherwise avoid total
  counts. Dashboard aggregate data comes from dedicated summary/overview
  endpoints rather than deriving totals from the first page.

## Phase 2: Menu management & public menu
Tenant management routes require `auth:sanctum` + `tenant` middleware and `menu.manage` permission (owner/manager).

- `GET /restaurants/{restaurant}/menu-categories` — cached cursor-paginated categories ordered by `sort_order, name, id`; query: `cursor` (opaque, optional), `per_page` (default 20, max 100). 200 with `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `GET /restaurants/{restaurant}/menu-categories/summary` — cached category count and maximum sort order for dashboard summaries. 200/403.
- `POST /restaurants/{restaurant}/menu-categories` — `{name,description?,sort_order?,is_active?}`. 201.
- `PATCH /restaurants/{restaurant}/menu-categories/{category}` — partial update. 200.
- `DELETE /restaurants/{restaurant}/menu-categories/{category}` — 200.
- `GET /restaurants/{restaurant}/menu-products` — cursor-paginated products ordered by display order, name, and ID (`per_page` default 10, max 50, `cursor`); optional `q` and `menu_category_id` filters. 200/403/422.
- `GET /restaurants/{restaurant}/menu-products/summary` — product count, maximum display order, and per-category counts for dashboard summaries. 200/403.
- `GET /restaurants/{restaurant}/menu-products/{product}` — show one product with images, variants, and rating summary. 200/403/404.
- `GET /restaurants/{restaurant}/menu-products/{product}/reviews` — authenticated, tenant-scoped cursor-paginated reviews for a product (`per_page` default 10, max 50, `cursor`). Requires menu management permission. 200/403/404.
- `POST /restaurants/{restaurant}/menu-products` — multipart or JSON: `{menu_category_id,name,description?,price,currency?,is_variable?,variants?,is_available?,sort_order?,image?,images[]?}`. Variable products set `is_variable=true` and provide 2–50 `{name,price}` variants; `price` is derived from the least expensive variant. Simple products keep using `price`. The legacy `image` field remains supported; `images[]` accepts multiple files, and duplicate image content across `image` and `images[]` is stored once. Laravel enforces the restaurant plan's `max_images_per_product` limit (minimum 1) and `feature_flags` (`variable_products`, `product_gallery`); each image is limited to 5 MB. 201. When supplied, `currency` must match the restaurant currency. Product names are unique per restaurant after trimming and case-folding; a duplicate returns 422 `validation_error` on `name`.
- `PATCH /restaurants/{restaurant}/menu-products/{product}` — partial update; variable product variants may include their existing `id`; omitted variants are removed, while existing IDs are updated in place. Set `is_variable=false` to return to a simple product and remove its variants. `images[]` appends images, `remove_images[]` removes selected additional image IDs, and `remove_image=true` removes the primary image and promotes the next image when present. A supplied `currency` must match the restaurant currency. 200.
- `DELETE /restaurants/{restaurant}/menu-products/{product}` — deletes product and all stored images. 200.
- `GET /restaurants/{slug}/menu` — public browse-only menu (active restaurant only); active categories with available products. Each product includes `rating_average`, `rating_count`, and `ordered_quantity` (sum of ordered quantities). 200/404.
- `GET /public/restaurants/{slug}/menu-products/{product}/reviews` — cursor-paginated reviews for an available product of an active restaurant (`per_page` default 10, max 50, `cursor`); `meta` includes `average` and `total`. Rate-limited (120/min). 200/404.
- `POST /public/restaurants/{slug}/menu-products/{product}/reviews` — submit a guest review: `{rating (1-5), reviewer_name?, comment?}`. Limited to 10 requests/minute route-wide and 5 submissions per IP+product per 10 minutes (429 `too_many_requests`). 201/422/404/429.

The public page `/menu/{slug}` is browse-only and links to `/order/{slug}` to start a takeaway order.

## Phase 3: Tables, QR ordering, and orders

### Public endpoints
- `GET /public/tables/{code}` — resolve an active table and its active restaurant for QR ordering. 200/404.
- `GET /public/tables/{code}/qr` — return an SVG QR code linking to `/t/{code}`. Inactive or unknown table codes are rejected.
- `GET /public/restaurants/{slug}/cart` — read the cart for this restaurant.
- `POST /public/restaurants/{slug}/cart` — create or reuse a cart; body: `{fulfillment_type:"dine_in"|"takeaway",table_code?}`. Dine-in requires an active table code.
- `DELETE /public/restaurants/{slug}/cart` — delete the cart.
- `POST /public/restaurants/{slug}/cart/items` — add an available product from an active category and quantity to the cart; variable products require `variant_id`. Products in inactive categories are rejected (422) and excluded from cart pricing. Optional `special_instructions` (maximum 500 characters) is retained on the order item. The server calculates the price from the selected product or variant, ignoring client-supplied prices.
- `PATCH /public/restaurants/{slug}/cart/items/{product}` — change a cart item's quantity and/or `special_instructions`. New clients use the returned `cart_item_id`; a product ID remains supported for unambiguous legacy cart items.
- `DELETE /public/restaurants/{slug}/cart/items/{product}` — remove a cart item using its `cart_item_id` (or an unambiguous legacy product ID).
- `POST /public/restaurants/{slug}/orders` — place an order from a non-empty cart; optional body fields: `customer_name`, `customer_phone`, `note`; an `Idempotency-Key` header scopes retries when provided, and legacy clients without one are idempotent per cart token. Replays return the original order; key reuse with a different request returns `409 idempotency_key_reused`. Uses counter-pay (payment at the restaurant counter) and is limited to 10 requests/minute. VAT, discount, and service charge are `0.00` until explicitly configured.
- `GET /public/orders/{order_number}?token={tracking_token}` — read a tracked order using its tracking token. The response includes payment status and item-level preparation status, served quantity, serving status, task progress, and the safe `unavailable` indicator. An unavailable item has a public payable `line_total` of `0.00`; adjusted order `subtotal` and `total` are returned. It omits `customer_phone`, `note`, and all exception reason, consent, and staff-actor details.
- `GET /public/orders/{order_number}/receipt?token={tracking_token}` — retrieve the immutable customer receipt for a completed order. The tracking token is required and never returned.

Cart reads, item changes, deletion, and checkout require `X-Cart-Token`; initial cart creation may omit it. Cart items include `cart_item_id`, `product_id`, optional `variant_id` and `variant_name`, a display `name`, quantity, special instructions, and server-calculated prices. Money calculations use decimal minor units and reject order totals that exceed the persisted decimal columns. Cart pricing and checkout reject legacy products whose currency differs from the restaurant currency with `422`; no currency conversion is performed. The Astro BFF reads the HttpOnly browser cookie and forwards the value server-to-server. Laravel creates `amarmenu_cart` as an HttpOnly, SameSite=Lax cookie with path `/`, max-age `604800`, and Secure in production. The BFF reads Laravel's `Set-Cookie` server-side and sets the browser cookie. Cart tokens are never returned in API/BFF JSON or exposed to JavaScript. The order `tracking_token` is distinct from the cart token; public tracking requires it. Order item names snapshot the selected size alongside the product name and price.

Public tracking includes `customer_name` when present, but omits `customer_phone` and `note`.

The customer ordering page is `/order/{slug}` for takeaway and `/t/{code}` for dine-in. Successful checkout redirects to `/orders/{number}` with the tracking token.

### Authenticated staff endpoints
These routes require `auth:sanctum` and tenant context; Laravel policies enforce restaurant membership and role permissions.

- `GET /restaurants/{restaurant}/tables` — cursor-paginated tenant tables ordered by `name, id`; query: `cursor` (opaque, optional), `per_page` (default 20, max 100). Returns `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `POST /restaurants/{restaurant}/tables` — create a table (owner/manager `tables.manage`).
- `PATCH /restaurants/{restaurant}/tables/{table}` — update a table (owner/manager `tables.manage`).
- `PATCH /restaurants/{restaurant}/tables/{table}/status` — update `available|occupied|bill_requested|payment_pending|cleaning` (owner/manager/waiter `tables.update_status`). Moving a table to `cleaning` or `available` is rejected while any associated order remains active/unpaid or an open table bill exists; table and order rows are locked during the release check and dine-in placement.
- `DELETE /restaurants/{restaurant}/tables/{table}` — delete a table (owner/manager `tables.manage`).
- `GET /restaurants/{restaurant}/orders` — cursor-paginated tenant orders for staff with order-view permission. Supports `cursor`, `per_page` (default 10, max 100), and optional `q`, `status`, and `type` filters. Ordered by `placed_at desc, id desc` and returns `meta: {per_page, next_cursor, prev_cursor, has_more}`.
- `GET /restaurants/{restaurant}/orders/overview` — tenant-scoped dashboard aggregates for staff with order-view permission: `today_orders`, `today_revenue` (excludes rejected and cancelled orders), `average_order_value` (sample excludes rejected and cancelled orders), `total_orders`, `non_cancelled_count` (counts orders excluding rejected and cancelled orders), `pending_count`, `status_counts`, `day_counts` (7 local dates in the restaurant timezone), and `recent_orders` (20 newest by `placed_at desc, id desc`). 200/403.
- `GET /restaurants/{restaurant}/orders/{order}` — show a tenant order for staff with order-view permission (read-only; does not mutate `opened_at`).
- `POST /restaurants/{restaurant}/orders/{order}/open` — mark a tenant order as opened by staff with order-view permission (idempotent; sets `opened_at` once and decrements the sidebar placed-order count).
- `POST /restaurants/{restaurant}/orders/{order}/confirm` — confirm a pending order (`orders.confirm`; owner/manager/waiter).
- `POST /restaurants/{restaurant}/orders/{order}/kitchen/accept` — record kitchen acceptance separately from restaurant confirmation (`orders.kitchen_process`; owner/manager/kitchen).
- `PATCH /restaurants/{restaurant}/orders/{order}/kitchen-tasks/{task}/status` — transition a station task `pending → preparing → ready`; serving is blocked until every station task for that item is ready (`orders.kitchen_process`).
- `POST /restaurants/{restaurant}/orders/{order}/items/{item}/servings` — record a positive serving quantity for a ready item; partial serving is supported and each event records the acting staff member (`orders.serve`; owner/manager/waiter).
- `POST /restaurants/{restaurant}/orders/{order}/reject` — reject only a `placed` or `confirmed` order with `{reason,request_source}`. `reason` is required (3–2,000 characters); `request_source` is `staff_decision` or `customer_request`. Uses the existing order-rejection permission and cannot run after a bill or payment allocation exists. The reason, source, actor, and transition are recorded in order/status history.
- `PATCH /restaurants/{restaurant}/orders/{order}/status` — legacy status adapter. Owner/manager only; remains for compatibility and records status history. `completed` requires every active item served, no unfinished kitchen task or pending/approved refund, and a fully settled order. Dine-in completion additionally requires bill membership and zero order and bill balances. Completion atomically creates one immutable order receipt and sale-recognition record. Setting `status=cancelled` additionally requires `{reason,request_source}` with the same reason/source rules as rejection; cancellation is limited to `placed|confirmed|preparing|ready`, no served quantity, no bill, and no payment allocation. Its reason and source are recorded in status history. A post-bill cancellation or repricing workflow is not supported.
- `POST /restaurants/{restaurant}/orders/{order}/items/{item}/unavailable` — mark one whole item line unavailable with `{reason,consent_method}` (`orders.manage`; owner/manager). The reason is 3–2,000 characters and `consent_method` is `phone` or `in_person`, attesting staff-recorded customer consent. Only `placed` or `confirmed` orders are eligible, before bill/payment, kitchen work, or serving starts; the last active item cannot be removed. A successful request retains the original item row, records immutable exception history and before/after totals, removes the full line amount from payable order subtotal/total, and cancels its pending kitchen tasks. A conflict returns `409 order_exception_conflict`; validation errors identify the relevant field. Billing snapshots only the adjusted order total if the adjustment wins the table/order lock first.
- Staff `OrderResource` responses include an `exceptions` collection with reason, consent method, acting staff member, removed amount, and before/after totals. These private fields are never included by `PublicOrderResource`. Public tracking is read-only; the tracking token cannot authorize cancellation or item changes.
- `GET /restaurants/{restaurant}/orders/{order}/receipt` — retrieve a completed order's immutable receipt (`bills.view`; owner/manager/cashier).
- `GET /restaurants/{restaurant}/table-bills` — cursor-paginated tenant table bills ordered by `created_at desc, id desc`; supports `cursor`, `per_page`, and optional `table_id`. Owner/Manager/Cashier with `bills.view`.
- `GET /restaurants/{restaurant}/table-bills/eligible-orders?table_id={table}` — cursor-paginated unpaid, active dine-in orders for the exact tenant, table and restaurant currency that are not already assigned to a bill.
- `POST /restaurants/{restaurant}/table-bills` — create an open consolidated bill from `{table_id, order_ids[]}`. Owner/Manager/Cashier with `bills.manage`.
- `GET /restaurants/{restaurant}/table-bills/{bill}` — read a tenant-scoped bill summary with an order count and aggregate snapshot amounts (`bills.view`).
- `GET /restaurants/{restaurant}/table-bills/{bill}/orders` — cursor-paginated tenant-scoped order membership snapshots, ordered by `created_at desc, id desc`; accepts `cursor` and bounded `per_page`, returns standard cursor metadata (`bills.view`).
- `POST /restaurants/{restaurant}/table-bills/{bill}/orders` — append eligible orders to an open bill (`bills.manage`). An order can belong to only one bill; conflicting concurrent assignments return `409`.
- `GET /restaurants/{restaurant}/table-bills/{bill}/payments` — cursor-paginated counter payments, newest first (`bills.view`).
- `GET /restaurants/{restaurant}/table-bills/{bill}/receipt` — compose an immutable print view from each completed order receipt. The bill must be settled and every member order completed (`bills.view`); this does not create a second receipt record.
- `POST /restaurants/{restaurant}/table-bills/{bill}/payments` — record a manual counter payment with `{method:"cash"|"bkash"|"nagad"|"card"|"other",amount,allocations:[{order_id,amount}],reference?,notes?}` and required `Idempotency-Key` header (`bills.payments.record`; owner/manager/cashier). The payment amount must equal its allocation sum; every allocation must reference an order on this bill and cannot exceed that order or bill's outstanding due. Concurrent cashiers serialize on the bill row; overpayment returns 422 and idempotency-key reuse with a different payload returns 409.
- `GET /restaurants/{restaurant}/table-bills/{bill}/refund-requests` — cursor-paginated refund requests (`bills.view`).
- `POST /restaurants/{restaurant}/table-bills/{bill}/refund-requests` — create `{payment_allocation_id,amount,reason}` as a pending manual refund request with required `Idempotency-Key` (`bills.refunds.request`; owner/manager/cashier). Pending requests reserve refundable value and block table release; identical retries return the same request, and a different payload with the same key conflicts.
- `POST /restaurants/{restaurant}/table-bills/{bill}/refund-requests/{request}/approve` — authorize a pending refund (`bills.refunds.approve`; owner/manager only). Approval reserves the amount but does not record cash paid or create a ledger event; the approved-but-unpaid request continues to block table release.
- `POST /restaurants/{restaurant}/table-bills/{bill}/refund-requests/{request}/record` — record the manually paid refund (`bills.refunds.record`; owner/manager/cashier). Appends one immutable refund and ledger event, marks the request `refunded`, and is safe to retry without duplicating the payout record.
- `POST /restaurants/{restaurant}/table-bills/{bill}/refund-requests/{request}/reject` — reject a pending request with `{reason}` (`bills.refunds.approve`; owner/manager only).
- `POST /restaurants/{restaurant}/table-bills/{bill}/payments/{payment}/adjustments` — append a payment reversal `{payment_allocation_id,amount,reason}` with required `Idempotency-Key` (`bills.adjustments.record`; owner/manager only). Adjustments cannot exceed the unreversed, unrefunded allocation and reopen the bill due.
- `GET /restaurants/{restaurant}/reports/financial-summary?range_days=7|30|90` — tenant-scoped financial summary (`reports.view`; owner/manager). Defaults to 7 days and returns decimal strings for `gross_sales`, `collections` (collection credits less payment reversals), current `outstanding_due` (open bills only), `total_refunds`, and `net_sales` (`gross_sales - total_refunds`), plus discounts, tax, service-charge totals, recognized order count, currency, and local report dates. Sales use completion/recognition time; collections and recorded refunds use their ledger event time. Aggregation reads immutable sale-recognition and financial-ledger entries; payment records are not counted as revenue.

Order status and payment status are separate. New orders start `placed`/`unpaid`; confirmation is `confirmed`, and kitchen acceptance is separately `waiting → accepted`. Each order item has its own station task state and served quantity. A product without an assigned station is routed to `General Kitchen`; station assignment is many-to-many for future expansion. Dine-in orders mark their table occupied, and multiple orders may reference the same table. VAT, discount, and service charge default to `0.00`.

Reasoned rejection/cancellation and unavailable-item changes are staff-only,
tenant-scoped actions. Rejection and cancellation stop before billing or
payment; cancellation also stops after any serving. Unavailable-item changes
are whole-line, consent-attested, pre-kitchen/pre-bill adjustments. They never
rewrite the original order-item row or finalized receipt, payment, refund, or
ledger history. The outbox writes empty-payload `order.cancelled` and
`order.item.unavailable` refresh hints; authorized polling remains authoritative.

Bills snapshot each selected order's subtotal, discount, tax, service charge, and total. One table may have multiple open bills, but each order is assigned at most once. Manual counter payments are allocated to specific bill-order memberships; paid amount is collections less payment reversals, and due is the non-negative remainder of the bill total. Approved-but-unpaid refunds reserve refundable value and block table release but do not change the ledger/payment status; once manually recorded, refunds do not increase bill due or reopen completed orders. Reversal adjustments do increase due. VAT, discount, and service charge remain zero unless explicitly configured.

The Astro BFF exposes same-origin `GET /api/dashboard/workflow-updates` for authenticated staff polling (`resource=orders|order|tables|bills|reports`, with tenant, filter, range, and cursor parameters) and `GET /api/orders/tracking?number={order_number}&token={tracking_token}` for public customer polling. Both return `Cache-Control: no-store`; the customer route returns only a progress snapshot and never echoes the tracking token. Tracking and receipt HTML/API responses also set `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`. `POST /api/orders/action` maps legacy status updates (including reasoned cancellation), while `POST /api/orders/workflow` maps staff rejection and unavailable-item workflow intents to tenant-scoped Laravel endpoints. `POST /api/table-bills/action` maps bill, payment, refund-request, approval, rejection, and adjustment actions; Laravel policies remain authoritative.

The Astro staff views are `/dashboard/tables`, `/dashboard/orders`, `/dashboard/orders/{id}`, `/dashboard/kitchen`, `/dashboard/serving`, `/dashboard/bills`, and `/dashboard/reports`. Cashiers can print settled table-bill receipts; customers can print completed order receipts from the tracking page. Staff order details may include customer phone and note; these fields are not returned by public tracking. Staff and customer views use bounded polling with retry/backoff; staff new-order sound alerts are opt-in and deduplicated. The legacy status adapter remains during the transition to explicit workflow actions. Payment/refund records are immutable; financial corrections use separate adjustment/refund records.

## Phase 6: Realtime hints (optional, disabled by default)

Laravel emits only the generic `{event_id, schema_version}` envelope on
permission-specific private channels named
`restaurants.{restaurant_id}.{orders|kitchen|serving|bills|tables|reports}`.
The event is a read-refresh hint only: clients must poll the authorized BFF
resource and must never mutate business state from a WebSocket payload. Customer
tracking has no channel and remains token-protected polling only.

- `POST /api/v1/broadcasting/auth` — Sanctum-authenticated, rate-limited Pusher channel signing. Private restaurant channels require an active membership with the audience permission. Presence channel `staff-sockets.{userId}` is allowed only for the authenticated user's own UUID and requires active staff membership; its user info contains only `{connected:true}`. Realtime must be enabled.
- `POST /api/realtime/auth` — same-origin Astro BFF route that accepts only allowlisted staff private channels and the authenticated user's presence channel, then forwards to Laravel using the HttpOnly `amarmenu_auth` cookie. It returns the Pusher signing response, not the normal API envelope, and never returns the Sanctum token or Reverb app secret. There is no Pusher user-auth endpoint; Reverb 1.15.0 does not support `pusher:signin`.

The transactional outbox is written with its source domain transaction. A
database-queue worker publishes stable event IDs; retry/replay can redeliver the
same ID, and clients deduplicate it before polling. Reverb, the worker, or the
scheduler may be unavailable without affecting an order/payment request; the
outbox remains durable and polling continues. Keep `REALTIME_ENABLED=false`
until browser-cookie, public WSS, signed-publish, and proxy-routing deployment
gates pass. Local active-connection revocation has passed; public staging and
production acceptance remain pending.
