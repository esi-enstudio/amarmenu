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
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `name` string, `code` string(8) unique, `is_active` bool default true, timestamps.
- Index: (`restaurant_id`,`is_active`). Public lookup and QR generation accept active table codes only.

### carts
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `restaurant_table_id` nullable FK -> `restaurant_tables` null on delete, `token` string(64) unique, `fulfillment_type` string, `expires_at` timestamp nullable, timestamps.
- Index: (`restaurant_id`,`expires_at`). Cart tokens identify guest carts; they are transported only in the HttpOnly `amarmenu_cart` cookie and `X-Cart-Token` request header, never in API/BFF JSON.

### cart_items
- `id` uuid PK, `cart_id` uuid FK -> `carts` cascade, `menu_product_id` uuid FK -> `menu_products` cascade, `menu_product_variant_id` nullable uuid FK -> `menu_product_variants` cascade, `quantity` unsigned integer, timestamps.
- Unique: (`cart_id`,`menu_product_id`,`menu_product_variant_id`); cart mutations lock the parent cart when coalescing items.

### orders
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `restaurant_table_id` nullable FK -> `restaurant_tables` null on delete, `order_number` string unique, `tracking_token` string(64) unique, `fulfillment_type` string, `status` string, `customer_name` nullable string, `customer_phone` nullable string, `note` nullable text, `currency` char(3) default BDT, `subtotal` and `total` decimal(12,2), `placed_at` timestamp, timestamps.
- Index: (`restaurant_id`,`status`,`placed_at`). Tracking tokens are distinct from cart tokens; public tracking omits phone and note.

### order_items
- `id` uuid PK, `order_id` uuid FK -> `orders` cascade, `restaurant_id` uuid FK -> `restaurants` cascade, `menu_product_id` nullable FK -> `menu_products` null on delete, `product_name` string snapshot, `quantity` unsigned integer, `unit_price` and `line_total` decimal(12,2), timestamps.
- Index: (`restaurant_id`,`order_id`). Item names (including a selected variant name) and prices are snapshots so an order remains readable if a menu product or variant is later deleted.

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
