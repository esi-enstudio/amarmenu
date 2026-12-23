# Database Schema

**Status:** Phases 1–3 implemented. Source of truth: `backend/database/migrations/`.

## Conventions
- UUID primary keys for API entities.
- Tenant-owned resources carry `restaurant_id`, indexed, with tenant-aware foreign keys; dependent rows such as `cart_items` inherit tenant scope through their parent cart.
- Timestamps stored in UTC. Currency defaults to `BDT` (ISO 4217) where applicable. Money columns use `decimal(12,2)`.
- Soft deletes for administrative records where appropriate (`restaurants`).

## Phase 1 tables

### users
- `id` uuid PK
- `name` string
- `email` string unique
- `phone` string nullable
- `password` string
- `is_super_admin` boolean default false
- `status` string default `active`
- `last_login_at` timestamp nullable
- `email_verified_at` timestamp nullable
- `remember_token`, timestamps

### restaurants
- `id` uuid PK
- `name` string
- `slug` string unique
- `description` text nullable
- `logo_path` string nullable
- `cover_path` string nullable
- `phone` string nullable
- `email` string nullable
- `address` text nullable
- `status` string default `pending` (`pending|active|suspended|rejected`)
- `timezone` string default `Asia/Dhaka`
- `currency` string(3) default `BDT`
- `subscription_plan_id` uuid nullable FK -> `subscription_plans` null on delete
- `subscription_expires_at` timestamp nullable
- `approved_at` timestamp nullable
- timestamps, softDeletes
- Indexes: `status`, `created_at`

### restaurant_members
- `id` uuid PK
- `restaurant_id` uuid FK -> `restaurants` cascade delete
- `user_id` uuid FK -> `users` cascade delete
- `role` string (`owner|manager|cashier|kitchen`)
- `status` string default `active` (`active|inactive`)
- timestamps
- Unique: (`restaurant_id`, `user_id`)
- Index: (`user_id`, `role`)

### audit_logs
- `id` uuid PK
- `restaurant_id` uuid nullable FK -> `restaurants` null on delete
- `user_id` uuid nullable FK -> `users` null on delete
- `action` string
- `entity_type` string
- `entity_id` uuid nullable
- `metadata` json/jsonb nullable
- `ip_address` string nullable
- `created_at` timestamp nullable
- Index: (`restaurant_id`, `created_at`)

### auth/support tables
- `personal_access_tokens` (Sanctum) including `expires_at`
- `password_reset_tokens`, `sessions` (Laravel defaults)
- `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs` (Laravel defaults)

## Deferred (later phases)
order_status_histories, restaurant_settings, restaurant_subscriptions, restaurant_invitations.

## Phase 2 tables
### menu_categories
- `id` uuid PK, `restaurant_id` uuid FK cascade, `name`, `description` nullable, `sort_order` int default 0, `is_active` bool default true, timestamps.
- Indexes: (`restaurant_id`,`sort_order`), (`restaurant_id`,`is_active`). Global tenant scope via `BelongsToRestaurant`.

### menu_products
- `id` uuid PK, `restaurant_id` uuid FK cascade, `menu_category_id` uuid FK -> `menu_categories` cascade, `name`, `description` nullable, `price` decimal(12,2), `is_variable` bool default false, `currency` char(3) default BDT, `image_path` nullable primary image path, `is_available` bool default true, `sort_order` int default 0, timestamps. For variable products, `price` is the least expensive variant price.
- Indexes: (`restaurant_id`,`menu_category_id`), (`restaurant_id`,`is_available`), (`restaurant_id`,`sort_order`,`name`,`id`), (`restaurant_id`,`menu_category_id`,`sort_order`,`name`,`id`), unique (`restaurant_id`, `lower(name)`). Global tenant scope via `BelongsToRestaurant`.

### menu_product_variants
- `id` uuid PK, `menu_product_id` uuid FK -> `menu_products` cascade, `name` string(100), `price` decimal(12,2), `sort_order` unsigned int default 0, timestamps.
- Index: (`menu_product_id`,`sort_order`). Tenant ownership is inherited through the parent product.

### menu_product_images
- `id` uuid PK, `menu_product_id` uuid FK -> `menu_products` cascade, `image_path`, `sort_order`, timestamps; stores ordered additional product images.

### menu_product_reviews
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `menu_product_id` uuid FK -> `menu_products` cascade, `reviewer_name` nullable string(120), `rating` unsigned tiny integer (1-5), `comment` nullable text, timestamps.
- Indexes: (`menu_product_id`,`created_at`,`id`), (`restaurant_id`,`menu_product_id`). Global tenant scope via `BelongsToRestaurant`; changes invalidate the public menu cache scope.

## Phase 3 tables
### restaurant_tables
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `name` string, `code` string(8) unique, `is_active` bool default true, `status` string default `available` (`available|occupied|bill_requested|payment_pending|cleaning`), timestamps.
- Index: (`restaurant_id`,`is_active`). Public lookup and QR generation accept active table codes only.
- A table is released only after all associated orders are settled and staff move the table through cleaning; order placement and release lock the table row.

### carts
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `restaurant_table_id` nullable FK -> `restaurant_tables` null on delete, `token` string(64) unique, `fulfillment_type` string, `expires_at` timestamp nullable, timestamps.
- Index: (`restaurant_id`,`expires_at`). Cart tokens identify guest carts; they are transported only in the HttpOnly `amarmenu_cart` cookie and `X-Cart-Token` request header, never in API/BFF JSON.

### cart_items
- `id` uuid PK, `cart_id` uuid FK -> `carts` cascade, `menu_product_id` uuid FK -> `menu_products` cascade, `menu_product_variant_id` nullable uuid FK -> `menu_product_variants` cascade, `quantity` unsigned integer, `special_instructions` nullable text, timestamps.
- Unique: (`cart_id`,`menu_product_id`,`menu_product_variant_id`); cart mutations lock the parent cart when coalescing items.

### orders
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `restaurant_table_id` nullable FK -> `restaurant_tables` null on delete, `order_number` string unique, `tracking_token` string(64) unique, `fulfillment_type` string, `status` string (`placed|confirmed|preparing|ready|served|completed|rejected|cancelled`), `kitchen_status` string default `waiting` (`waiting|accepted`), `payment_status` string default `unpaid` (`unpaid|partially_paid|paid|refunded|partially_refunded`), `customer_name` nullable string, `customer_phone` nullable string, `note` nullable text, `rejection_reason` nullable text, `currency` char(3) default BDT, `subtotal`, `discount_amount`, `tax_amount`, `service_charge_amount`, and `total` decimal(12,2), `placed_at` timestamp, nullable `confirmed_at`, `rejected_at`, `completed_at`, timestamps.
- Index: (`restaurant_id`,`status`,`placed_at`). Tracking tokens are distinct from cart tokens; public tracking omits phone and note.
- `total` is the grand total. Discount, tax/VAT, and service charge are `0.00` unless explicitly configured; all current calculations use decimal minor units. Order, kitchen, and payment statuses remain independent.

### order_items
- `id` uuid PK, `order_id` uuid FK -> `orders` cascade, `restaurant_id` uuid FK -> `restaurants` cascade, `menu_product_id` nullable FK -> `menu_products` null on delete, `product_name` string snapshot, `special_instructions` nullable text, `quantity` unsigned integer, `served_quantity` unsigned integer default 0, `unit_price` and `line_total` decimal(12,2), timestamps.
- Index: (`restaurant_id`,`order_id`). Item names (including a selected variant name) and prices are snapshots so an order remains readable if a menu product or variant is later deleted.

### kitchen_stations and menu_product_kitchen_station
- `kitchen_stations`: `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `name` string, `is_general` and `is_active` bool, timestamps; unique (`restaurant_id`,`name`).
- `menu_product_kitchen_station`: menu product/station UUID pair PK with timestamps. The many-to-many assignment supports future products routed to multiple stations; initial ordering creates a `General Kitchen` station/task when no active station is assigned.

### kitchen_tasks
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `order_id` uuid FK -> `orders` cascade, `order_item_id` uuid FK -> `order_items` cascade, `kitchen_station_id` uuid FK -> `kitchen_stations` restrict, `station_name` string snapshot, `status` string default `pending` (`pending|preparing|ready`), timestamps.
- Unique (`order_item_id`,`kitchen_station_id`); indexes (`restaurant_id`,`status`,`created_at`) and (`restaurant_id`,`order_id`). The order becomes ready only when all station tasks are ready.

### order_status_histories and order_item_status_histories
- `order_status_histories`: UUID PK, tenant/order UUID FKs, nullable actor user FK, nullable `from_status`, `to_status`, `source`, nullable JSON metadata, `created_at`; indexed by (`restaurant_id`,`order_id`,`created_at`).
- `order_item_status_histories`: UUID PK, tenant/order/item UUID FKs, nullable kitchen-task and actor UUID FKs, `workflow` (`preparation|serving`), nullable from-state, to-state, nullable quantity, source and `created_at`; indexed by (`restaurant_id`,`order_item_id`,`created_at`). Both tables are append-only through application workflows; legacy rows are backfilled with a null actor and `legacy_backfill` source.

### order_idempotency_keys
- UUID PK, `restaurant_id` FK -> `restaurants` cascade, client `key`, SHA-256 `request_hash`, nullable `order_id` FK -> `orders` null on delete, timestamps; unique (`restaurant_id`,`key`). The cart token is included in the hash and is never stored in this table.

### table_bills and table_bill_orders
- `table_bills`: UUID PK, `restaurant_id` FK -> `restaurants`, `restaurant_table_id`, ISO `currency`, `status` default `open`, nullable `created_by` FK -> `users` null on delete, timestamps. Composite foreign key (`restaurant_table_id`,`restaurant_id`) ensures the table belongs to the same restaurant. Indexes support tenant/status/creation-time cursor listing and tenant/table/status lookup.
- `table_bill_orders`: UUID PK, `table_bill_id`, `order_id`, `restaurant_id`, `restaurant_table_id`, `currency`, order financial snapshots (`subtotal`, `discount_amount`, `tax_amount`, `service_charge_amount`, `total`) as `decimal(12,2)`, timestamps. `order_id` is unique; composite foreign keys require the bill and source order to match tenant, table, and currency. Membership rows are created transactionally and have no edit/delete API.
- Bill totals are exact sums of membership snapshots. In Phase 3, paid is projected as `0.00` and due as the full total; this schema does not record payment allocations or refunds. Orders and payment statuses remain unchanged by bill creation.
- A table may have multiple open bills with disjoint order membership. Bill creation marks the table `payment_pending`; application-level release/deletion guards prevent release to `available`/`cleaning` or table deletion while an open bill exists.

## Phase 6 tables
### subscription_plans
- `id` uuid PK, `name` string, `slug` string unique, `description` nullable text, `price` decimal(10,2) default 0, `currency` char(3) default BDT, `billing_period` string default `monthly`, `max_products`/`max_tables`/`max_staff` unsigned integer nullable (null = unlimited), `max_images_per_product` unsigned integer default 1 (positive integer, minimum 1), `features` json nullable, `feature_flags` json nullable (boolean feature map: `variable_products`, `product_gallery`), `is_active` bool default true, `sort_order` unsigned integer default 0, timestamps.
- Index: `is_active`. Default seed plans: Free and Premium.

### platform_settings
- Singleton row (no tenant FK).
- `id` uuid PK, `bkash_number` nullable string, `nagad_number` nullable string, `bank_name` nullable string, `bank_account_name` nullable string, `bank_account_number` nullable string, `bank_branch` nullable string, `routing_number` nullable string, `payment_instructions` nullable text, `require_manual_approval` boolean default true, `default_subscription_plan_id` uuid nullable indexed, `default_currency` char(3) default `BDT`, `default_timezone` string default `Asia/Dhaka`, `support_email` nullable string default `support@amarmenu.app`, timestamps.
- bKash/Nagad receiving numbers, when set, are exactly 11 digits; `routing_number`, when set, contains digits only. Created on first read/update with defaults; registration and restaurant creation use the onboarding defaults, and the public Contact/FAQ pages read `support_email`. Updates are recorded in `audit_logs` (`platform_settings.updated`).

### subscription_payments
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `subscription_plan_id` nullable FK -> `subscription_plans` null on delete, `method` string (`bkash|nagad|bank_transfer`), `transaction_id` string unique, `sender_reference` string, `amount` decimal(10,2), `currency` char(3) default BDT, `status` string default `pending` (`pending|verified|rejected`), `notes` nullable text, `review_notes` nullable text, `reviewed_by` nullable FK -> `users` null on delete, `reviewed_at` timestamp nullable, `rejection_reason` nullable text, timestamps.
- Indexes: `status`, (`restaurant_id`,`created_at`).
