# Database Schema

**Status:** Phase 1 foundation. Source of truth: `backend/database/migrations/`.

## Conventions
- UUID primary keys for externally exposed entities (`users`, `restaurants`, `restaurant_members`, `audit_logs`).
- `restaurant_id` on every tenant-owned table, indexed; tenant-aware foreign keys.
- Timestamps stored in UTC. Currency default `BDT` (ISO 4217). Money columns `decimal(12,2)` (none transacted in Phase 1).
- Soft deletes for administrative records where appropriate (`restaurants`).

## Phase 1 tables
### users
- id (uuid, pk), name, email (unique), phone (nullable), password, is_super_admin (bool, default false), status (string, default active), email_verified_at, timestamps.

### restaurants
- id (uuid, pk), name, slug (unique), description/logo_path/cover_path/phone/email/address (nullable), status (pending|active|suspended|rejected, default pending), timezone (default `Asia/Dhaka`), currency (default `BDT`), approved_at (nullable), timestamps, softDeletes. Indexes: status, created_at.

### restaurant_members
- id (uuid, pk), restaurant_id (fk -> restaurants cascade), user_id (fk -> users cascade), role (owner|manager|cashier|kitchen), status (active|inactive, default active), timestamps. Unique (restaurant_id, user_id). Index (user_id, role).

### audit_logs
- id (uuid, pk), restaurant_id (nullable fk), user_id (nullable fk), action, entity_type, entity_id (uuid nullable), metadata (jsonb nullable), ip_address (nullable), created_at. Index (restaurant_id, created_at).

### auth/support tables
- personal_access_tokens (Sanctum), password_reset_tokens, sessions (Laravel defaults).

## Deferred (later phases)
categories, products, restaurant_tables, orders, order_items, order_status_histories, restaurant_settings, subscription_plans, restaurant_subscriptions, subscription_payments, restaurant_invitations.
