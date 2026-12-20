# Database Schema

**Status:** Phase 1 foundation (implemented). Source of truth: `backend/database/migrations/`.

## Conventions
- UUID primary keys for externally exposed entities (`users`, `restaurants`, `restaurant_members`, `audit_logs`).
- `restaurant_id` on every tenant-owned table, indexed; tenant-aware foreign keys.
- Timestamps stored in UTC. Currency default `BDT` (ISO 4217). Money columns `decimal(12,2)` (none transacted in Phase 1).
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
categories, products, restaurant_tables, orders, order_items, order_status_histories, restaurant_settings, subscription_plans, restaurant_subscriptions, subscription_payments, restaurant_invitations.

## Phase 2 tables
### menu_categories
- `id` uuid PK, `restaurant_id` uuid FK cascade, `name`, `description` nullable, `sort_order` int default 0, `is_active` bool default true, timestamps.
- Indexes: (`restaurant_id`,`sort_order`), (`restaurant_id`,`is_active`). Global tenant scope via `BelongsToRestaurant`.

### menu_products
- `id` uuid PK, `restaurant_id` uuid FK cascade, `menu_category_id` uuid FK -> `menu_categories` cascade, `name`, `description` nullable, `price` decimal(12,2), `currency` char(3) default BDT, `image_path` nullable, `is_available` bool default true, `sort_order` int default 0, timestamps.
- Indexes: (`restaurant_id`,`menu_category_id`), (`restaurant_id`,`is_available`). Global tenant scope via `BelongsToRestaurant`.
