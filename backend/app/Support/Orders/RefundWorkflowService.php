<?php

namespace App\Support\Orders;

use App\Enums\RealtimeEventType;
use App\Models\AuditLog;
use App\Models\FinancialLedgerEntry;
use App\Models\Order;
use App\Models\PaymentAllocation;
use App\Models\PaymentRefund;
use App\Models\RefundRequest;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\User;
use App\Support\DecimalAmount;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class RefundWorkflowService
{
    public function __construct(
        private readonly PaymentLedgerBalance $balances,
        private readonly RealtimeOutboxWriter $outbox,
    ) {}

    /**
     * @param  array{payment_allocation_id:string,amount:string,reason:string}  $data
     */
    public function request(
        Restaurant $restaurant,
        TableBill $bill,
        array $data,
        User $actor,
        string $idempotencyKey,
    ): RefundRequest {
        try {
            return DB::transaction(function () use ($restaurant, $bill, $data, $actor, $idempotencyKey): RefundRequest {
                $this->lockTable($restaurant, $bill);
                $lockedBill = $this->lockBill($restaurant, $bill);
                $allocation = $this->lockAllocation($lockedBill, $data['payment_allocation_id']);
                $amount = DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits($data['amount']));
                $reason = trim($data['reason']);
                $requestHash = hash('sha256', json_encode([
                    'payment_allocation_id' => $allocation->id,
                    'amount' => $amount,
                    'reason' => $reason,
                ], JSON_THROW_ON_ERROR));
                $existing = RefundRequest::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('table_bill_id', $lockedBill->id)
                    ->where('idempotency_key', $idempotencyKey)
                    ->first();
                if ($existing !== null) {
                    if (! hash_equals($existing->request_hash, $requestHash)) {
                        throw new TableBillConflictException('The idempotency key was already used for another refund request.');
                    }

                    return $existing->load(['requester', 'reviewer', 'refund.approver', 'refund.recorder']);
                }

                $this->ensureAvailable($allocation, DecimalAmount::minorUnits($amount));

                $refundRequest = RefundRequest::query()->create([
                    'payment_allocation_id' => $allocation->id,
                    'counter_payment_id' => $allocation->counter_payment_id,
                    'restaurant_id' => $lockedBill->restaurant_id,
                    'table_bill_id' => $lockedBill->id,
                    'restaurant_table_id' => $lockedBill->restaurant_table_id,
                    'order_id' => $allocation->order_id,
                    'currency' => $lockedBill->currency,
                    'amount' => $amount,
                    'idempotency_key' => $idempotencyKey,
                    'request_hash' => $requestHash,
                    'reason' => $reason,
                    'status' => 'pending',
                    'requested_by' => $actor->id,
                    'requested_by_name' => $actor->name,
                ]);

                $this->audit($lockedBill, $actor, 'counter_refund.requested', $refundRequest->id, [
                    'payment_allocation_id' => $allocation->id,
                    'amount' => $amount,
                ]);
                $this->recordRefundEvent($restaurant, $lockedBill, $refundRequest, 'requested');

                return $refundRequest->load(['requester', 'reviewer']);
            }, 3);
        } catch (InvalidArgumentException) {
            throw ValidationException::withMessages([
                'amount' => 'The refund amount exceeds the supported decimal range.',
            ]);
        }
    }

    public function approve(
        Restaurant $restaurant,
        TableBill $bill,
        RefundRequest $refundRequest,
        User $actor,
    ): RefundRequest {
        return DB::transaction(function () use ($restaurant, $bill, $refundRequest, $actor): RefundRequest {
            $this->lockTable($restaurant, $bill);
            $lockedBill = $this->lockBill($restaurant, $bill);
            $request = RefundRequest::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('table_bill_id', $lockedBill->id)
                ->whereKey($refundRequest->id)
                ->lockForUpdate()
                ->firstOrFail();
            if ($request->status !== 'pending') {
                throw new TableBillConflictException('Only pending refund requests can be approved.');
            }

            $request->forceFill([
                'status' => 'approved',
                'reviewed_by' => $actor->id,
                'reviewed_by_name' => $actor->name,
                'reviewed_at' => now(),
            ])->save();
            $this->audit($lockedBill, $actor, 'counter_refund.approved', $request->id, [
                'payment_allocation_id' => $request->payment_allocation_id,
                'amount' => (string) $request->amount,
            ]);
            $this->recordRefundEvent($restaurant, $lockedBill, $request, 'approved');

            return $request->load(['requester', 'reviewer', 'refund.approver', 'refund.recorder']);
        }, 3);
    }

    public function record(
        Restaurant $restaurant,
        TableBill $bill,
        RefundRequest $refundRequest,
        User $actor,
    ): RefundRequest {
        return DB::transaction(function () use ($restaurant, $bill, $refundRequest, $actor): RefundRequest {
            $this->lockTable($restaurant, $bill);
            $lockedBill = $this->lockBill($restaurant, $bill);
            $request = RefundRequest::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('table_bill_id', $lockedBill->id)
                ->whereKey($refundRequest->id)
                ->lockForUpdate()
                ->firstOrFail();
            if ($request->status === 'refunded') {
                return $request->load(['requester', 'reviewer', 'refund.approver', 'refund.recorder']);
            }
            if ($request->status !== 'approved') {
                throw new TableBillConflictException('Only approved refunds can be recorded as paid.');
            }

            $allocation = $this->lockAllocation($lockedBill, $request->payment_allocation_id);
            $this->ensureAvailable(
                $allocation,
                DecimalAmount::minorUnits((string) $request->amount),
                $request->id,
            );
            $refund = PaymentRefund::query()->create([
                'refund_request_id' => $request->id,
                'payment_allocation_id' => $allocation->id,
                'counter_payment_id' => $allocation->counter_payment_id,
                'restaurant_id' => $lockedBill->restaurant_id,
                'table_bill_id' => $lockedBill->id,
                'restaurant_table_id' => $lockedBill->restaurant_table_id,
                'order_id' => $allocation->order_id,
                'currency' => $lockedBill->currency,
                'amount' => $request->amount,
                'approved_by' => $request->reviewed_by,
                'approved_by_name' => $request->reviewed_by_name,
                'recorded_by' => $actor->id,
                'recorded_by_name' => $actor->name,
                'reason' => $request->reason,
            ]);
            FinancialLedgerEntry::query()->create([
                'restaurant_id' => $lockedBill->restaurant_id,
                'table_bill_id' => $lockedBill->id,
                'restaurant_table_id' => $lockedBill->restaurant_table_id,
                'order_id' => $allocation->order_id,
                'currency' => $lockedBill->currency,
                'purpose' => 'counter_refund',
                'direction' => 'debit',
                'amount' => $request->amount,
                'source_type' => 'payment_refund',
                'source_id' => $refund->id,
                'source_reference' => 'payment_refund:'.$refund->id,
                'payment_refund_id' => $refund->id,
                'created_at' => now(),
            ]);

            $request->forceFill(['status' => 'refunded'])->save();
            $order = Order::query()->whereKey($allocation->order_id)->firstOrFail();
            $this->balances->refreshOrder($lockedBill, $order);
            $this->audit($lockedBill, $actor, 'counter_refund.recorded', $refund->id, [
                'refund_request_id' => $request->id,
                'payment_allocation_id' => $allocation->id,
                'amount' => (string) $refund->amount,
            ]);
            $this->recordRefundEvent($restaurant, $lockedBill, $request, 'refunded');

            return $request->load(['requester', 'reviewer', 'refund.approver', 'refund.recorder']);
        }, 3);
    }

    public function reject(
        Restaurant $restaurant,
        TableBill $bill,
        RefundRequest $refundRequest,
        string $reason,
        User $actor,
    ): RefundRequest {
        return DB::transaction(function () use ($restaurant, $bill, $refundRequest, $reason, $actor): RefundRequest {
            $this->lockTable($restaurant, $bill);
            $lockedBill = $this->lockBill($restaurant, $bill);
            $request = RefundRequest::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('table_bill_id', $lockedBill->id)
                ->whereKey($refundRequest->id)
                ->lockForUpdate()
                ->firstOrFail();
            if ($request->status !== 'pending') {
                throw new TableBillConflictException('Only pending refund requests can be rejected.');
            }

            $request->forceFill([
                'status' => 'rejected',
                'reviewed_by' => $actor->id,
                'reviewed_by_name' => $actor->name,
                'decision_reason' => trim($reason),
                'reviewed_at' => now(),
            ])->save();
            $this->audit($lockedBill, $actor, 'counter_refund.rejected', $request->id, [
                'reason' => trim($reason),
            ]);
            $this->recordRefundEvent($restaurant, $lockedBill, $request, 'rejected');

            return $request->load(['requester', 'reviewer']);
        }, 3);
    }

    private function lockBill(Restaurant $restaurant, TableBill $bill): TableBill
    {
        return TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill->id)
            ->lockForUpdate()
            ->firstOrFail();
    }

    private function lockTable(Restaurant $restaurant, TableBill $bill): void
    {
        RestaurantTable::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill->restaurant_table_id)
            ->lockForUpdate()
            ->firstOrFail();
    }

    private function recordRefundEvent(
        Restaurant $restaurant,
        TableBill $bill,
        RefundRequest $refundRequest,
        string $transition,
    ): void {
        $this->outbox->record(
            $restaurant,
            RealtimeEventType::BillRefundUpdated,
            'bill.refund.updated:refund_request:'.$refundRequest->id.':'.$transition,
            'table_bill',
            $bill->id,
        );
    }

    private function lockAllocation(TableBill $bill, string $allocationId): PaymentAllocation
    {
        return PaymentAllocation::query()
            ->where('restaurant_id', $bill->restaurant_id)
            ->where('table_bill_id', $bill->id)
            ->whereKey($allocationId)
            ->lockForUpdate()
            ->with(['refunds', 'adjustments', 'refundRequests'])
            ->firstOrFail();
    }

    private function ensureAvailable(
        PaymentAllocation $allocation,
        int $requestedAmount,
        ?string $exceptRequestId = null,
    ): void {
        $refunded = $this->sumAmounts($allocation->refunds->pluck('amount'));
        $adjusted = $this->sumAmounts($allocation->adjustments->pluck('amount'));
        $reserved = $this->sumAmounts(
            $allocation->refundRequests
                ->whereIn('status', ['pending', 'approved'])
                ->when($exceptRequestId !== null, static fn ($requests) => $requests->where('id', '!=', $exceptRequestId))
                ->pluck('amount'),
        );
        $allocated = DecimalAmount::minorUnits((string) $allocation->amount);
        $unavailable = DecimalAmount::add(DecimalAmount::add($refunded, $adjusted), $reserved);
        if ($requestedAmount <= 0 || $requestedAmount > max(0, $allocated - $unavailable)) {
            throw ValidationException::withMessages([
                'amount' => 'The refund exceeds the refundable amount remaining for this payment allocation.',
            ]);
        }
    }

    /**
     * @param  iterable<mixed>  $amounts
     */
    private function sumAmounts(iterable $amounts): int
    {
        $total = 0;
        foreach ($amounts as $amount) {
            $total = DecimalAmount::add($total, DecimalAmount::minorUnits((string) $amount));
        }

        return $total;
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    private function audit(TableBill $bill, User $actor, string $action, string $entityId, array $metadata): void
    {
        AuditLog::query()->create([
            'restaurant_id' => $bill->restaurant_id,
            'user_id' => $actor->id,
            'action' => $action,
            'entity_type' => RefundRequest::class,
            'entity_id' => $entityId,
            'metadata' => $metadata,
            'ip_address' => request()->ip(),
            'created_at' => now(),
        ]);
    }
}
