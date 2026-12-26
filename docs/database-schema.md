# Database Schema

**Status:** Phases 1–7 implemented in code. Source of truth: `backend/database/migrations/`.

## Conventions
- UUID primary keys for API entities.
- Tenant-owned resources carry `restaurant_id`, indexed, with tenant-aware foreign keys; dependent rows such as `cart_items` inherit tenant scope through their parent cart.
- Timestamps stored in UTC. Currency defaults to `BDT` (ISO 4217) where applicable. Money columns use `decimal(12,2)`.
- Soft deletes for administrative records where appropriate (`restaurants`).

## Phase 1 tables

### users
- `id` uuid PK
- `name` string
- `email` string unique; case-insensitive unique index on `lower(email)`
- `phone` string nullable
- `password` string
- `is_super_admin` boolean default false
- `status` string default `active`
- `last_login_at` timestamp nullable
- `email_verified_at` timestamp nullable
- `remember_token`, timestamps
- Cursor-list index: (`name`,`email`,`id`) for the platform user list.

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
- Indexes: `status`, `created_at`, (`created_at`,`id`), (`status`,`created_at`,`id`)

### restaurant_members
- `id` uuid PK
- `restaurant_id` uuid FK -> `restaurants` cascade delete
- `user_id` uuid FK -> `users` cascade delete
- `role` string (`owner|manager|cashier|waiter|kitchen`)
- `status` string default `active` (`active|inactive`)
- `invited_at` timestamp nullable (pending invitation marker; hidden PII until accepted)
- `invitation_token_hash` string(64) nullable (SHA-256 of existing-user invitation token)
- `invitation_expires_at` timestamp nullable (7-day invitation expiry)
- `password_setup_required` bool default false (new-user invitation activated by password reset)
- timestamps
- Unique: (`restaurant_id`, `user_id`)
- Indexes: (`user_id`, `role`), (`restaurant_id`, `created_at`, `id`), (`restaurant_id`, `status`, `invited_at`)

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
- Indexes: (`restaurant_id`, `created_at`), (`created_at`, `id`), (`restaurant_id`, `created_at`, `id`)

### auth/support tables
- `personal_access_tokens` (Sanctum) including `expires_at`
- `password_reset_tokens`, `sessions` (Laravel defaults)
- `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs` (Laravel defaults)

## Deferred (later phases)
order_status_histories, restaurant_settings, restaurant_subscriptions, restaurant_invitations.

## Phase 2 tables
### menu_categories
- `id` uuid PK, `restaurant_id` uuid FK cascade, `name`, `description` nullable, `sort_order` int default 0, `is_active` bool default true, timestamps.
- Indexes: (`restaurant_id`,`sort_order`), (`restaurant_id`,`is_active`), (`restaurant_id`,`sort_order`,`name`,`id`). Global tenant scope via `BelongsToRestaurant`.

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
- Indexes: (`restaurant_id`,`order_id`) and unique (`id`,`restaurant_id`,`order_id`) for tenant-scoped exception references. Item names (including a selected variant name) and prices are snapshots so an order remains readable if a menu product or variant is later deleted. Unavailable-item handling preserves these stored values; the resource projects the unavailable line as non-payable (`line_total: "0.00"`).

### order_item_exceptions
- Append-only UUID row with `restaurant_id`, `order_id`, `order_item_id`, required `actor_id`, `reason`, `consent_method` (`phone|in_person`), `removed_amount`, `subtotal_before`, `subtotal_after`, `total_before`, `total_after`, and creation time.
- Composite foreign keys bind the order and item to the same restaurant and order; a unique tenant/order/item constraint permits one unavailable exception per item. Index: (`restaurant_id`,`order_id`,`created_at`,`id`).
- PostgreSQL and SQLite triggers reject updates and deletes. The migration's `down()` refuses rollback while exception history exists; an empty migration can be rolled back and reapplied. The amount snapshots are audit history, while the order subtotal/total remain mutable only before bill/payment and are used by a later bill snapshot.

### kitchen_stations and menu_product_kitchen_station
- `kitchen_stations`: `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `name` string, `is_general` and `is_active` bool, timestamps; unique (`restaurant_id`,`name`).
- `menu_product_kitchen_station`: menu product/station UUID pair PK with timestamps. The many-to-many assignment supports future products routed to multiple stations; initial ordering creates a `General Kitchen` station/task when no active station is assigned.

### kitchen_tasks
- `id` uuid PK, `restaurant_id` uuid FK -> `restaurants` cascade, `order_id` uuid FK -> `orders` cascade, `order_item_id` uuid FK -> `order_items` cascade, `kitchen_station_id` uuid FK -> `kitchen_stations` restrict, `station_name` string snapshot, `status` string default `pending` (`pending|preparing|ready|cancelled`), timestamps. Only the unavailable-item exception workflow may cancel pending tasks; cancelled tasks do not block the remaining active order items.
- Unique (`order_item_id`,`kitchen_station_id`); indexes (`restaurant_id`,`status`,`created_at`) and (`restaurant_id`,`order_id`). The order becomes ready only when all station tasks are ready.

### order_status_histories and order_item_status_histories
- `order_status_histories`: UUID PK, tenant/order UUID FKs, nullable actor user FK, nullable `from_status`, `to_status`, `source`, nullable JSON metadata, `created_at`; indexed by (`restaurant_id`,`order_id`,`created_at`).
- `order_item_status_histories`: UUID PK, tenant/order/item UUID FKs, nullable kitchen-task and actor UUID FKs, `workflow` (`preparation|serving|exception`), nullable from-state, to-state, nullable quantity, source and `created_at`; indexed by (`restaurant_id`,`order_item_id`,`created_at`). Both tables are append-only through application workflows; legacy rows are backfilled with a null actor and `legacy_backfill` source. Rejection/cancellation history metadata includes the reason and request source; item/task exception transitions retain actor attribution.

### order_idempotency_keys
- UUID PK, `restaurant_id` FK -> `restaurants` cascade, client `key`, SHA-256 `request_hash`, nullable `order_id` FK -> `orders` null on delete, timestamps; unique (`restaurant_id`,`key`). The cart token is included in the hash and is never stored in this table.

### table_bills and table_bill_orders
- `table_bills`: UUID PK, `restaurant_id` FK -> `restaurants`, `restaurant_table_id`, ISO `currency`, `status` default `open`, nullable `created_by` FK -> `users` null on delete, timestamps. Composite foreign key (`restaurant_table_id`,`restaurant_id`) ensures the table belongs to the same restaurant. Indexes support tenant/status/creation-time cursor listing and tenant/table/status lookup.
- `table_bill_orders`: UUID PK, `table_bill_id`, `order_id`, `restaurant_id`, `restaurant_table_id`, `currency`, order financial snapshots (`subtotal`, `discount_amount`, `tax_amount`, `service_charge_amount`, `total`) as `decimal(12,2)`, timestamps. `order_id` is unique; composite foreign keys require the bill and source order to match tenant, table, and currency. Membership rows are created transactionally and have no edit/delete API.
- Bill totals are exact sums of membership snapshots. Paid amount is immutable counter collections less reversal adjustments; due is the non-negative remainder. Approved refunds affect payment status and refund reporting but do not increase bill due or reopen completed orders.
- A table may have multiple open bills with disjoint order membership. Bill creation marks the table `payment_pending`; application-level release/deletion guards prevent release to `available`/`cleaning` or table deletion while an open bill exists.

## Phase 4 tables
### counter_payments and payment_allocations
- `counter_payments`: UUID PK; restaurant, table bill, table, and ISO currency; method (`cash|bkash|nagad|card|other`); decimal amount; bill-scoped idempotency key and request hash; cashier user ID/name snapshot; optional reference/notes; timestamps. Composite FK binds the payment to a bill for the same restaurant, table, and currency. Confirmed payments are immutable in the database.
- `payment_allocations`: UUID PK; payment, bill-order membership, order, restaurant, table, currency, decimal amount, and creation time. Composite FKs require the allocation's payment and bill-order membership to match the same restaurant, bill, table, order, and currency. Each payment may allocate once to each bill-order membership. Allocation records are immutable.
- A payment's amount must exactly equal the sum of its allocations. Each allocation is checked against its specific order's due and the locked bill outstanding balance. Bill/order row locking serializes concurrent counter payment requests.

### refund_requests, payment_refunds, and payment_adjustments
- `refund_requests`: UUID PK; original allocation/payment/order/bill/table/restaurant/currency references; amount, reason, status (`pending|approved|rejected|refunded`), bill-scoped idempotency key/request hash, requester/reviewer IDs and name snapshots, decision reason/time, timestamps. Pending and approved-but-unpaid amounts reserve refundable value and prevent unsafe table release. Identical request retries return the same row.
- `payment_refunds`: immutable UUID financial event tied by composite FKs to its approved request and original allocation/payment/order/bill/table/restaurant/currency; includes amount, approving user/name, manually recording user/name, reason, and creation time. Approval alone creates no refund or ledger entry; actual manual payout creates one event and advances the request to `refunded`.
- `payment_adjustments`: immutable UUID reversal event tied to the original allocation/payment/order/bill/table/restaurant/currency; includes amount, bill-scoped idempotency key/hash, recorder/name, reason, and creation time. Reversals reduce effective collections and may reopen bill due; they cannot exceed the unrefunded/unreversed allocation.

### financial_ledger_entries
- Immutable UUID entries have restaurant, table bill, table, order, currency, explicit purpose/direction, positive decimal amount, source type/UUID, unique source reference, exactly one matching source FK (`payment_allocation_id`, `payment_refund_id`, or `payment_adjustment_id`), and creation time.
- Purpose/source constraints: allocation → `counter_collection/credit`; refund → `counter_refund/debit`; adjustment → `payment_reversal/debit`. Both (`source_type`,`source_id`) and `source_reference` are unique, preventing duplicate recognition. One collection ledger entry is written per order allocation; the parent payment is not counted again.
- Counters and summaries use decimal strings/minor-unit arithmetic, never binary floating-point totals. Table bill paid/due excludes refunds; refund status is tracked separately.
- Append-only triggers reject updates/deletes on payments, allocations, refunds, adjustments, and ledger entries. Refund-request idempotency keys are unique per bill; approved-but-unpaid requests remain reserved and block table release. The migration's `down()` refuses rollback while any financial-history/request row exists; operators must use a reviewed forward fix or recovery rather than dropping financial history.
- Ledger/reporting definitions: **Gross Sales** is the sum of completed-order sale recognitions (recognized once, never from both sales and collections); **Collections** is collection credits less payment-reversal debits; **Outstanding Due** is the current non-negative due on open bills; **Total Refunds** is recorded refund debits; **Net Sales** is Gross Sales less Total Refunds. Sales use `recognized_at`; collections and refunds use ledger `created_at`. Refunds remain separate from bill due, and a payment/allocation is never counted as revenue a second time.

## Phase 5 tables
### order_receipts and sale_recognitions
- `order_receipts`: UUID PK; restaurant/order, optional bill-order/bill/table references, currency, unique receipt number, immutable JSON snapshot, issue time, and creation time. Tenant-aware composite foreign keys bind a receipt to the completed order and, when present, its bill membership.
- `sale_recognitions`: UUID PK; restaurant/order/receipt, optional bill-order/bill/table references, currency, decimal subtotal, discount, tax, service charge, and gross amount, unique source reference, and recognition time. Unique order and source constraints prevent duplicate sale recognition.
- Both tables are append-only in PostgreSQL and SQLite. A customer's public receipt is available only through the order tracking token. A table-bill receipt composes all immutable order snapshots and is only available once the bill is settled and every order is complete; it does not create a second financial recognition.
- Reports aggregate recognition and ledger entries in tenant-scoped bounded chunks using decimal minor-unit arithmetic. Gross sales are recognized at completion; collections and recorded refunds are recognized at their ledger event timestamps; current outstanding due is calculated from open bills. Discounts, tax, and service-charge components are reported separately.

## SaaS Administration tables (unnumbered workstream)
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

## Phase 6: Realtime outbox table
### realtime_outbox_events
- `id` UUID primary key and stable event ID; `restaurant_id` UUID FK to `restaurants` with `RESTRICT` on delete; `event_type` string(80); `schema_version` unsigned small integer default 1; `aggregate_type` string(64); `aggregate_id` string(64); unique `source_reference` string(191); `payload` JSON; `created_at` and `available_at` timestamps; `delivery_attempts` unsigned integer default 0; nullable UUID `lease_token`, `lease_expires_at`, `published_at`, `failed_at`, and `last_error` string(1024).
- Indexes: unique `source_reference`; due-scan composite (`published_at`,`failed_at`,`available_at`,`lease_expires_at`); tenant/age composite (`restaurant_id`,`created_at`).
- Rows are inserted in the same PostgreSQL transaction as the source workflow change. Current event payloads are empty; the client-visible event contains only the stable `id` as `event_id` and `schema_version`.
- The migration refuses rollback if any outbox row exists, regardless of delivery state. Keep the table and all pending, failed, and retained rows during application rollback; never delete event history to force a rollback.
