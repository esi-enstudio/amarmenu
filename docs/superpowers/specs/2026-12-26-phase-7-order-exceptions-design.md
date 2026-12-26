# Phase 7: Order Exceptions and Final Hardening

**Status:** Proposed design; implementation has not been approved or started.

## Intent

Give restaurant staff a safe, auditable way to resolve order rejection,
cancellation, and unavailable-item problems after checkout. Preserve tenant
isolation, customer consent, and the existing immutable payment/refund history.

## Current state

- Staff can cancel orders through the generic status endpoint without a reason.
- `OrderWorkflowService::reject()` records a reason, but no staff API route
  currently exposes that operation.
- Order status history records the actor and transition; rejection reason is
  also stored on the order. Cancellation has no equivalent reason field.
- Public tracking is read-only and uses a long-lived bearer token. It must not
  be reused to authorize cancellation or item/price changes.
- Payment allocations, adjustments, refunds, receipts, and sale-recognition
  records are ledger-oriented. Table release already blocks open bills,
  unsettled orders, and pending or approved refunds.
- Online payment gateways remain out of scope.

## Goals

- Require an attributable reason for staff rejection and cancellation, with
  server-enforced status boundaries and tenant/permission checks.
- Provide an auditable unavailable-item adjustment that never silently changes
  an order or bill total.
- Preserve original order-item, bill, receipt, payment, refund, and ledger
  history; calculate any revised payable/refundable amount on the server.
- Keep table release and order completion blocked while relevant financial or
  refund work remains unresolved.
- Keep all customer-facing strings in the existing English/Bangla translation
  system and preserve polling as the authoritative workflow.

## Non-goals

- Public customer mutation endpoints or customer accounts.
- Reusing tracking tokens for write authorization.
- Online payment, delivery, inventory management, or product substitution.
- Production deployment or enabling Phase 6 realtime.
- Rewriting completed orders, finalized receipts, confirmed payments, or
  existing financial-ledger entries.

## Approaches

1. **Staff-managed exceptions (recommended).** A logged-in, authorized staff
   member records the reason and the outcome. For an unavailable item, staff
   records whether consent was obtained in person or by phone and attests to
   that consent. Public tracking remains read-only. This uses the existing
   staff identity and avoids creating a new public credential or requiring an
   unconfigured message-delivery channel.
2. **Customer self-service actions.** Issue a separate, short-lived,
   order-scoped capability for cancellation and item-consent decisions. This
   requires secure token storage, expiry/revocation, delivery and recovery
   behavior, and a public action flow. The current tracking token is not a
   suitable substitute.
3. **Reason-only cancellation.** Add reasoned reject/cancel actions but defer
   unavailable-item repricing. This is smaller, but leaves a common post-order
   exception unresolved.

The proposed direction is approach 1. The staff consent attestation is an
explicit trade-off; no public tracking credential grants write access.

## Proposed behavior

- Rejection is available only while an order is `placed` or `confirmed`.
- Staff cancellation is available only through `ready`, while no item has been
  served, and before a bill or payment allocation exists. It requires a reason
  and uses the existing role/permission model. Completed orders remain
  immutable. Post-bill cancellation is not introduced in this phase because
  the current bill workflow has no immutable bill-void adjustment.
- Customers do not cancel orders directly in this phase. A customer who asks
  to cancel contacts the restaurant; staff records that source and the reason.
- An unavailable-item adjustment is limited to items whose preparation and
  serving have not started. Staff removes one whole order-item line, records
  the reason and consent method, and confirms the server-calculated change.
  Partial-quantity adjustments and substitutions are not included.
- The order-item exception is append-only and linked to the order/item and
  acting staff member. The original item row is retained and marked
  unavailable through its exception record. Because no bill or payment exists
  at this point, the active order subtotal/total may be recalculated; the
  exception records the before/after amounts. Later bills snapshot the
  adjusted order total.
- Kitchen tasks for the unavailable line become cancelled with status history;
  cancelled tasks do not appear as work to prepare or block completion of the
  remaining active items. If every line becomes unavailable, cancel the whole
  order with a reason instead of completing an empty order; do not allow the
  final active line to be removed as a standalone item exception.
- Existing allocations are never rewritten. The proposed cutoff rejects an
  adjustment or cancellation once a bill or allocation exists. If a legacy
  exception has collected money, use the existing approval-gated manual refund
  workflow without changing the order/bill snapshot; never automatically issue
  a refund or erase a collection. Completed orders, receipts, and
  sale-recognition records remain immutable. Bill-level cancellation/voiding
  after billing is a separate future design.
- Pending/approved refunds continue to block table release. Public tracking
  shows only the existing safe order projection, not internal exception notes.

## Constraints and acceptance

- Laravel remains authoritative for permission, state transitions, pricing,
  adjustment validation, and financial reconciliation; Astro remains a BFF.
- Use additive schema changes only. Scope every exception and financial lookup
  by `restaurant_id`; preserve existing API envelope and polling behavior.
- Test reason validation, valid/invalid transition boundaries, consent
  attestation, server-side amount calculations, immutable history, refund
  reconciliation, pending-refund/table-release behavior, and cross-tenant
  denial. Include PostgreSQL tests for transaction/locking behavior where the
  change introduces concurrency.
- Verify UI validation and English/Bangla coverage. Run backend tests and Pint,
  frontend tests/lint/typecheck/build, plus migration checks.
- Keep Phase 6 deployment status unchanged and `REALTIME_ENABLED=false`.

## Decisions still needing approval

The builder check identified three decisions that change the implementation.
Until approved, use these conservative defaults:

1. Keep customer actions staff-managed. Do not authorize changes with the
   long-lived tracking token; staff records customer requests and
   phone/in-person consent.
2. Permit item repricing and order cancellation only before a bill is attached
   and before any payment allocation. Once a bill exists, reject repricing and
   cancellation; use the existing approval-gated refund workflow for recorded
   payments. Bill-level cancellation/voiding is outside this phase.
3. Require staff-attested consent for an unavailable-item adjustment. If the
   customer cannot be reached or declines, do not change the item or amount;
   staff may continue the original order or use the existing cancellation and
   refund path.
4. Permit staff cancellation through `ready` only while no item has been
   served. Permit item adjustment only before kitchen preparation starts.

These defaults minimize public authorization and financial risk. The design
requires the user's approval before implementation; changing a default may
expand the scope and tests.

